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

const litePriya = "gemini-3.8-flash-lite-tts:Kore(priya)";
const flashPriya = "gemini-3.8-flash-tts:Kore(priya)";
const interactionMock = globalThis.fetch;
function asClip(voice: string) {
  return { status: 200, voice, provider: "gemini" };
}
test("a transient 503 on a new visual caption retries once with the pinned model and voice", async (t) => {
  const id = "transient-picture-1";
  const original = await speak(id, "We had breakfast together.");
  assert.equal(original.voice, litePriya);
  t.after(() => {
    globalThis.fetch = interactionMock;
  });
  const attempts: string[] = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(String(init?.body));
    attempts.push(
      body.model + ":" + body.generation_config.speech_config[0].voice,
    );
    if (attempts.length === 1) return new Response("", { status: 503 });
    return interactionMock(url, init);
  };
  const line = "The plate is empty now.";
  const clip = await speak(id, line, { visual: true, pin: litePriya });
  assert.deepEqual(clip, original);
  assert.deepEqual(
    await speak(id, line, { visual: true, pin: litePriya }),
    original,
  );
  assert.deepEqual(attempts, Array(2).fill("gemini-3.8-flash-lite-tts:Kore"));
});
test("overlapping playback and visual replay of the same pinned line share one request", async (t) => {
  t.after(() => {
    globalThis.fetch = interactionMock;
  });
  let count = 0;
  globalThis.fetch = async (url, init) => {
    count++;
    await new Promise((resolve) => setTimeout(resolve, 35));
    return interactionMock(url, init);
  };
  const id = "same-picture-1";
  await speak(id, "Let’s look outside.", { pin: litePriya });
  count = 0;
  const play = (visual: boolean) =>
    speak(id, "Ravi found his old umbrella.", { pin: litePriya, visual });
  const clips = await Promise.all([play(false), play(true), play(true)]);
  assert.deepEqual(clips, Array(3).fill(asClip(litePriya)));
  assert.equal(count, 1);
});
test("a short quota wait recovers on the identical voice without using a different teacher", async (t) => {
  t.after(() => {
    globalThis.fetch = interactionMock;
    process.env.GEMINI_API_KEY = "demo-credential-for-tests";
  });
  process.env.GEMINI_API_KEY = "demo-credential-shortwait";
  const times: number[] = [];
  globalThis.fetch = async (url, init) => {
    times.push(Date.now());
    if (times.length === 1)
      return Response.json(
        {
          error: {
            code: 429,
            details: [
              {
                "@type": "type.googleapis.com/google.rpc.RetryInfo",
                retryDelay: "0.18s",
              },
            ],
          },
        },
        { status: 429 },
      );
    return interactionMock(url, init);
  };
  const clip = await speak("limited-picture-1", "Look at the busy street.", {
    visual: true,
    pin: litePriya,
  });
  assert.deepEqual(clip, asClip(litePriya));
  assert.equal(times.length, 2);
  assert.ok(times[1]! - times[0]! >= 170);
});
test("a different language's quota and a rejected Vertex model cannot silence a pinned Flash-Lite visual", async (t) => {
  const before = { ...process.env };
  t.after(() => {
    globalThis.fetch = interactionMock;
    process.env = before;
  });
  const account = {
    client_email: "vertex@example.invalid",
    project_id: "dedicated-vertex",
    private_key: generateKeyPairSync("rsa", {
      modulusLength: 2048,
    }).privateKey.export({ type: "pkcs8", format: "pem" }),
  };
  process.env.GOOGLE_VERTEX_SERVICE_ACCOUNT_JSON = JSON.stringify(account);
  process.env.GOOGLE_CLOUD_TTS_SERVICE_ACCOUNT_JSON = JSON.stringify({
    ...account,
    project_id: "cloud-speech-only",
    client_email: "cloud@example.invalid",
  });
  process.env.GEMINI_API_KEY = "demo-credential-for-quota-test";
  const routed: string[] = [];
  const keys: string[] = [];
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith("https://oauth2.googleapis.com/")) {
      const payload = JSON.parse(
        Buffer.from(
          (init?.body as URLSearchParams).get("assertion")!.split(".")[1]!,
          "base64url",
        ).toString(),
      );
      return Response.json({
        access_token:
          payload.iss === "vertex@example.invalid" ? "dedicated" : "other",
      });
    }
    const body = JSON.parse(String(init?.body));
    if (String(url).startsWith("https://aiplatform.googleapis.com/")) {
      const model = String(url).split("/").at(-1)?.split(":")[0];
      const auth = new Headers(init?.headers).get("authorization");
      routed.push(
        [
          String(url).split("/projects/")[1]?.split("/")[0],
          model,
          body.generationConfig.speechConfig.voiceConfig.voice,
          auth,
        ].join(" "),
      );
      if (model !== "gemini-3.8-flash-lite-tts" || auth !== "Bearer dedicated")
        return new Response("", { status: 403 });
      const reply = {
        candidates: [{ content: { parts: [{ inlineData: { data } }] } }],
      };
      return new Response("data: " + JSON.stringify(reply) + "\n\n");
    }
    keys.push(body.model);
    return new Response("", { status: 429, headers: { "Retry-After": "45" } });
  };
  const flash = await speak("limited-picture-2", "The door is open.", {
    visual: true,
    pin: flashPriya,
  });
  assert.equal(flash.status, 503);
  const hindi = await speak("limited-picture-3", "छाता ले आओ।", {
    lang: "Hindi",
    pin: litePriya,
    stream: true,
  });
  const visual = await speak("limited-picture-3", "The umbrella kept me dry.", {
    pin: litePriya,
    visual: true,
  });
  assert.deepEqual(visual, asClip(litePriya));
  assert.deepEqual(hindi, asClip(litePriya));
  assert.deepEqual(keys, ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]);
  assert.deepEqual(routed, [
    "dedicated-vertex gemini-3.8-flash-tts Kore Bearer dedicated",
    ...Array(2).fill(
      "dedicated-vertex gemini-3.8-flash-lite-tts Kore Bearer dedicated",
    ),
  ]);
});

