// From scripts run node --import tsx --test tests/voice-memory.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { VoiceWording, firstPersonForm } from "../../artifacts/edubharat/src/lib/voice-wording";
import { readPractice, updatePractice, pickMove, rateMove, recordDrill, adaptTurn } from "../../artifacts/edubharat/src/lib/adaptive-practice";
import { syncPractice } from "../../artifacts/edubharat/src/lib/practice-memory";
import { PracticeWrite, writePracticeSql } from "../../artifacts/api-server/src/lib/practice-memory";

function device() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key), setItem: (key: string, value: string) => values.set(key, value) };
}
function use(storage: ReturnType<typeof device>) {
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
}
use(device());

function signal(start: number, spread: number, count = 32, rate = 48000) {
  const voice = new VoiceWording();
  for (let n = 0; n < count; n++) {
    const f = start + spread * Math.sin(n / 2);
    const data = new Float32Array(2048);
    for (let i = 0; i < data.length; i++) {
      const t = 2 * Math.PI * f * i / rate;
      data[i] = .3 * Math.sin(t) + .07 * Math.sin(2 * t);
    }
    voice.sample(data, rate, (n + 1) * 50);
  }
  return voice;
}
const auto = { ...readPractice(1), address: "voice" as const };
const words = "I take the bus to work.";

test("opt-in voice mode distinguishes stable ranges and abstains on overlap, flat tones, silence and short speech", () => {
  assert.equal(signal(115, 11).resolve(auto, "", words, true), "masculine");
  assert.equal(signal(225, 17, 26, 44100).resolve(auto, "", words, true), "feminine");
  for (const voice of [signal(160, 25), signal(220, 0), signal(0, 0), signal(120, 6, 6), signal(185, 90)]) {
    assert.equal(voice.resolve(auto, "", words, true), "neutral");
  }
  const noise = new VoiceWording();
  let seed = 1;
  for (let n = 0; n < 30; n++) {
    const data = new Float32Array(2048);
    for (let i = 0; i < data.length; i++) data[i] = ((seed = seed * 16807 % 2147483647) / 2147483647) - .5;
    noise.sample(data, 48000, (n + 1) * 50);
  }
  assert.equal(noise.resolve(auto, "", words, true), "neutral");
});

test("manual choices, current speech and call resets take precedence over an estimate", () => {
  const voice = signal(112, 9);
  assert.equal(voice.resolve({ ...auto, address: "profile" }, "", words, true), "neutral");
  assert.equal(voice.resolve(auto, "", words, false), "neutral");
  assert.equal(voice.resolve(auto, "", words, true), "masculine");
  assert.equal(voice.resolve(auto, "", "मैं स्कूल जा रही हूँ।", true), "feminine");
  assert.equal(voice.resolve(auto, "", words, true), "feminine");
  assert.equal(voice.resolve({ ...auto, address: "neutral" }, "", words, true), "neutral");
  assert.equal(voice.resolve({ ...auto, address: "masculine" }, "", words, true), "masculine");
  voice.reset();
  assert.equal(voice.resolve(auto, "", words, true), "neutral");
});

test("self-reference works across scripts without interpreting a character, quoted line or another person", () => {
  assert.equal(firstPersonForm("main padhai karti hoon"), "feminine");
  assert.equal(firstPersonForm("मैं काम करता हूँ।"), "masculine");
  assert.equal(firstPersonForm("मी शिकते"), "feminine");
  assert.equal(firstPersonForm("હું કામ કરતો છું"), "masculine");
  assert.equal(firstPersonForm("ਮੈਂ ਕੰਮ ਕਰਦੀ ਹਾਂ"), "feminine");
  assert.equal(firstPersonForm("میں کام کرتا ہوں"), "masculine");
  assert.equal(firstPersonForm("मैंने काम किया था।"), undefined);
  assert.equal(firstPersonForm("वह पढ़ती है"), undefined);
  assert.equal(firstPersonForm("Translate “मैं जा रही हूँ”"), undefined);
});

test("effective exercises are used more often, explicit negative feedback changes the next choice", () => {
  updatePractice(5, { turns: 3 });
  const p = rateMove(5, 2, "I went to class.", "Try saying “I went to class.”");
  assert.equal(p.moves[2], 2);
  assert.equal(pickMove(p, 1), 2);
  assert.notEqual(pickMove(p, 1, 2), 2);
  rateMove(5, 2, "That was boring.", "");
  assert.notEqual(pickMove(rateMove(5, 2, "Something else please.", ""), 1), 2);
});

test("signed-in devices merge concurrent practice and respect account resets without sending voice data", async () => {
  const a = device(), b = device();
  const backup = globalThis.fetch;
  let state: any = { revision: 0, resetRevision: 0, stats: null, accountId: 7 };
  let conflicts = 0;
  globalThis.fetch = async (_url, options) => {
    if (options?.method === "PUT") {
      const input = PracticeWrite.parse(JSON.parse(String(options.body)));
      assert.doesNotMatch(String(options.body), /voice|pitch|masculine|feminine|address|extraTime|school/);
      const query = writePracticeSql(input, 7);
      assert.equal(query.values[0], 7);
      if (input.revision !== state.revision) {
        conflicts++;
        return Response.json(state, { status: 409 });
      }
      const revision = state.revision + 1;
      state = { ...state, stats: input.stats, revision, resetRevision: input.reset ? revision : state.resetRevision };
    }
    return Response.json(state);
  };
  try {
    use(a);
    updatePractice(7, { address: "voice", extraTime: true });
    recordDrill(7, 3, false);
    adaptTurn(7, "Yesterday I go to school", "coach");
    await syncPractice(7);
    use(b);
    await syncPractice(7);
    assert.deepEqual(readPractice(7).review, [3]);
    assert.equal(readPractice(7).address, "profile");
    assert.equal(readPractice(7).extraTime, false);
    assert.equal(readPractice(7).past, 1);
    recordDrill(7, 4, false);
    await syncPractice(7);
    use(a);
    recordDrill(7, 6, false);
    await syncPractice(7, undefined, false);
    assert.equal(conflicts, 1);
    assert.deepEqual(readPractice(7).review, [3, 4, 6]);
    updatePractice(7, {}, true);
    await syncPractice(7);
    use(b);
    recordDrill(7, 8, false);
    await syncPractice(7, undefined, false);
    assert.deepEqual(readPractice(7).review, []);
    updatePractice(7, { learn: false });
    await syncPractice(7);
    assert.deepEqual(state.stats, { learn: false });
    use(a);
    await syncPractice(7);
    assert.equal(readPractice(7).learn, false);
    assert.equal(readPractice(7).address, "voice");
    assert.equal(readPractice(9).learn, true);
    await assert.rejects(syncPractice(9));
  } finally { globalThis.fetch = backup; }
});

test("account storage rejects raw content, unknown fields and out-of-range counters", () => {
  const body = { accountId: 9, revision: 1, reset: false, stats: { learn: false } };
  for (const patch of [{ transcript: "anything" }, { voice: "male" }, { learn: true, past: 200 }, { learn: false, turns: 0 }]) {
    assert.equal(PracticeWrite.safeParse({ ...body, stats: { ...body.stats, ...patch } }).success, false);
  }
});
