import { useEffect, useState, useSyncExternalStore } from "react";
import { Clapperboard, ImagePlus, LoaderCircle, Play, X } from "lucide-react";
import { refinedPlan, type CartoonPlan } from "@/lib/cartoon-script";
import type { VisualLesson } from "@/lib/live-visuals";
import { paintCartoon } from "./cartoon-painter";
import { makeMedia } from "./cartoon-media";

type Kind = "picture" | "video";
type Item = {
  id: string;
  kind: Kind;
  line: string;
  url?: string;
  type?: string;
  source?: string;
  error?: string;
  ctrl: AbortController;
};
const endpoint = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "") + "/api/ai/lesson-media";
const subs = new Set<() => void>();
let jobs: Item[] = [];
function subscribe(cb: () => void) {
  subs.add(cb);
  return () => {
    subs.delete(cb);
  };
}
function publish(next: Item[]) {
  jobs = next;
  subs.forEach((cb) => cb());
}
function discard(it: Item) {
  it.ctrl.abort();
  if (it.url) URL.revokeObjectURL(it.url);
}
const snapshot = () => jobs;
const jobId = (kind: Kind, line: string, title: string) => JSON.stringify([kind, line, title]);
const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

// A device can encode the current scene if the remote renderer is down.
// Record only a private canvas, never microphone, webcam or page content.
async function localVideo(plan: CartoonPlan, signal: AbortSignal) {
  const canvas = document.createElement("canvas");
  canvas.width = 576;
  canvas.height = 324;
  const c = canvas.getContext("2d");
  const mime =
    typeof MediaRecorder !== "undefined" &&
    ["video/webm;codecs=vp8", "video/webm", "video/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
  if (!mime || !c || !canvas.captureStream) throw Error();
  const stream = canvas.captureStream(20);
  try {
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 800000 });
    const chunks: Blob[] = [];
    const done = new Promise<void>((ok) => {
      recorder.onstop = () => ok();
      recorder.onerror = () => ok();
    });
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.start();
    try {
      for (let n = 0; n < 64 && !signal.aborted; n++) {
        paintCartoon(c, plan, n / 64);
        await wait(50);
      }
    } finally {
      if (recorder.state !== "inactive") recorder.stop();
    }
    await Promise.race([done, wait(2200)]);
    if (!chunks.length || signal.aborted) throw Error();
    return new Blob(chunks, { type: mime.split(";")[0] });
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}
async function produce(item: Item, lesson: VisualLesson, plan: CartoonPlan) {
  const { ctrl, line, kind } = item;
  const change = (update: Partial<Item>) => {
    if (!ctrl.signal.aborted) publish(jobs.map((it) => (it.id === item.id ? { ...it, ...update } : it)));
  };
  let usePlanner = false;
  try {
    const request = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(11000)]),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        line,
        focus: plan.focus || lesson.title,
        meaning: lesson.context ? "" : lesson.meaning,
        feeling: plan.mood === plan.end ? plan.mood : plan.mood + " to " + plan.end,
      }),
    });
    if (!request.ok) throw Error();
    usePlanner = true;
    const id = (await request.json()).id;
    if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) throw Error();
    const end = Date.now() + (kind === "picture" ? 74000 : 348000);
    let delay = 600;
    while (!ctrl.signal.aborted && Date.now() < end) {
      await wait(delay);
      if (ctrl.signal.aborted) return;
      const r = await fetch(endpoint + "/" + id, {
        credentials: "include",
        cache: "no-store",
        signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(24000)]),
      });
      if (r.status === 202) {
        delay = Math.min(kind === "video" ? 5200 : 2200, delay + 600);
        continue;
      }
      if (!r.ok) throw Error();
      const blob = await r.blob();
      if (ctrl.signal.aborted) return;
      if (
        kind === "video"
          ? blob.type !== "video/mp4"
          : !["image/png", "image/webp", "image/jpeg"].includes(blob.type)
      )
        throw Error();
      change({ url: URL.createObjectURL(blob), type: blob.type, source: "Muse" });
      return;
    }
    throw Error();
  } catch {
    if (ctrl.signal.aborted) return;
    // Text-only Muse projects can direct the scene even when the
    // native image/video model is missing. The browser encodes it.
    let directed = false;
    if (usePlanner && !plan.ai && !/\b(?:my name is|account number|password|my address)\b|@/i.test(line)) {
      try {
        const r = await fetch(endpoint.replace(/lesson-media$/, "cartoon"), {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(3100)]),
          body: JSON.stringify({
            focus: plan.focus || lesson.title,
            phrase: line,
            meaning: lesson.context ? "" : lesson.meaning,
            variation: lesson.take ?? 0,
            drawTarget: plan.drawTarget,
            ...(plan.exact ? { action: plan.action, prop: plan.prop } : {}),
          }),
        });
        if (r.status === 200) {
          const scene = refinedPlan(await r.json(), { ...plan, focus: plan.focus || lesson.title });
          if (scene) {
            plan = scene;
            directed = r.headers.get("x-cartoon-plan") === "muse";
          }
        }
      } catch {
        /* The current lesson remains available offline. */
      }
    }
    if (ctrl.signal.aborted) return;
    try {
      const blob =
        kind === "video"
          ? await localVideo(plan, ctrl.signal).catch(() => makeMedia(plan, "gif", ctrl.signal))
          : await makeMedia(plan, "picture", ctrl.signal);
      if (!ctrl.signal.aborted)
        change({
          url: URL.createObjectURL(blob),
          type: blob.type,
          source: directed ? "Muse plan" : blob.type === "image/gif" ? "Local GIF" : "Local",
        });
    } catch {
      change({ error: "Media unavailable. Replay the lesson." });
    }
  }
}
function start(kind: Kind, line: string, lesson: VisualLesson, plan: CartoonPlan) {
  const id = jobId(kind, line, lesson.title);
  const old = jobs.find((j) => j.id === id);
  if (old && !old.error) return id;
  const next = jobs.filter((j) => j.id !== id);
  if (next.length >= 6) {
    const removable = next.find((j) => j.url || j.error);
    if (!removable) return "";
    discard(removable);
    next.splice(next.indexOf(removable), 1);
  }
  const item = { id, kind, line, ctrl: new AbortController() };
  publish([...next, item]);
  void produce(item, lesson, plan);
  return id;
}
export function useLessonMedia(lesson: VisualLesson, line: string, plan: CartoonPlan) {
  const items = useSyncExternalStore(subscribe, snapshot, snapshot);
  const [id, setId] = useState("");
  const request = (kind: Kind) => setId(start(kind, line, lesson, plan));
  // Only explicit media requests start paid rendering, once per lesson.
  useEffect(() => {
    if (lesson.render && line) {
      // Existing photo cards and exported PNGs remain in place. The
      // optional render also appears in the shelf as it finishes.
      if (lesson.render === "picture" && lesson.picture) return;
      setId(start(lesson.render, line, lesson, plan));
    }
  }, [lesson.render, line, lesson.title]);
  const item = items.find((it) => it.id === id && it.line === line);
  const controls = (
    <div className="ms-controls" role="group" aria-label="Create lesson media">
      <button
        type="button"
        aria-label="Muse picture"
        aria-pressed={item?.kind === "picture"}
        onClick={() => request("picture")}
      >
        <ImagePlus size={14} />
        Muse picture
      </button>
      <button
        type="button"
        aria-label="Create video"
        aria-pressed={item?.kind === "video"}
        onClick={() => request("video")}
      >
        <Clapperboard size={14} />
        Video
      </button>
      {item && (
        <button type="button" onClick={() => setId("")}>
          Original
        </button>
      )}
      {item && !item.url && (
        <small role="status">
          {item.error || (item.kind === "video" ? "Rendering a 4s clip. Keep talking." : "Drawing your example…")}
        </small>
      )}
    </div>
  );
  const preserve =
    lesson.render === "picture" &&
    item?.kind === "picture" &&
    lesson.format === "picture" &&
    item.source !== "Muse";
  return { controls, item: item?.url && !preserve ? item : undefined, reset: () => setId("") };
}
export function LessonMediaView({ item, playing = true }: { item: Item; playing?: boolean }) {
  const [el, setEl] = useState<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (!el) return;
    if (playing) void el.play().catch(() => {});
    else el.pause();
  }, [el, playing]);
  return (
    <div className="ms-view" data-source={item.source}>
      {item.type?.startsWith("video/") ? (
        <video ref={setEl} src={item.url} muted playsInline loop controls aria-label={item.line} />
      ) : (
        <img src={item.url} alt={item.line} />
      )}
      <small>
        {item.source === "Muse plan"
          ? "Muse storyboard · On-device animation"
          : item.source === "Muse"
            ? "Muse"
            : item.source === "Local GIF"
              ? "GIF preview · Muse unavailable"
              : "On-device preview · Muse unavailable"}
      </small>
    </div>
  );
}
export function LessonShelf({ identity }: { identity: string }) {
  const items = useSyncExternalStore(subscribe, snapshot, snapshot);
  const [show, setShow] = useState(false);
  const [active, setActive] = useState("");
  const selected = items.find((it) => it.id === active) ?? items.at(-1);
  const ready = items.filter((it) => it.url).length;
  const pending = items.filter((it) => !it.url && !it.error).length;
  useEffect(
    () => () => {
      jobs.forEach(discard);
      publish([]);
    },
    [identity],
  );
  if (!selected) return null;
  return (
    <div className="ms-shelf">
      <button className="ms-toggle" type="button" aria-expanded={show} onClick={() => setShow(!show)}>
        {pending ? <LoaderCircle size={14} className="animate-spin" /> : <Play size={14} />}
        My visuals · {ready} ready{pending ? " · " + pending + " creating" : ""}
      </button>
      {show && (
        <section role="dialog" aria-label="Your lesson media">
          <header>
            <strong>My visuals</strong>
            <button type="button" onClick={() => setShow(false)} aria-label="Close media">
              <X size={18} />
            </button>
          </header>
          {selected.url ? (
            <LessonMediaView
              item={selected}
              playing={!window.matchMedia("(prefers-reduced-motion: reduce)").matches}
            />
          ) : (
            <p role="status">{selected.error || "Creating your " + selected.kind + "…"}</p>
          )}
          <div className="ms-items">
            {items
              .slice()
              .reverse()
              .map((it) => (
                <button type="button" key={it.id} aria-pressed={it === selected} onClick={() => setActive(it.id)}>
                  <b>
                    {it.kind === "video" ? "Video" : "Picture"}
                    {it.url ? "" : it.error ? " unavailable" : "…"}
                  </b>{" "}
                  {it.line}
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