test("a rejected caption does not block the next valid one for fifteen minutes", async (t) => {
  const before = { ...process.env };
  t.after(() => {
    globalThis.fetch = interactionMock;
    process.env = before;
  });
  process.env.GEMINI_API_KEY = "demo-credential-bad-text";
  let attempts = 0;
  globalThis.fetch = async (url, init) => {
    if (++attempts === 1)
      return new Response("INVALID_ARGUMENT", { status: 400 });
    return interactionMock(url, init);
  };
  const id = "invalid-picture-1";
  assert.equal(
    (await speak(id, "Rejected caption.", { visual: true, pin: litePriya }))
      .status,
    503,
  );
  assert.deepEqual(
    await speak(id, "What a lovely sunny day!", {
      visual: true,
      pin: litePriya,
    }),
    asClip(litePriya),
  );
  assert.equal(attempts, 2);
});
test("a cached greeting stays available for replay without locking a new session to an exhausted model", async (t) => {
  const before = { ...process.env };
  t.after(() => {
    globalThis.fetch = interactionMock;
    process.env = before;
  });
  process.env.GEMINI_API_KEY = "demo-credential-for-longcool";
  const id = "cached-picture-1";
  const phrase = "The market was very busy today.";
  const teacher = await speak(id, phrase, { pin: litePriya });
  assert.deepEqual(teacher, asClip(litePriya));
  let attempts = 0;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(String(init?.body));
    if (body.model === "gemini-3.8-flash-lite-tts") {
      attempts++;
      return new Response("", {
        status: 429,
        headers: { "Retry-After": "120" },
      });
    }
    return interactionMock(url, init);
  };
  assert.equal(
    (await speak(id, "A new picture.", { visual: true, pin: litePriya }))
      .status,
    503,
  );
  assert.deepEqual(await speak(id, phrase, { visual: true }), teacher);
  assert.deepEqual(await speak("cached-picture-2", phrase), asClip(flashPriya));
  assert.equal(attempts, 1);
});
