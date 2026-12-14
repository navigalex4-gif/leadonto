// Account memory contains bounded counters only. Voice settings are local.
type Account = number | undefined;
export type Address = "masculine" | "feminine" | "neutral";
type Scores = {
  fluency: number; evidence: number; past: number; agreement: number; turns: number;
  review: number[]; moves: number[];
};
export type Practice = Scores & { address: Address | "profile" | "voice"; extraTime: boolean; learn: boolean };
type Stats = ({ learn: true } & Scores) | { learn: false };
type Intent = "reset" | "enable" | "disable";
type Marker = { revision: number; base: Stats; intent?: Intent };
type Remote = { accountId: number; revision: number; resetRevision: number; stats: Stats | null };

function blank(): Scores {
  return { fluency: 0, evidence: 0, past: 0, agreement: 0, turns: 0, review: [], moves: [0, 0, 0, 0] };
}
export const bound = (n: number) => Number.isInteger(n) ? Math.min(4, Math.max(-4, n)) : 0;
function scores(data: Partial<Scores>): Scores {
  return {
    fluency: bound(data.fluency ?? 0), evidence: bound(data.evidence ?? 0),
    past: Math.max(0, bound(data.past ?? 0)), agreement: Math.max(0, bound(data.agreement ?? 0)),
    turns: Number.isSafeInteger(data.turns) && data.turns! > 0 ? data.turns! % 120 : 0,
    review: Array.isArray(data.review) ? [...new Set(data.review.filter(i => Number.isInteger(i) && i >= 0 && i < 1000))].slice(-6) : [],
    moves: [0, 1, 2, 3].map(i => bound(data.moves?.[i] ?? 0)),
  };
}
const snapshot = (p?: Partial<Practice> | null): Stats =>
  p?.learn === false ? { learn: false } : { learn: true, ...scores(p ?? {}) };
const key = (id: Account) => "leadonto.practice.v1." + (id ?? "guest");
const storage = (id: Account) => id == null ? sessionStorage : localStorage;
const volatile = new Map<string, string>();

function read(id: Account): { prefs: Practice; marker: Marker } {
  let raw;
  try { raw = JSON.parse(volatile.get(key(id)) ?? storage(id).getItem(key(id)) ?? "{}"); } catch { /* offline */ }
  const data = raw ?? {};
  const address = ["masculine", "feminine", "neutral", "voice"].includes(data.address) ? data.address : "profile";
  const prefs = { ...blank(), ...snapshot(data), address, extraTime: data.extraTime === true };
  const marker: Marker = { revision: Number.isSafeInteger(data.sync?.revision) ? data.sync.revision : 0,
    base: snapshot(data.sync?.base), intent: data.sync?.intent ?? (!data.sync && !prefs.learn ? "disable" : undefined) };
  return { prefs, marker };
}
export function readPractice(id: Account) { return read(id).prefs; }

const listeners = new Set<(id: Account) => void>();
function save(id: Account, prefs: Practice, marker: Marker) {
  const json = JSON.stringify({ ...prefs, sync: id == null ? undefined : marker });
  try { storage(id).setItem(key(id), json); volatile.delete(key(id)); }
  catch { volatile.set(key(id), json); }
  for (const notify of listeners) notify(id);
}

export function updatePractice(id: Account, patch: Partial<Practice>, reset = false) {
  const { prefs, marker } = read(id);
  const next: Practice = { ...prefs, ...patch };
  const intent: Intent | undefined = reset ? "reset" : patch.learn === undefined ? undefined : patch.learn ? "enable" : "disable";
  if (reset || !next.learn) Object.assign(next, blank());
  // Do not leave a second copy of the counters behind when memory is cleared.
  if (intent) { marker.intent = intent; marker.base = snapshot(next); }
  save(id, next, marker);
  if (id != null && typeof window !== "undefined" && (intent || !same(snapshot(next), marker.base))) schedule(id);
  return next;
}

