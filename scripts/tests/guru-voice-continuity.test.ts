import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import router from "../../artifacts/api-server/src/routes/tts";

const tmp = mkdtempSync(join(tmpdir(), "guru-voice-"));
const fakeWorker = join(tmp, "edge");
const originalFetch = globalThis.fetch;
const originalEnv = process.env;
process.env = {
  PATH: process.env.PATH,
  NODE_TEST_CONTEXT: process.env.NODE_TEST_CONTEXT,
  EDGE_TTS_PYTHON: fakeWorker,
  GEMINI_API_KEY: "demo-credential-for-tests",
};
after(() => {
  globalThis.fetch = originalFetch;
  process.env = originalEnv;
  rmSync(tmp, { recursive: true, force: true });
});
writeFileSync(
  fakeWorker,
  `#!/usr/bin/env node
const audio=Buffer.alloc(6000, 67).toString("base64");
let timer;
require("node:readline").createInterface({input:process.stdin}).on("line", line=>{
  clearTimeout(timer);
  const {id,stream,text}=JSON.parse(line);
  if(text.includes("fail-edge")) console.log(JSON.stringify({id,ok:false}));
  else if(text.includes("slow-edge")) {
    setTimeout(()=>console.log(JSON.stringify({id,ok:true,b64:audio})),1600);
  } else {
    if(stream) console.log(JSON.stringify({id,pcm:audio}));
    console.log(JSON.stringify({id,ok:true,b64:audio}));
  }
  timer=setTimeout(()=>process.exit(0),text.includes("slow-edge") ? 1900 : 400);
});`,
  { mode: 0o700 },
);
const post = router.stack.find((row: any) => row.route?.path === "/tts").route
  .stack[0].handle;
