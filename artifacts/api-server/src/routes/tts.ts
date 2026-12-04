import { Router } from "express";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const router = Router();
const execFileAsync = promisify(execFile);

const TTS_BUILD = "gemini-auto-latest-named-voices-v6";
const FALLBACK_GEMINI_TTS_MODELS = [
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
] as const;

const MODEL_DISCOVERY_TTL_MS = 5 * 60 * 1000;
let discoveredTtsModelsCache: { models: string[]; fetchedAt: number } | null = null;
let discoveryInFlight: Promise<string[]> | null = null;

function scoreTtsModel(name: string): number {
  const verMatch = name.match(/^gemini-(\d+)(?:\.(\d+))?/i);
  const major = verMatch ? parseInt(verMatch[1]!, 10) : 0;
  const minor = verMatch?.[2] ? parseInt(verMatch[2], 10) : 0;
  let score = major * 1000 + minor * 100;

  if (!/-(?:preview|exp)(?:-|$)/i.test(name)) score += 30;
  if (/-flash-tts/i.test(name)) score += 15;
  else if (/-pro-tts/i.test(name)) score += 10;
  else if (/-flash-lite-tts/i.test(name)) score += 6;
  else if (/flash/i.test(name)) score += 12;

  return score;
}

async function getLatestGeminiTtsModels(keys: string[]): Promise<string[]> {
  const pinned = process.env["GEMINI_TTS_MODEL"]?.trim();
  const buildList = (discovered: string[]) => {
    const merged = discovered.length ? [...discovered, ...(pinned ? [pinned] : [])] : [...(pinned ? [pinned] : []), ...FALLBACK_GEMINI_TTS_MODELS];
    return [...new Set(merged)];
  };

  const now = Date.now();
  if (discoveredTtsModelsCache && now - discoveredTtsModelsCache.fetchedAt < MODEL_DISCOVERY_TTL_MS) {
    return buildList(discoveredTtsModelsCache.models);
  }

  if (keys.length === 0) return buildList([]);

  if (!discoveryInFlight) {
    discoveryInFlight = (async () => {
      for (const apiKey of keys) {
        try {
          const available: Array<{ name?: string; supportedGenerationMethods?: string[] }> = [];
          let pageToken = "";
          for (let page = 0; page < 10; page++) {
            const url = `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(apiKey)}${pageToken ? "&pageToken=" + encodeURIComponent(pageToken) : ""}`;
            const res = await fetch(url, { signal: AbortSignal.timeout(4_000) });
            if (!res.ok) break;
            const data = await res.json() as { models?: typeof available; nextPageToken?: string };
            available.push(...(data.models ?? []));
            pageToken = data.nextPageToken ?? "";
            if (!pageToken) break;
          }
          const ttsModels = available
            .filter((m) =>
              m.supportedGenerationMethods?.includes("generateContent")
              && /^models\/gemini-.*-tts/i.test(m.name ?? ""),
            )
            .map((m) => m.name!.replace(/^models\//i, ""))
            .sort((a, b) => scoreTtsModel(b) - scoreTtsModel(a));

          if (ttsModels.length > 0) {
            discoveredTtsModelsCache = { models: ttsModels, fetchedAt: Date.now() };
            return ttsModels;
          }
        } catch {
          // Try next key or fall back to static list
        }
      }
      return [];
    })().finally(() => {
      discoveryInFlight = null;
    });
  }

  const discovered = await discoveryInFlight;
  return buildList(discovered);
}


// Cache generated Gemini audio in RAM so teacher intros & handoffs cost 0 credits and return in <5ms
// A teacher's model stays fixed for the duration of an active client session.
const tutorSessions = new Map<string, { model: string; touched: number }>();
const TUTOR_SESSION_TTL = 30 * 60 * 1000;
const AUDIO_CACHE = new Map<string, { audio: Buffer; contentType: string; provider: string; voiceLabel: string }>();

const CHARACTER_GENDER: Record<string, "female" | "male"> = {
  priya: "female", rohit: "male", maya: "female", arjun: "male",
  neha: "female", rahul: "male", ananya: "female", priya_coach: "female",
  raj: "male", vikram: "male", meera_coach: "female", kabir: "male",
  sanjay: "male", aryan: "male",
};

const CHARACTER_VOICE: Record<string, string> = {
  priya: "Kore",
  maya: "Aoede",
  neha: "Leda",
  ananya: "Zephyr",
  priya_coach: "Callirrhoe",
  meera_coach: "Despina",
  rohit: "Puck",
  arjun: "Charon",
  rahul: "Orus",
  raj: "Fenrir",
  vikram: "Enceladus",
  kabir: "Iapetus",
  sanjay: "Umbriel",
  aryan: "Algieba",
};

const EDGE_PERSONA_CONFIG: Record<string, { enVoice: string; hiVoice: string; pitch: string; rate: string }> = {
  priya:       { enVoice: "en-IN-NeerjaNeural",  hiVoice: "hi-IN-SwaraNeural",  pitch: "+0Hz", rate: "+2%" },
  maya:        { enVoice: "en-IN-NeerjaNeural",  hiVoice: "hi-IN-SwaraNeural",  pitch: "-2Hz", rate: "+0%" },
  neha:        { enVoice: "en-IN-NeerjaNeural",  hiVoice: "hi-IN-SwaraNeural",  pitch: "+3Hz", rate: "+3%" },
  ananya:      { enVoice: "en-IN-NeerjaNeural",  hiVoice: "hi-IN-SwaraNeural",  pitch: "+5Hz", rate: "+2%" },
  priya_coach: { enVoice: "en-IN-NeerjaNeural",  hiVoice: "hi-IN-SwaraNeural",  pitch: "+2Hz", rate: "+0%" },
  meera_coach: { enVoice: "en-IN-NeerjaNeural",  hiVoice: "hi-IN-SwaraNeural",  pitch: "-3Hz", rate: "+0%" },
  rohit:       { enVoice: "en-IN-PrabhatNeural", hiVoice: "hi-IN-MadhurNeural", pitch: "+0Hz", rate: "+2%" },
  arjun:       { enVoice: "en-IN-PrabhatNeural", hiVoice: "hi-IN-MadhurNeural", pitch: "-2Hz", rate: "+2%" },
  rahul:       { enVoice: "en-IN-PrabhatNeural", hiVoice: "hi-IN-MadhurNeural", pitch: "+2Hz", rate: "+0%" },
  raj:         { enVoice: "en-IN-PrabhatNeural", hiVoice: "hi-IN-MadhurNeural", pitch: "-5Hz", rate: "+0%" },
  vikram:      { enVoice: "en-IN-PrabhatNeural", hiVoice: "hi-IN-MadhurNeural", pitch: "-3Hz", rate: "+2%" },
  kabir:       { enVoice: "en-IN-PrabhatNeural", hiVoice: "hi-IN-MadhurNeural", pitch: "-1Hz", rate: "+2%" },
  sanjay:      { enVoice: "en-IN-PrabhatNeural", hiVoice: "hi-IN-MadhurNeural", pitch: "+3Hz", rate: "+0%" },
  aryan:       { enVoice: "en-IN-PrabhatNeural", hiVoice: "hi-IN-MadhurNeural", pitch: "+4Hz", rate: "+2%" },
};

const EDGE_VOICES: Record<string, { female: string; male: string }> = {
  English:   { female: "en-IN-NeerjaNeural",   male: "en-IN-PrabhatNeural" },
  Hindi:     { female: "hi-IN-SwaraNeural",    male: "hi-IN-MadhurNeural" },
  Bengali:   { female: "bn-IN-TanishaaNeural", male: "bn-IN-BashkarNeural" },
  Bangla:    { female: "bn-IN-TanishaaNeural", male: "bn-IN-BashkarNeural" },
  Tamil:     { female: "ta-IN-PallaviNeural",  male: "ta-IN-ValluvarNeural" },
  Telugu:    { female: "te-IN-ShrutiNeural",   male: "te-IN-MohanNeural" },
  Marathi:   { female: "mr-IN-AarohiNeural",   male: "mr-IN-ManoharNeural" },
  Gujarati:  { female: "gu-IN-DhwaniNeural",   male: "gu-IN-NiranjanNeural" },
  Kannada:   { female: "kn-IN-SapnaNeural",    male: "kn-IN-GaganNeural" },
  Malayalam: { female: "ml-IN-SobhanaNeural",  male: "ml-IN-MidhunNeural" },
  Punjabi:   { female: "pa-IN-VaaniNeural",    male: "pa-IN-OjasNeural" },
  Odia:      { female: "or-IN-SubhasiniNeural",male: "or-IN-SukantNeural" },
  Assamese:  { female: "as-IN-YashicaNeural",  male: "as-IN-PriyomNeural" },
  Urdu:      { female: "ur-PK-UzmaNeural",     male: "ur-PK-AsadNeural" },
};

function cleanForTTS(text: string): string {
  return text
    // Prevent leaked internal speech directions from being read aloud.
    .replace(/read the following transcript aloud verbatim in a warm natural indian conversational voice with no extra words\.?/gi, "")
    .replace(/^[A-Za-z\u00C0-\u00FF'\s]{2,30}:\s*/m, "")
    .replace(/\b(?:Ack|Next):\s*/gi, "")
    .replace(/^\s*\d+\.\s*/gm, "")
    .replace(/^\s*[-*•>]\s*/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/["“”‘’`~]/g, "")
    .replace(/\uFFFD+/g, "")
    .replace(/\s*[।|]\s*/g, ". ")
    .replace(/\s*[;:—–]+\s*/g, ", ")
    .replace(/\bBFSI\b/gi, "B F S I")
    .replace(/\bCEFR\b/gi, "C E F R")
    .replace(/\bRBI\b/gi, "R B I")
    .replace(/\bB2B\b/gi, "business to business")
    .replace(/\bUPI\b/gi, "U P I")
    .replace(/\bAPI\b/gi, "A P I")
    .replace(/\bSQL\b/gi, "S Q L")
    .replace(/\bKPI\b/gi, "K P I")
    .replace(/\bATS\b/gi, "A T S")
    .replace(/\bMBA\b/gi, "M B A")
    .replace(/\bHR\b/gi, "H R")
    .replace(/\bAI\b/gi, "A I")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function pcmToWav(pcm: Buffer): Buffer {
  if (pcm.length >= 44 && pcm.subarray(0, 4).toString("ascii") === "RIFF") return pcm;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(24_000, 24);
  header.writeUInt32LE(48_000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function getCandidateApiKeys(): string[] {
  const raw = [
    process.env["GEMINI_API_KEY"],
    process.env["GEMINI API KEY"],
    process.env["GOOGLE_API_KEY"],
    process.env["GEMINI_FALLBACK_API_KEY"],
    process.env["GEMINI_TTS_FALLBACK_API_KEY"],
    ...(process.env["GEMINI_API_KEYS"]?.split(",") ?? []),
  ];
  const keys = raw
    .map((k) => (k ?? "").replace(/^["'\s]+|["'\s]+$/g, ""))
    .filter((k) => k.length > 20);
  return [...new Set(keys)];
}

async function generateInteractionAudio(model: string, text: string, style: string, voice: string, key: string): Promise<Buffer> {
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      model, store: false,
      input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style }] }] }],
      response_format: { type: "audio", mime_type: "audio/wav" },
      generation_config: { speech_config: [{ voice }] },
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Gemini interactions HTTP ${response.status}`);
  type AudioPart = { type: string; data?: string };
  const result = await response.json() as { steps?: { type: string; content?: AudioPart[] }[] };
  const parts = result.steps?.filter(step => step.type === "model_output").flatMap(step => step.content ?? []);
  const encoded = parts?.find(part => part.type === "audio")?.data;
  if (!encoded) throw new Error("Gemini interaction returned no audio");
  const audio = Buffer.from(encoded, "base64");
  if (audio.length < 44 || audio.toString("ascii", 0, 4) !== "RIFF" || audio.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Gemini interaction returned an invalid WAV");
  }
  return audio;
}

async function callGeminiTtsEndpoint(
  endpointUrl: string,
  transcriptPrompt: string,
  voice: string,
  model: string,
  style?: string,
): Promise<Buffer> {
  const response = await fetch(endpointUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: transcriptPrompt, ...(style ? { speech_metadata: { style } } : {}) }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
        },
      },
    }),
    signal: AbortSignal.timeout(12_000),
  });

  const payload = (await response.json().catch(() => null)) as any;
  if (!response.ok) {
    const msg = payload?.error?.message ?? `${model} HTTP ${response.status}`;
    throw new Error(msg);
  }

  const encoded = payload?.candidates?.[0]?.content?.parts?.find((p: any) => p?.inlineData?.data)?.inlineData?.data;
  if (!encoded) throw new Error(`${model} returned no inlineData`);

  const audio = pcmToWav(Buffer.from(encoded, "base64"));
  if (audio.length <= 100) throw new Error(`${model} returned empty audio`);
  return audio;
}

async function generateGemini(
  text: string,
  voice: string,
  style: string,
  lockedModel?: string,
): Promise<{ audio: Buffer; model: string }> {
  const keys = getCandidateApiKeys();
  const availableModels = await getLatestGeminiTtsModels(keys);
  const models = [...new Set([...(lockedModel ? [lockedModel] : []), ...availableModels])];
  const failures: string[] = [];
  const invalidKeys = new Set<string>();
  // Send strictly the speakable text to TTS — instruction prose gets read aloud by neural/Gemini TTS models.
  const transcriptPrompt = text;
  const speakWithStyle = (url: string, model: string) => {
    if (/^gemini-3\.8/i.test(model)) return callGeminiTtsEndpoint(url, transcriptPrompt, voice, model, style)
      .catch(() => callGeminiTtsEndpoint(url, transcriptPrompt, voice, model));
    return callGeminiTtsEndpoint(url, transcriptPrompt, voice, model);
  };

  // Try all configured API keys on the top model first before downgrading to fallback TTS models.
  for (const model of models) {
    for (const apiKey of keys) {
      if (invalidKeys.has(apiKey)) continue;
      if (/^gemini-3\.8.*tts/.test(model)) {
        try {
          const audio = await generateInteractionAudio(model, text, style, voice, apiKey);
          return { audio, model };
        } catch {
          // Some account/key types expose this model only through generateContent.
        }
      }
      const glUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      try {
        const audio = await speakWithStyle(glUrl, model);
        return { audio, model };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failures.push(`${model}: ${msg}`);

        // Google Cloud / Vertex Express keys (`AQ.`) may require aiplatform.googleapis.com.
        if (apiKey.startsWith("AQ.") && /API key not valid|API_KEY_INVALID|not supported|permission|403|404/i.test(msg)) {
          const vertexUrl = `https://aiplatform.googleapis.com/v1beta1/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
          try {
            const audio = await speakWithStyle(vertexUrl, model);
            return { audio, model };
          } catch (vertexErr) {
            const vMsg = vertexErr instanceof Error ? vertexErr.message : String(vertexErr);
            failures.push(`${model} (vertex): ${vMsg}`);
            if (/API key not valid|API_KEY_INVALID/i.test(vMsg)) invalidKeys.add(apiKey);
            continue;
          }
        }

        if (/API key not valid|API_KEY_INVALID/i.test(msg)) {
          invalidKeys.add(apiKey);
        }
      }
    }
  }

  throw new Error(`Gemini TTS chain failed: ${failures.join(" | ")}`);
}

function detectScriptLanguage(text: string): string | null {
  if (/[\u0B80-\u0BFF]/.test(text)) return "Tamil";
  if (/[\u0C00-\u0C7F]/.test(text)) return "Telugu";
  if (/[\u0980-\u09FF]/.test(text)) return "Bengali";
  if (/[\u0A80-\u0AFF]/.test(text)) return "Gujarati";
  if (/[\u0C80-\u0CFF]/.test(text)) return "Kannada";
  if (/[\u0D00-\u0D7F]/.test(text)) return "Malayalam";
  if (/[\u0A00-\u0A7F]/.test(text)) return "Punjabi";
  if (/[\u0B00-\u0B7F]/.test(text)) return "Odia";
  if (/[\u0600-\u06FF]/.test(text)) return "Urdu";
  if (/[\u0900-\u097F]/.test(text)) return "Hindi";
  return null;
}

async function generateEdge(
  text: string,
  language: string,
  gender: "male" | "female",
  character: string,
): Promise<{ audio: Buffer; voice: string }> {
  const scriptLang = detectScriptLanguage(text);
  const persona = EDGE_PERSONA_CONFIG[character];
  const langVoices = EDGE_VOICES[scriptLang ?? language] ?? EDGE_VOICES["English"]!;

  let voice: string;
  if (scriptLang) {
    if (scriptLang === "Hindi") {
      voice = EDGE_VOICES[language === "Marathi" ? "Marathi" : "Hindi"]![gender];
    } else {
      voice = langVoices[gender];
    }
  } else {
    // Latin / English text must use an Indian-English neural voice even when the
    // learner's UI helper language is Hindi/Tamil/Telugu.
    voice = persona ? persona.enVoice : (gender === "male" ? "en-IN-PrabhatNeural" : "en-IN-NeerjaNeural");
  }

  const pitch = persona?.pitch ?? (gender === "male" ? "-2Hz" : "+0Hz");
  const rate = persona?.rate ?? "+2%";

  const directory = await mkdtemp(path.join(tmpdir(), "leadonto-tts-"));
  const output = path.join(directory, "speech.mp3");
  const python = process.env["EDGE_TTS_PYTHON"] || "python3";
  try {
    await execFileAsync(
      python,
      ["-m", "edge_tts", `--voice=${voice}`, `--pitch=${pitch}`, `--rate=${rate}`, "--text", text, `--write-media=${output}`],
      { timeout: 10_000, maxBuffer: 2 * 1024 * 1024 },
    );
    const audio = await readFile(output);
    if (audio.length < 100) throw new Error("Edge TTS returned empty audio");
    return { audio, voice: `${voice}(${character || gender},pitch=${pitch},rate=${rate})` };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function sendAudio(res: any, audio: Buffer, contentType: string, provider: string, voiceLabel: string) {
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Length", audio.length);
  res.setHeader("X-TTS-Provider", provider);
  res.setHeader("X-TTS-Model", voiceLabel);
  res.setHeader("X-TTS-Voice", voiceLabel);
  res.setHeader("X-TTS-Build", TTS_BUILD);
  res.end(audio);
}

router.post("/tts", async (req, res) => {
  const { text, language = "English", voiceStyle, gender, speechStyle, voiceSession } = req.body as {
    text?: string; language?: string; voiceStyle?: string; gender?: "male" | "female"; speechStyle?: string; voiceSession?: string;
  };
  if (typeof text !== "string" || !text.trim()) {
    res.status(400).json({ error: "Missing 'text' field" }); return;
  }
  const cleaned = cleanForTTS(text.trim());
  if (!cleaned) {
    res.status(400).json({ error: "No speakable text" }); return;
  }

  const character = (voiceStyle ?? "").trim().toLowerCase();
  const voiceGender: "male" | "female" =
    CHARACTER_GENDER[character] ?? (gender === "male" ? "male" : "female");
  const geminiVoice = CHARACTER_VOICE[character] ?? (voiceGender === "male" ? "Puck" : "Kore");
  const effectiveScriptLang = detectScriptLanguage(cleaned) ?? "English";

  const style = `${effectiveScriptLang === "English" ? "Natural Indian English (en-IN) pronunciation and accent. " : ""}Speak the transcript verbatim in a natural conversational voice. ${typeof speechStyle === "string" ? speechStyle.slice(0, 500) : ""}`;
  // Every named teacher and interviewer keeps one Gemini voice across languages.
  const lockedTutorVoice = Object.hasOwn(CHARACTER_VOICE, character);
  const sessionKey = lockedTutorVoice && typeof voiceSession === "string" && /^[a-zA-Z0-9_-]{10,100}$/.test(voiceSession)
    ? `${voiceSession}:${character}` : null;
  const now = Date.now();
  for (const [key, session] of tutorSessions) {
    if (now - session.touched > TUTOR_SESSION_TTL) tutorSessions.delete(key);
  }
  const lockedModel = sessionKey ? tutorSessions.get(sessionKey)?.model : undefined;
  const preferEdge = !lockedTutorVoice && req.query.provider === "edge";
  const cacheKey = `${preferEdge ? "edge" : "gemini"}:${character || voiceGender}:${effectiveScriptLang === "Hindi" && language === "Marathi" ? "Marathi" : effectiveScriptLang}:${style}:${cleaned}`;
  const cached = lockedTutorVoice ? undefined : AUDIO_CACHE.get(cacheKey);
  if (cached) {
    sendAudio(res, cached.audio, cached.contentType, cached.provider, cached.voiceLabel);
    return;
  }

  const failures: string[] = [];

  const tryEdge = async () => {
    const generated = await generateEdge(cleaned, language, voiceGender, character);
    if (AUDIO_CACHE.size > 400) {
      const oldestKey = AUDIO_CACHE.keys().next().value;
      if (oldestKey) AUDIO_CACHE.delete(oldestKey);
    }
    AUDIO_CACHE.set(cacheKey, { audio: generated.audio, contentType: "audio/mpeg", provider: "edge", voiceLabel: generated.voice });
    sendAudio(res, generated.audio, "audio/mpeg", "edge", generated.voice);
  };

  const tryGemini = async () => {
    const generated = await generateGemini(cleaned, geminiVoice, style, lockedModel);
    if (sessionKey) {
      const existing = tutorSessions.get(sessionKey);
      // If a model becomes unavailable, recover with the same named Gemini voice.
      if (tutorSessions.size >= 5000 && !existing) {
        const oldest = tutorSessions.keys().next().value;
        if (oldest) tutorSessions.delete(oldest);
      }
      tutorSessions.set(sessionKey, { model: generated.model, touched: Date.now() });
    }
    const voiceLabel = `${generated.model}:${geminiVoice}(${character || voiceGender})`;
    if (AUDIO_CACHE.size > 400) {
      const oldestKey = AUDIO_CACHE.keys().next().value;
      if (oldestKey) AUDIO_CACHE.delete(oldestKey);
    }
    if (!lockedTutorVoice) AUDIO_CACHE.set(cacheKey, { audio: generated.audio, contentType: "audio/wav", provider: "gemini", voiceLabel });
    sendAudio(res, generated.audio, "audio/wav", "gemini", voiceLabel);
  };

  if (preferEdge) {
    try { await tryEdge(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
    try { await tryGemini(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
  } else {
    // 1. PRIMARY: LATEST GEMINI TTS (gemini-3.8-flash-tts -> 3.8-flash-lite-tts -> 3.1-flash-tts-preview -> 2.5-flash-preview-tts)
    try { await tryGemini(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
    // Switching to Edge would change a named tutor's voice; keep the text reply instead.
    if (!lockedTutorVoice) {
      try { await tryEdge(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
    }
  }

  res.status(503).json({ error: "All TTS providers failed", details: ["Speech temporarily unavailable; no alternative tutor voice was used."] });
});

router.get("/tts/voices", async (_req, res) => {
  const models = await getLatestGeminiTtsModels(getCandidateApiKeys());
  res.json({
    build: TTS_BUILD,
    provider: "gemini-auto-latest",
    models,
    characters: CHARACTER_VOICE,
    edgePersonas: EDGE_PERSONA_CONFIG,
  });
});

export default router;