const same = (a: Stats, b: Stats) => JSON.stringify(a) === JSON.stringify(b);
// Rebase only changes made since the last acknowledged snapshot. A remote
// reset or an opt-out takes precedence over stale cached practice.
export function mergeScores(local: Stats, base: Stats, remote: Stats): Stats {
  if (!local.learn || !remote.learn) return { learn: false };
  if (!base.learn) return remote;
  const delta = (k: "fluency" | "evidence" | "past" | "agreement") => remote[k] + local[k] - base[k];
  return snapshot({
    fluency: delta("fluency"), evidence: delta("evidence"), past: delta("past"), agreement: delta("agreement"),
    turns: (remote.turns + local.turns - base.turns + 120) % 120,
    moves: remote.moves.map((v, i) => v + local.moves[i]! - base.moves[i]!),
    review: [...remote.review.filter(i => !base.review.includes(i) || local.review.includes(i)),
      ...local.review.filter(i => !base.review.includes(i))],
  });
}

async function exchange(id: number, path: string, payload?: object) {
  const response = await fetch(path, {
    credentials: "same-origin", cache: "no-store", method: payload ? "PUT" : "GET",
    ...(payload ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), keepalive: true } : {}),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok && response.status !== 409) throw new Error("Sync unavailable");
  const data: Remote = await response.json();
  if (data.accountId !== id || !Number.isSafeInteger(data.revision) || !Number.isSafeInteger(data.resetRevision)
      || (data.revision && typeof data.stats?.learn !== "boolean")) throw new Error("Unexpected practice snapshot");
  return { data, conflict: response.status === 409 };
}

export async function syncPractice(id: number, path = "/api/profile/practice", refresh = true) {
  let remote = refresh || !read(id).marker.revision ? (await exchange(id, path)).data : undefined;
  for (let count = 0; count < 4; count++) {
    const { prefs, marker } = read(id);
    let local = snapshot(prefs);
    if (remote && remote.revision > marker.revision) {
      const incoming = snapshot(remote.stats);
      if (!marker.intent) {
        local = remote.resetRevision > marker.revision || same(local, marker.base)
          ? incoming : mergeScores(local, marker.base, incoming);
      }
      marker.revision = remote.revision;
      marker.base = marker.intent ? local : incoming;
      save(id, { ...prefs, ...blank(), ...local }, marker);
    }
    if (!marker.intent && same(local, marker.base)) return;
    const reply = await exchange(id, path, {
      accountId: id, revision: marker.revision, reset: Boolean(marker.intent), stats: local,
    });
    if (reply.conflict) { remote = reply.data; continue; }
    remote = undefined;
    const current = read(id);
    if (current.marker.revision > marker.revision) continue;
    // Any answers received while the request was in flight stay pending.
    current.marker.revision = reply.data.revision;
    if (current.marker.intent === marker.intent) {
      current.marker.intent = undefined;
      current.marker.base = local;
    }
    save(id, current.prefs, current.marker);
  }
  throw new Error("Practice changed during sync");
}

const running = new Map<number, Promise<boolean>>();
const pending = new Map<number, ReturnType<typeof setTimeout>>();
const status = new Map<number, boolean>();
export function refreshPracticeAccount(id: number, refresh = true): Promise<boolean> {
  const busy = running.get(id);
  if (busy) {
    // A change can be queued while the current request is finishing.
    return busy.then(ok => {
      const { prefs, marker } = read(id);
      if (ok && (marker.intent || !same(snapshot(prefs), marker.base))) schedule(id);
      return ok;
    });
  }
  const job = syncPractice(id, undefined, refresh).then(() => true, () => false).then(ok => {
    running.delete(id);
    status.set(id, ok);
    for (const notify of listeners) notify(id);
    return ok;
  });
  running.set(id, job);
  return job;
}
function schedule(id: number) {
  clearTimeout(pending.get(id));
  pending.set(id, setTimeout(() => {
    pending.delete(id);
    void refreshPracticeAccount(id, false);
  }, 120));
}
export function practiceSynced(id: Account) { return id == null ? undefined : status.get(id); }
export function observePractice(id: number, notify: () => void) {
  const changed = (other: Account) => { if (id === other) notify(); };
  const stored = (event: StorageEvent) => { if (event.key === key(id)) notify(); };
  const reload = () => { if (document.visibilityState !== "hidden") void refreshPracticeAccount(id); };
  listeners.add(changed);
  window.addEventListener("storage", stored);
  window.addEventListener("online", reload);
  document.addEventListener("visibilitychange", reload);
  reload();
  return () => {
    listeners.delete(changed);
    window.removeEventListener("storage", stored);
    window.removeEventListener("online", reload);
    document.removeEventListener("visibilitychange", reload);
  };
}