const data = Buffer.alloc(4096, 10).toString("base64");
let models: string[] = [];
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith("https://oauth2.googleapis.com/"))
    return Response.json({ access_token: "mock", expires_in: 3600 });
  const body = JSON.parse(String(init?.body));
  if (String(url).startsWith("https://texttospeech.googleapis.com/")) {
    models.push(body.voice.name);
    return Response.json({ audioContent: data });
  }
  const model = body.model || String(url).split("/").at(-1)?.split(":")[0];
  const line =
    body.input?.[0]?.content[0].text ?? body.contents[0].parts[0].text;
  models.push(model);
  if (line.includes("outage")) return new Response("", { status: 503 });

  const msg = { event_type: "step.delta", delta: { type: "audio", data } };
  return new Response("data: " + JSON.stringify(msg) + "\n\n");
};
async function speak(
  session: string,
  text: string,
  opts: {
    teacher?: string;
    lang?: string;
    visual?: boolean;
    stream?: boolean;
    pin?: string;
  } = {},
) {
  const res = Object.assign(new EventEmitter(), {
    headers: {} as Record<string, string>,
    statusCode: 200,
    writableEnded: false,
    bytes: 0,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
    write(buf: Buffer) {
      this.bytes += buf.length;
    },
    end(buf?: Buffer) {
      if (buf) this.write(buf);
      this.writableEnded = true;
      this.emit("finish");
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json() {
      this.end();
    },
  });
  await post(
    {
      body: {
        text,
        voiceSession: session,
        voiceStyle: opts.teacher ?? "priya",
        language: opts.lang ?? "English",
        pinnedVoice: opts.pin,
      },
      query: {
        voice: "guru",
        stream: opts.stream ? "1" : "0",
        lesson: opts.visual ? "visual" : undefined,
      },
    },
    res,
  );
  if (res.statusCode === 200) assert.ok(res.bytes > 512);
  return {
    status: res.statusCode,
    voice: res.headers["X-TTS-Voice"],
    provider: res.headers["X-TTS-Provider"],
  };
}
test("the greeting, visual narration, queued speech and replay keep the exact tutor", async () => {
  const id = "voice-normal-123";
  const greeting = await speak(id, "How was your day?");
  assert.equal(greeting.voice, "gemini-3.8-flash-lite-tts:Kore(priya)");
  assert.deepEqual(
    await speak(id, "What happened next?", { visual: true, stream: true }),
    greeting,
  );
  assert.deepEqual(await speak(id, "What happened next?"), greeting);
  assert.match(
    (await speak(id, "A different teacher.", { teacher: "rohit" })).voice!,
    /:Puck\(rohit\)$/,
  );
  assert.deepEqual(await speak(id, "Back to the first teacher."), greeting);
});
test("Edge stays selected after Gemini recovers, including a concurrent visual and cross-session cache hit", async () => {
  const id = "voice-race-123";
  const cached = await speak("another-session", "Same example.");
  const [a, b] = await Promise.all([
    speak(id, "outage first.", { stream: true }),
    speak(id, "Same example.", { visual: true }),
  ]);
  assert.equal(a.provider, "edge");
  assert.deepEqual(b, a);
  assert.deepEqual(await speak(id, "Same example."), a);
  assert.notEqual(a.voice, cached.voice);
  assert.deepEqual(
    await speak("fresh-session-1", "Resume after restart.", { pin: a.voice }),
    a,
  );
});
test("helper and teacher keep separate identities across mixed script and replays", async () => {
  const id = "voice-helper-123";
  const teacher = await speak(id, "Let's practise.");
  const helper = await speak(id, "outage सुनिए।", { lang: "Hindi" });
  assert.equal(helper.voice, "hi-IN-SwaraNeural(priya)");
  assert.deepEqual(
    await speak(id, "I am happy का अर्थ क्या है?", { visual: true }),
    helper,
  );
  assert.deepEqual(await speak(id, "Now you try.", { lang: "Hindi" }), teacher);
  const marathi = await speak(id, "outage कसे आहात?", { lang: "Marathi" });
  assert.equal(marathi.voice, "mr-IN-AarohiNeural(priya)");
  assert.deepEqual(await speak(id, "नमस्कार।", { lang: "Marathi" }), marathi);
  assert.deepEqual(await speak(id, "आगे बढ़ें।", { lang: "Hindi" }), helper);
});
test("a pinned model outage never substitutes another speaker or clears the lock", async () => {
  const id = "voice-fail-123";
  const original = await speak(id, "First clip.", { stream: true });
  models = [];
  assert.equal((await speak(id, "outage next.")).status, 503);
  assert.deepEqual([...new Set(models)], ["gemini-3.8-flash-lite-tts"]);
  assert.deepEqual(await speak(id, "Try again.", { visual: true }), original);
  assert.equal(
    (await speak(id, "Mismatch.", { pin: "en-IN-PrabhatNeural(rohit)" }))
      .status,
    409,
  );
  assert.deepEqual(
    await speak("voice-restart-123", "Resume.", {
      pin: original.voice,
      visual: true,
    }),
    original,
  );
});
test("all six teachers keep their own voice on the helper and main channels", async () => {
  for (const [teacher, voice] of Object.entries({
    priya: "Kore",
    maya: "Aoede",
    neha: "Leda",
    arjun: "Charon",
    rahul: "Orus",
    rohit: "Puck",
  })) {
    for (const lang of ["English", "Hindi"]) {
      const id = "all-teachers-123";
      const line = lang === "Hindi" ? "आज की कहानी" : "A story for today";
      const first = await speak(id, line, { teacher, lang });
      assert.ok(first.voice?.endsWith(":" + voice + "(" + teacher + ")"));
      assert.deepEqual(
        await speak(id, line + "!", {
          teacher,
          lang,
          visual: true,
          stream: true,
        }),
        first,
      );
    }
  }
});

test("a Cloud fallback uses its actual named voice through replays, cache hits and recovery", async () => {
  process.env.GOOGLE_CLOUD_TTS_SERVICE_ACCOUNT_JSON = JSON.stringify({
    client_email: "unit@example.invalid",
    private_key: generateKeyPairSync("rsa", {
      modulusLength: 2048,
    }).privateKey.export({ type: "pkcs8", format: "pem" }),
  });
  const id = "cloud-lock-12345";
  const line = "outage fail-edge Hello.";
  const primary = await speak(id, line);
  assert.equal(primary.voice, "en-IN-Wavenet-A(priya)");
  const hindi = await speak(id, "outage fail-edge नमस्ते।", { lang: "Hindi" });
  assert.equal(hindi.voice, "hi-IN-Chirp3-HD-Kore(priya)");
  models = [];
  assert.deepEqual(await speak(id, line), primary);
  assert.deepEqual(
    await speak(id, "Next sentence.", { visual: true }),
    primary,
  );
  assert.deepEqual(await speak(id, "आप कैसे हैं?", { lang: "Hindi" }), hindi);
  assert.deepEqual(models, ["en-IN-Wavenet-A", "hi-IN-Chirp3-HD-Kore"]);
});

test("a slow preloaded reply can finish on the original pinned speaker", async () => {
  const id = "guru-slow-voice-1";
  const original = await speak(id, "outage lock the voice.");
  assert.equal(original.provider, "edge");
  const reply = await speak(id, "slow-edge different follow up.", {
    pin: original.voice,
  });
  assert.deepEqual(reply, original);
});
