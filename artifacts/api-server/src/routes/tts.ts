import { Router } from "express";
import { createSign } from "node:crypto";
import { execFile, spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import readline from "node:readline";
import { setTimeout as delay } from "node:timers/promises";

const router = Router();
const execFileAsync = promisify(execFile);

const TTS_BUILD = "gemini-38-tts-v20";
const FLASH = "gemini-3.8-flash-tts";
const LITE = "gemini-3.8-flash-lite-tts";
const CURRENT_MODELS = [FLASH, LITE];
const LEGACY_BACKUP = "gemini-3.1-flash-tts-preview";

type TtsTransportMode = "interactions" | "generateContent_styled" | "generateContent_plain";
type TutorSessionLock = { model: string; mode: TtsTransportMode; keyIndex?: number; touched: number };

const MODEL_DISCOVERY_TTL_MS = 15 * 60 * 1000;
const GLOBAL_ROUTE_TTL_MS = 3 * 60 * 1000;
let discoveredTtsModelsCache: { models: string[]; fetchedAt: number } | null = null;
let discoveryInFlight: Promise<string[]> | null = null;
const endpointCooldownUntil = new Map<string, number>();
// Rejecting a credential is independent of the requested model. Suppress
// repeated failed authentication across all Gemini TTS routes.
const guruAuthRetryAt = new Map<string, number>();
const invalidApiKeyUntil = new Map<string, number>();
const vertexKeyDisabledUntil = new Map<string, number>();
let vertexBillingDisabledUntil = 0;
let preferredGlobalRoute: { model: string; mode: TtsTransportMode; at: number } | null = null;

// A partial catalog or an obsolete deployment setting must never downgrade
// live speech to a preview model. Compare version components numerically.
function speechVersion(model: string) {
  const match = /^gemini-(\d+)(?:\.(\d+))?-flash(-lite)?-tts$/.exec(model);
  if (!match) return null;
  const major = Number(match[1]), minor = Number(match[2] ?? 0);
  if (major < 3 || (major === 3 && minor < 8)) return null;
  return { major, minor, lite: !!match[3] };
}

function orderedSpeechModels(discovered: string[]) {
  const configured = process.env["GEMINI_TTS_MODEL"]?.trim() ?? "";
  const candidates = new Set([...CURRENT_MODELS, ...discovered, configured]);
  return [...candidates].filter(model => speechVersion(model)).sort((a, b) => {
    const left = speechVersion(a)!, right = speechVersion(b)!;
    return right.major - left.major || right.minor - left.minor ||
      Number(b === configured) - Number(a === configured) || Number(left.lite) - Number(right.lite);
  });
}

function isModernGeminiTtsModel(model: string): boolean {
  return speechVersion(model) !== null;
}

function isApiKeyInvalid(key: string): boolean {
  return (invalidApiKeyUntil.get(key) ?? 0) > Date.now() || (guruAuthRetryAt.get(key) ?? 0) > Date.now();
}

function markApiKeyInvalid(key: string, durationMs = 15 * 60_000): void {
  const until = Date.now() + durationMs;
  invalidApiKeyUntil.set(key, Math.max(invalidApiKeyUntil.get(key) ?? 0, until));
  guruAuthRetryAt.set(key, Math.max(guruAuthRetryAt.get(key) ?? 0, until));
}

function setPreferredGlobalRoute(model: string, mode: TtsTransportMode): void {
  if (!isModernGeminiTtsModel(model)) return;
  if (!getPreferredGlobalRoute()) preferredGlobalRoute = { model, mode, at: Date.now() };
}

function getPreferredGlobalRoute(): { model: string; mode: TtsTransportMode } | null {
  if (!preferredGlobalRoute) return null;
  if (Date.now() - preferredGlobalRoute.at > GLOBAL_ROUTE_TTL_MS || !isModernGeminiTtsModel(preferredGlobalRoute.model)) {
    preferredGlobalRoute = null;
    return null;
  }
  return preferredGlobalRoute;
}

async function getLatestGeminiTtsModels(keys: string[], allowNetwork = true): Promise<string[]> {
  const buildList = (discovered: string[]) => [...orderedSpeechModels(discovered), LEGACY_BACKUP];
  const now = Date.now();
  if (discoveredTtsModelsCache && now - discoveredTtsModelsCache.fetchedAt < MODEL_DISCOVERY_TTL_MS) {
    return buildList(discoveredTtsModelsCache.models);
  }

  if (keys.length === 0) return buildList([]);

  if (!discoveryInFlight) {
    discoveryInFlight = (async () => {
      for (const apiKey of keys) {
        if (isApiKeyInvalid(apiKey)) continue;
        try {
          const available: Array<{ name?: string; supportedGenerationMethods?: string[] }> = [];
          let pageToken = "";
          for (let page = 0; page < 10; page++) {
            const url = new URL("https://generativelanguage.googleapis.com/v1beta/models");
            url.searchParams.set("pageSize", "100");
            if (pageToken) url.searchParams.set("pageToken", pageToken);
            const res = await fetch(url, { headers: { "x-goog-api-key": apiKey }, signal: AbortSignal.timeout(4_000) });
            if (res.status === 401) {
              markApiKeyInvalid(apiKey);
              break;
            }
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
            .filter(isModernGeminiTtsModel);

          if (ttsModels.length > 0) {
            discoveredTtsModelsCache = { models: ttsModels, fetchedAt: Date.now() };
            return ttsModels;
          }
        } catch {
          // Try next key or fall back to static list
        }
      }
      const models = discoveredTtsModelsCache?.models ?? [];
      discoveredTtsModelsCache = { models, fetchedAt: Date.now() };
      return models;
    })().finally(() => {
      discoveryInFlight = null;
    });
  }

  // Never block live fast voice turns waiting on cold model catalog discovery.
  if (!allowNetwork) {
    return buildList(discoveredTtsModelsCache?.models ?? []);
  }

  const discovered = await discoveryInFlight;
  return buildList(discovered);
}


// Cache generated Gemini audio in RAM so teacher intros, handoffs, & repeated turns return in <5ms
// Session pins identify speakers. A blocked model can use its 3.8 sibling with the same voice.
const tutorSessions = new Map<string, TutorSessionLock>();
const TUTOR_SESSION_TTL = 30 * 60 * 1000;
type AudioClip = { audio: Buffer; contentType: string; provider: string; voiceLabel: string; route?: TutorSessionLock };
const AUDIO_CACHE = new Map<string, AudioClip>();
// Store the actual speaker which won the first request, including a fallback.
// Client pins restore the same route after a restart or a change of replica.
type GuruSpeaker = Pick<AudioClip, "provider" | "voiceLabel" | "route"> & { touched: number };
const guruSpeakers = new Map<string, GuruSpeaker>();
const selectingVoice = new Map<string, Promise<void>>();
const recordingCaption = new Map<string, Promise<void>>();
const edgeSessions = new Map<string, { voice: string; touched: number }>();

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

const EDGE_PERSONA_CONFIG: Record<string, { enVoice: string; hiVoice: string }> = {
  priya:       { enVoice: "en-IN-NeerjaExpressiveNeural", hiVoice: "hi-IN-SwaraNeural" },
  priya_coach: { enVoice: "en-IN-NeerjaNeural",           hiVoice: "hi-IN-SwaraNeural" },
  maya:        { enVoice: "hi-IN-SwaraNeural",            hiVoice: "hi-IN-SwaraNeural" },
  neha:        { enVoice: "bn-IN-TanishaaNeural",         hiVoice: "hi-IN-SwaraNeural" },
  ananya:      { enVoice: "mr-IN-AarohiNeural",           hiVoice: "hi-IN-SwaraNeural" },
  meera_coach: { enVoice: "ta-IN-PallaviNeural",          hiVoice: "hi-IN-SwaraNeural" },
  rohit:       { enVoice: "en-IN-PrabhatNeural",          hiVoice: "hi-IN-MadhurNeural" },
  raj:         { enVoice: "hi-IN-MadhurNeural",           hiVoice: "hi-IN-MadhurNeural" },
  arjun:       { enVoice: "te-IN-MohanNeural",            hiVoice: "hi-IN-MadhurNeural" },
  rahul:       { enVoice: "kn-IN-GaganNeural",            hiVoice: "hi-IN-MadhurNeural" },
  vikram:      { enVoice: "mr-IN-ManoharNeural",          hiVoice: "hi-IN-MadhurNeural" },
  kabir:       { enVoice: "ml-IN-MidhunNeural",           hiVoice: "hi-IN-MadhurNeural" },
  sanjay:      { enVoice: "gu-IN-NiranjanNeural",         hiVoice: "hi-IN-MadhurNeural" },
  aryan:       { enVoice: "ta-IN-ValluvarNeural",         hiVoice: "hi-IN-MadhurNeural" },
};

const EDGE_VOICES: Record<string, { female: string; male: string }> = {
  English:   { female: "en-IN-NeerjaExpressiveNeural", male: "en-IN-PrabhatNeural" },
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
  Urdu:      { female: "ur-IN-GulNeural",      male: "ur-IN-SalmanNeural" },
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
    process.env["GEMINI_API_KEY_BACKUP"],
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

function endpointCooldownKey(model: string, mode: string, key: string): string {
  return `${model}:${mode}:${key.slice(-8)}`;
}

function isEndpointCoolingDown(model: string, mode: string, key: string): boolean {
  return (endpointCooldownUntil.get(endpointCooldownKey(model, mode, key)) ?? 0) > Date.now();
}

// Retain only the status, safe failure flags, and the provider's retry window.
// Error bodies can include account details or the learner's transcript.
class SpeechHttpError extends Error {
  readonly waitMs: number;
  readonly billingDisabled: boolean;
  readonly invalidApiKey: boolean;
  constructor(readonly status: number, retryAfter: string | null, body: string) {
    super("Speech HTTP " + status);
    const seconds = retryAfter?.trim();
    const headerMs = !seconds ? 0 : /^\d+(?:\.\d+)?$/.test(seconds)
      ? Number(seconds) * 1000 : (Date.parse(seconds) - Date.now()) || 0;
    const hint = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(body);
    this.waitMs = Math.ceil(Math.max(0, headerMs, Number(hint?.[1] ?? 0) * 1000));
    this.billingDisabled = status === 403 && /requires billing|BILLING_DISABLED|API has not been used|disabled/i.test(body);
    this.invalidApiKey = status === 401 || /API_KEY_INVALID|API key not valid|ACCESS_TOKEN_TYPE_UNSUPPORTED/i.test(body);
  }
}

function markEndpointCooldown(model: string, mode: string, key: string, statusOrMsg: unknown): void {
  const text = statusOrMsg instanceof Error ? statusOrMsg.message : String(statusOrMsg ?? "");
  const httpErr = statusOrMsg instanceof SpeechHttpError ? statusOrMsg : undefined;
  const isRateLimit = httpErr?.status === 429 || /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(text);
  const isAuthErr = Boolean(httpErr?.invalidApiKey) || /\b401\b|UNAUTHENTICATED|API_KEY_INVALID|API key not valid|ACCESS_TOKEN_TYPE_UNSUPPORTED/i.test(text);
  const isUnsupported = isAuthErr || /\b(?:400|403|404)\b|not found|not supported|INVALID_ARGUMENT|PERMISSION_DENIED/i.test(text);
  const wait = httpErr ? httpErr.waitMs : 0;
  if (isAuthErr && key !== "vertex") {
    markApiKeyInvalid(key);
  }
  if (key === "vertex" && httpErr?.billingDisabled) {
    vertexBillingDisabledUntil = Math.max(vertexBillingDisabledUntil, Date.now() + 15 * 60_000);
  }
  // An invalid transcript must not disable a working model for other speakers.
  if (httpErr && httpErr.status === 400) return;
  if (!isRateLimit && !isUnsupported && !wait) return;
  const duration = isUnsupported ? 15 * 60_000 : wait || 45_000;
  const id = endpointCooldownKey(model, mode, key);
  endpointCooldownUntil.set(id, Math.max(endpointCooldownUntil.get(id) ?? 0, Date.now() + duration));
}

function stripWavHeaderIfPresent(buf: Buffer): Buffer {
  if (buf.length >= 44 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WAVE") {
    return buf.subarray(44);
  }
  return buf;
}

async function streamGeminiAudioEndpoint(
  model: string,
  text: string,
  voice: string,
  style: string,
  apiKey: string,
  useStyle: boolean,
  onFirstAudio: () => void,
  onPcmChunk: (chunk: Buffer) => void,
  signal: AbortSignal,
  interactions = false,
  vertex?: {project:string;token:string},
): Promise<Buffer> {
  const base = "https://generativelanguage.googleapis.com/v1beta/";
  const url = vertex ? "https://aiplatform.googleapis.com/v1/projects/"+encodeURIComponent(vertex.project)+"/locations/global/publishers/google/models/"+model+":streamGenerateContent?alt=sse" : base + (interactions ? "interactions" : `models/${model}:streamGenerateContent?alt=sse`);
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(vertex?{Authorization:"Bearer "+vertex.token}:{"x-goog-api-key":apiKey}) },
    body: JSON.stringify(vertex ? {
      contents:[{role:"user",parts:[{text,speechMetadata:{style}}]}],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { voice } } }
    } : interactions ? {
      model, stream: true, store: false,
      input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style }] }] }],
      response_format: { type: "audio", mime_type: "audio/l16" },
      generation_config: { speech_config: [{ voice }] },
    } : {
      contents: [{ parts: [{ text, ...(useStyle && style ? { speechMetadata: { style } } : {}) }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
        },
      },
    }),
    signal,
  });

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new SpeechHttpError(response.status, response.headers.get("retry-after"), detail);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let sseBuffer = "";
  const pcmChunks: Buffer[] = [];
  let started = false;

  const handleEventBlock = (block: string) => {
    const dataLines = block
      .split(/\r?\n/)
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .filter(Boolean);
    if (!dataLines.length) return;
    const rawJson = dataLines.join("");
    if (rawJson === "[DONE]") return;
    let payload: {
      event_type?: string;
      error?: { code?: number };
      delta?: { type?: string; data?: string };
      candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string } }> } }>;
    };
    try {
      payload = JSON.parse(rawJson);
    } catch {
      return;
    }
    if (payload.error || payload.event_type === "error") {
      const code = Number(payload.error?.code);
      if (code >= 400 && code < 600) throw new SpeechHttpError(code, null, rawJson);
      throw new Error("Gemini stream failed");
    }
    const parts = payload.event_type === "step.delta" && payload.delta?.type === "audio"
      ? [{ inlineData: { data: payload.delta.data } }]
      : payload?.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      const encoded = part?.inlineData?.data;
      if (!encoded) continue;
      let chunkBuf: Buffer = Buffer.from(encoded, "base64");
      if (!chunkBuf.length) continue;
      if (!started) {
        chunkBuf = stripWavHeaderIfPresent(chunkBuf);
        if (!chunkBuf.length) continue;
        started = true;
        onFirstAudio();
      }
      if (chunkBuf.length) {
        pcmChunks.push(chunkBuf);
        onPcmChunk(chunkBuf);
      }
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      sseBuffer += decoder.decode(value, { stream: true });
      let sepIdx: number;
      while ((sepIdx = sseBuffer.indexOf("\n\n")) >= 0 || (sepIdx = sseBuffer.indexOf("\r\n\r\n")) >= 0) {
        const isCrLf = sseBuffer.startsWith("\r\n\r\n", sepIdx);
        const block = sseBuffer.slice(0, sepIdx);
        sseBuffer = sseBuffer.slice(sepIdx + (isCrLf ? 4 : 2));
        if (block.trim()) handleEventBlock(block);
      }
    }
    if (sseBuffer.trim()) handleEventBlock(sseBuffer);
  } finally {
    reader.releaseLock();
  }

  if (pcmChunks.length === 0) {
    throw new Error(`${model} stream returned no inline audio chunks`);
  }
  return pcmToWav(Buffer.concat(pcmChunks));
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
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new SpeechHttpError(response.status, response.headers.get("retry-after"), detail);
  }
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
      contents: [{ parts: [{ text: transcriptPrompt, ...(style ? { speechMetadata: { style } } : {}) }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
        },
      },
    }),
    signal: AbortSignal.timeout(12_000),
  });

  const rawBody = await response.text().catch(() => "");
  let payload: any = null;
  try {
    payload = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    payload = null;
  }
  if (!response.ok) {
    throw new SpeechHttpError(response.status, response.headers.get("retry-after"), rawBody);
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
  locked?: { model: string; mode: TtsTransportMode; keyIndex?: number },
): Promise<{ audio: Buffer; model: string; mode: TtsTransportMode; keyIndex: number }> {
  const keys = getCandidateApiKeys();
  const availableModels = locked ? [] : await getLatestGeminiTtsModels(keys, false);
  // Start with the session-locked model (or the last known healthy global route)
  // so Q1 and Q2 never needlessly probe failing endpoints or switch voice timbre.
  const activeRoute = getPreferredGlobalRoute();
  const orderedModels = [...new Set([
    ...(locked?.model ? [locked.model] : []),
    ...(!locked?.model && activeRoute ? [activeRoute.model] : []),
    ...availableModels,
  ])];
  const failures: string[] = [];
  const invalidKeys = new Set<string>();
  const transcriptPrompt = text;

  const modesForModel = (model: string): TtsTransportMode[] => {
    if (locked) return [locked.mode];
    const modern = isModernGeminiTtsModel(model);
    const defaultModes: TtsTransportMode[] = modern
      ? ["generateContent_styled", "generateContent_plain", "interactions"]
      : ["generateContent_plain"];
    const hint = activeRoute?.model === model ? activeRoute.mode : undefined;
    return hint ? [...new Set([hint, ...defaultModes])] : defaultModes;
  };

  for (const model of orderedModels) {
    const modes = modesForModel(model);
    for (const mode of modes) {
      const keyOrder = locked?.keyIndex != null && keys[locked.keyIndex]
        ? [locked.keyIndex, ...keys.map((_, idx) => idx).filter((idx) => idx !== locked.keyIndex)]
        : keys.map((_, idx) => idx);
      for (const keyIndex of keyOrder) {
        const apiKey = keys[keyIndex]!;
        if (invalidKeys.has(apiKey) || isApiKeyInvalid(apiKey) || isEndpointCoolingDown(model, mode, apiKey)) continue;
        try {
          if (mode === "interactions") {
            const audio = await generateInteractionAudio(model, transcriptPrompt, style, voice, apiKey);
            setPreferredGlobalRoute(model, mode);
            return { audio, model, mode, keyIndex };
          }
          const glUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const audio = await callGeminiTtsEndpoint(
            glUrl,
            transcriptPrompt,
            voice,
            model,
            mode === "generateContent_styled" ? style : undefined,
          );
          setPreferredGlobalRoute(model, mode);
          return { audio, model, mode, keyIndex };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          failures.push(`${model}[${mode}]: ${msg}`);
          markEndpointCooldown(model, mode, apiKey, err);
          const isAuthFailure = (err instanceof SpeechHttpError && err.invalidApiKey)
            || /API key not valid|API_KEY_INVALID|ACCESS_TOKEN_TYPE_UNSUPPORTED/i.test(msg);
          if (isAuthFailure) {
            invalidKeys.add(apiKey);
            markApiKeyInvalid(apiKey);
            continue;
          }
          const canTryVertexKey = mode !== "interactions"
            && apiKey.startsWith("AQ.")
            && (vertexKeyDisabledUntil.get(apiKey) ?? 0) <= Date.now()
            && ((err instanceof SpeechHttpError && (err.status === 403 || err.status === 404))
              || /not supported|permission|403|404/i.test(msg));
          if (canTryVertexKey) {
            const vertexUrl = `https://aiplatform.googleapis.com/v1beta1/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
            try {
              const audio = await callGeminiTtsEndpoint(vertexUrl, transcriptPrompt, voice, model, mode === "generateContent_styled" ? style : undefined);
              setPreferredGlobalRoute(model, mode);
              return { audio, model, mode, keyIndex };
            } catch (vertexErr) {
              const vMsg = vertexErr instanceof Error ? vertexErr.message : String(vertexErr);
              failures.push(`${model} (vertex): ${vMsg}`);
              if (vertexErr instanceof SpeechHttpError && (vertexErr.invalidApiKey || vertexErr.billingDisabled)) {
                vertexKeyDisabledUntil.set(apiKey, Date.now() + 15 * 60_000);
              }
              continue;
            }
          }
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

const EDGE_WORKER_PY = `
import asyncio, base64, json, sys, edge_tts

# The Edge service returns 24 kHz mono MP3 frames. Decode as they arrive.
# If no decoder is installed the complete MP3 path still works.
import ctypes as c
try:
    lib = c.CDLL("libmpg123.so.0")
    lib.mpg123_init()
    lib.mpg123_new.restype = c.c_void_p
    lib.mpg123_new.argtypes = (c.c_char_p, c.POINTER(c.c_int))
    lib.mpg123_open_feed.argtypes = (c.c_void_p,)
    lib.mpg123_feed.argtypes = (c.c_void_p, c.c_char_p, c.c_size_t)
    lib.mpg123_read.argtypes = (c.c_void_p, c.c_void_p, c.c_size_t, c.POINTER(c.c_size_t))
    lib.mpg123_getformat.argtypes = (c.c_void_p, c.POINTER(c.c_long), c.POINTER(c.c_int), c.POINTER(c.c_int))
    lib.mpg123_delete.argtypes = (c.c_void_p,)
    lib.mpg123_delete.restype = None
except (OSError, AttributeError):
    lib = None

class PcmStream:
    def __init__(self):
        self.handle = lib.mpg123_new(None, None) if lib else None
        if self.handle and lib.mpg123_open_feed(self.handle) != 0:
            self.close()

    def close(self):
        if self.handle:
            lib.mpg123_delete(self.handle)
            self.handle = None

    def decode(self, packet):
        if not self.handle or lib.mpg123_feed(self.handle, packet, len(packet)) != 0:
            return b""
        pcm = bytearray()
        buf, used = c.create_string_buffer(16384), c.c_size_t()
        while True:
            status = lib.mpg123_read(self.handle, buf, len(buf), c.byref(used))
            if status == -11:  # MPG123_NEW_FORMAT
                rate, channels, enc = c.c_long(), c.c_int(), c.c_int()
                if lib.mpg123_getformat(self.handle, c.byref(rate), c.byref(channels), c.byref(enc)) or (rate.value, channels.value, enc.value) != (24000, 1, 0xd0):
                    self.close()
                    return b""
            if used.value:
                pcm.extend(buf.raw[:used.value])
            if status != -11 and (status != 0 or not used.value):
                return bytes(pcm)

async def handle(line):
    req_id = None
    decoder = None
    try:
        req = json.loads(line)
        req_id = req.get("id")
        if req.get("warmup"):
            out = {"id": req_id, "ok": True, "b64": ""}
        else:
            comm = edge_tts.Communicate(
                req["text"],
                req["voice"],
                connect_timeout=4,
                receive_timeout=7,
            )
            decoder = PcmStream() if req.get("stream") else None
            chunks = []
            async for msg in comm.stream():
                if msg["type"] == "audio":
                    chunks.append(msg["data"])
                    if decoder:
                        pcm = decoder.decode(msg["data"])
                        if pcm:
                            print(json.dumps({"id": req_id, "pcm": base64.b64encode(pcm).decode("ascii")}), flush=True)
            audio = b"".join(chunks)
            out = {"id": req_id, "ok": len(audio) >= 100, "b64": base64.b64encode(audio).decode("ascii")}
    except Exception as exc:
        out = {"id": req_id, "ok": False, "error": str(exc)}
    finally:
        if decoder:
            decoder.close()
    sys.stdout.write(json.dumps(out) + "\\n")
    sys.stdout.flush()

async def main():
    loop = asyncio.get_running_loop()
    tasks = set()
    while True:
        line = await loop.run_in_executor(None, sys.stdin.readline)
        if not line:
            break
        task = asyncio.create_task(handle(line))
        tasks.add(task)
        task.add_done_callback(tasks.discard)
    if tasks:
        await asyncio.gather(*tasks)

asyncio.run(main())
`.trim();

type PendingEdgeRequest = {
  onPcm?: (chunk: Buffer) => void;
  resolve: (audio: Buffer) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

let edgeWorkerProc: ChildProcessWithoutNullStreams | null = null;
let edgeWorkerReqSeq = 0;
const pendingEdgeRequests = new Map<number, PendingEdgeRequest>();
const IN_FLIGHT_TTS = new Map<string, Promise<AudioClip>>();

function resetEdgeWorker(reason: string): void {
  const proc = edgeWorkerProc;
  edgeWorkerProc = null;
  for (const [id, entry] of pendingEdgeRequests) {
    clearTimeout(entry.timer);
    pendingEdgeRequests.delete(id);
    entry.reject(new Error(reason));
  }
  if (proc && !proc.killed) {
    try { proc.kill(); } catch { /* ignore */ }
  }
}

function getEdgeWorker(): ChildProcessWithoutNullStreams {
  if (edgeWorkerProc && edgeWorkerProc.exitCode === null && !edgeWorkerProc.killed && edgeWorkerProc.stdin.writable) {
    return edgeWorkerProc;
  }
  const python = process.env["EDGE_TTS_PYTHON"] || "python3";
  const proc = spawn(python, ["-u", "-c", EDGE_WORKER_PY], { stdio: ["pipe", "pipe", "pipe"] });
  edgeWorkerProc = proc;
  // A worker that exits between the writable check and write emits an error
  // on stdin as well as in the callback. Release its waiters for fallback.
  proc.stdin.on("error", () => {
    if (edgeWorkerProc === proc) resetEdgeWorker("Edge speech worker pipe closed");
  });
  proc.stderr.resume();

  const rl = readline.createInterface({ input: proc.stdout });
  rl.on("line", (line) => {
    try {
      const msg = JSON.parse(line) as { id?: number; ok?: boolean; b64?: string; pcm?: string; error?: string };
      const pending = typeof msg.id === "number" ? pendingEdgeRequests.get(msg.id) : undefined;
      if (!pending) return;
      if (msg.pcm) {
        pending.onPcm?.(Buffer.from(msg.pcm, "base64"));
        return;
      }
      clearTimeout(pending.timer);
      pendingEdgeRequests.delete(msg.id!);
      if (!msg.ok) {
        pending.reject(new Error(msg.error || "Edge TTS worker returned empty audio"));
        return;
      }
      pending.resolve(msg.b64 ? Buffer.from(msg.b64, "base64") : Buffer.alloc(0));
    } catch {
      // Ignore non-JSON worker diagnostic output
    }
  });

  proc.on("error", (err) => {
    if (edgeWorkerProc === proc) resetEdgeWorker(`Edge TTS worker error: ${err.message}`);
  });
  proc.on("exit", (code) => {
    rl.close();
    if (edgeWorkerProc === proc) resetEdgeWorker(`Edge TTS worker exited (${code ?? "signal"})`);
  });
  return proc;
}

function runEdgeWorkerRequest(payload: Record<string, unknown>, timeoutMs = 9_500, onPcm?: (chunk: Buffer) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    let proc: ChildProcessWithoutNullStreams;
    try {
      proc = getEdgeWorker();
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)));
      return;
    }
    const id = ++edgeWorkerReqSeq;
    const timer = setTimeout(() => {
      pendingEdgeRequests.delete(id);
      reject(new Error("Edge TTS worker timed out"));
    }, timeoutMs);
    pendingEdgeRequests.set(id, { resolve, reject, timer, onPcm });
    proc.stdin.write(`${JSON.stringify({ id, ...payload, stream: !!onPcm })}\n`, (writeErr) => {
      if (writeErr) {
        clearTimeout(timer);
        pendingEdgeRequests.delete(id);
        reject(writeErr);
      }
    });
  });
}

/** Pre-warm the persistent Python Edge TTS worker so the first user turn avoids cold Python startup lag. */
export async function warmEdgeTtsWorker(): Promise<void> {
  try {
    await runEdgeWorkerRequest({ warmup: true }, 8_000);
  } catch {
    // Non-fatal; worker will respawn cleanly on demand
  }
}

async function generateEdgeCli(text: string, voice: string): Promise<Buffer> {
  const directory = await mkdtemp(path.join(tmpdir(), "leadonto-tts-"));
  const output = path.join(directory, "speech.mp3");
  const python = process.env["EDGE_TTS_PYTHON"] || "python3";
  try {
    await execFileAsync(
      python,
      ["-m", "edge_tts", `--voice=${voice}`, "--text", text, `--write-media=${output}`],
      { timeout: 10_000, maxBuffer: 2 * 1024 * 1024 },
    );
    const audio = await readFile(output);
    if (audio.length < 100) throw new Error("Edge TTS returned empty audio");
    return audio;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function resolveEdgeVoice(
  text: string,
  language: string,
  gender: "male" | "female",
  character: string,
): { voice: string; voiceLabel: string } {
  const scriptLang = detectScriptLanguage(text);
  const persona = EDGE_PERSONA_CONFIG[character];
  const langVoices = EDGE_VOICES[scriptLang ?? language] ?? EDGE_VOICES["English"]!;

  let voice: string;
  if (scriptLang) {
    voice = scriptLang === "Hindi"
      ? EDGE_VOICES[language === "Marathi" ? "Marathi" : "Hindi"]![gender]
      : langVoices[gender];
  } else {
    // All English turns use each coach's unique Indian Neural voice.
    voice = persona ? persona.enVoice : (gender === "male" ? "en-IN-PrabhatNeural" : "en-IN-NeerjaExpressiveNeural");
  }
  return { voice, voiceLabel: `${voice}(${character || gender})` };
}

async function generateEdge(text: string, { voice, voiceLabel }: ReturnType<typeof resolveEdgeVoice>, fast = false, guru = false, onPcm?: (chunk: Buffer) => void): Promise<{ audio: Buffer; voice: string }> {
  let audio: Buffer;
  try {
    if (guru && !onPcm) {
      // Keep the original clip eligible while a stalled request retries once.
      // Only complete clips can race. PCM may already be playing.
      const first = runEdgeWorkerRequest({ text, voice }, 3_750);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const retry = new Promise<void>((start) => {
        timer = setTimeout(start, 1_200);
        void first.catch(() => start());
      }).then(() => runEdgeWorkerRequest({ text, voice }, 2_550));
      try {
        audio = await Promise.any([first, retry]);
      } finally {
        clearTimeout(timer);
      }
    } else {
      audio = await runEdgeWorkerRequest({ text, voice }, onPcm ? 4_000 : fast ? 3_500 : 9_500, onPcm);
    }
    if (audio.length < 100) throw new Error("Edge TTS worker returned insufficient audio");
  } catch (error) {
    if (guru) throw error;
    audio = await generateEdgeCli(text, voice);
  }
  return { audio, voice: voiceLabel };
}

// Independent Google Cloud TTS fallback using existing service account.
const CLOUD_LOCALES: Record<string, string> = {
  English: "en-IN", Hindi: "hi-IN", Tamil: "ta-IN", Telugu: "te-IN", Bengali: "bn-IN",
  Marathi: "mr-IN", Gujarati: "gu-IN", Kannada: "kn-IN", Malayalam: "ml-IN",
  Punjabi: "pa-IN", Urdu: "ur-IN", Odia: "or-IN", Assamese: "as-IN",
};
type CloudTarget = "speech" | "vertex";
function accountFor(target: CloudTarget) {
  const speech = process.env["GOOGLE_CLOUD_TTS_SERVICE_ACCOUNT_JSON"] || process.env["GOOGLE_TTS_SERVICE_ACCOUNT_JSON"];
  const vertex = process.env["GOOGLE_VERTEX_SERVICE_ACCOUNT_JSON"];
  return target === "vertex" ? vertex || speech : speech || vertex;
}
function cloudProject() {
  try {
    const raw = accountFor("vertex");
    const project = raw && JSON.parse(raw).project_id;
    return typeof project === "string" && /^[a-z][a-z0-9-]{4,61}$/.test(project) ? project : "";
  } catch { return ""; }
}
// A Cloud TTS account can have different permissions from the Vertex account.
const cloudTokens = new Map<CloudTarget, { value: string; expires: number }>();
const tokenRequests = new Map<CloudTarget, Promise<string>>();
async function getCloudTtsToken(target: CloudTarget = "speech"): Promise<string> {
  const cached = cloudTokens.get(target);
  if (cached && cached.expires > Date.now() + 60_000) return cached.value;
  const pending = tokenRequests.get(target);
  if (pending) return pending;
  const request = (async () => {
    const raw = accountFor(target);
    if (!raw) throw new Error("Cloud TTS credentials not configured");
    const account = JSON.parse(raw) as { client_email?: string; private_key?: string };
    if (!account.client_email || !account.private_key) throw new Error("Invalid Cloud TTS service account");
    const now = Math.floor(Date.now() / 1000);
    const encode = (data: object) => Buffer.from(JSON.stringify(data)).toString("base64url");
    const unsigned = encode({ alg: "RS256", typ: "JWT" }) + "." + encode({
      iss: account.client_email, scope: "https://www.googleapis.com/auth/cloud-platform",
      aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
    });
    const signer = createSign("RSA-SHA256"); signer.update(unsigned); signer.end();
    const assertion = unsigned + "." + signer.sign(account.private_key.replace(/\\n/g, "\n")).toString("base64url");
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Cloud TTS OAuth HTTP " + response.status);
    const data = await response.json() as { access_token?: string; expires_in?: number };
    if (!data.access_token) throw new Error("Cloud TTS OAuth returned no access token");
    cloudTokens.set(target, { value: data.access_token, expires: Date.now() + (data.expires_in ?? 3600) * 1000 });
    return data.access_token;
  })().finally(() => { tokenRequests.delete(target); });
  tokenRequests.set(target, request);
  return request;
}
const guruVoices = new Map([
  ["priya", "A"], ["rohit", "B"], ["arjun", "C"],
  ["maya", "D"], ["neha", "E"], ["rahul", "F"],
]);
let guruRetryAt = 0;
async function generateCloudTts(text: string, language: string, gender: "male" | "female", character: string, fast = false, name?: string) {
  const detected = detectScriptLanguage(text);
  const locale = name?.slice(0, 5) ?? CLOUD_LOCALES[detected === "Hindi" && language === "Marathi" ? "Marathi" : detected ?? "English"] ?? "en-IN";
  const token = await getCloudTtsToken();
  const voice = { languageCode: locale, name, ssmlGender: gender === "female" ? "FEMALE" : "MALE" };
  const response = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
    method: "POST", headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ input: { text }, voice, audioConfig: { audioEncoding: "MP3", speakingRate: 1 } }),
    signal: AbortSignal.timeout(name ? 1250 : fast ? 2500 : 8000),
  });
  if (!response.ok) throw new Error("Cloud TTS HTTP " + response.status);
  const data = await response.json() as { audioContent?: string };
  const audio = Buffer.from(data.audioContent ?? "", "base64");
  if (audio.length < 512) throw new Error("Cloud TTS returned no playable audio");
  return { audio, voiceLabel: (name ?? locale + "-" + gender) + "(" + (character || gender) + ")" };
}

function sendAudio(res: any, audio: Buffer, contentType: string, provider: string, voiceLabel: string, extraHeaders?: Record<string, string>) {
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Length", audio.length);
  res.setHeader("X-TTS-Provider", provider);
  res.setHeader("X-TTS-Model", voiceLabel);
  res.setHeader("X-TTS-Voice", voiceLabel);
  res.setHeader("X-TTS-Build", TTS_BUILD);
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  }
  res.end(audio);
}

router.post("/tts", async (req, res) => {
  const reqStartedAt = Date.now();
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

  // Keep speech style explicit and deterministic across turns for natural en-IN cadence.
  const indianAccentGuidance = effectiveScriptLang === "English"
    ? "Audio Profile: Warm Indian voice coach. Accent: Speak in clear, natural standard Indian English (en-IN) pronunciation, cadence, and rhythm, not American or British. "
    : "";
  const style = `${indianAccentGuidance}Tone: Warm, confident, articulate, conversational.${typeof speechStyle === "string" && speechStyle.trim() ? ` ${speechStyle.trim().slice(0, 160)}` : ""}`.trim();
  // Every named teacher and interviewer keeps one Gemini voice and one model across turns.
  const lockedTutorVoice = Object.hasOwn(CHARACTER_VOICE, character);
  // Interview Ace also sends complete clips during prefetch and replay.
  const interviewer = lockedTutorVoice && !guruVoices.has(character);
  const guru = lockedTutorVoice && req.query.provider !== "edge" && (interviewer || req.query.voice === "guru");
  const visual = guru && req.query.lesson === "visual";
  if (visual) res.setHeader("X-TTS-Lesson", "visual");
  // The helper language can share a script with another language. Pure English
  // examples always use the teacher, even when the UI is set to a helper.
  const spokenLanguage = effectiveScriptLang === "Hindi" && language === "Marathi" ? "Marathi"
    : effectiveScriptLang === "Bengali" && language === "Assamese" ? "Assamese" : effectiveScriptLang;
  const sessionKey = lockedTutorVoice && typeof voiceSession === "string" && /^[a-zA-Z0-9_-]{10,100}$/.test(voiceSession)
    ? (guru ? `guru:${voiceSession}:${character}:${spokenLanguage}` : `${voiceSession}:${character}`) : null;
  const now = Date.now();
  for (const [key, session] of tutorSessions) {
    if (now - session.touched > TUTOR_SESSION_TTL) tutorSessions.delete(key);
  }
  for (const [key, entry] of edgeSessions) {
    if (now - entry.touched > TUTOR_SESSION_TTL) edgeSessions.delete(key);
  }
  for (const [key, entry] of guruSpeakers) {
    if (now - entry.touched > TUTOR_SESSION_TTL) guruSpeakers.delete(key);
  }
  // Only serialize initial selection. Release on the first audio packet so
  // preparing the next sentence need not wait for the whole clip to finish.
  let voiceChosen: (() => void) | undefined;
  if (sessionKey) {
    while (selectingVoice.has(sessionKey)) await selectingVoice.get(sessionKey);
    if (res.destroyed) return;
    if (guru ? !guruSpeakers.has(sessionKey) : !tutorSessions.has(sessionKey) && !edgeSessions.has(sessionKey)) {
      let release!: () => void;
      selectingVoice.set(sessionKey, new Promise<void>(resolve => { release = resolve; }));
      const finish = () => {
        res.off("finish", finish);
        res.off("close", finish);
        if (voiceChosen !== finish) return;
        voiceChosen = undefined;
        selectingVoice.delete(sessionKey);
        release();
      };
      voiceChosen = finish;
      res.once("finish", finish);
      res.once("close", finish);
    }
  }
  const guruModels = guru
    ? (await getLatestGeminiTtsModels(getCandidateApiKeys(), false)).filter(isModernGeminiTtsModel)
    : [];
  if (res.destroyed) return;
  const cloudName = !guru ? undefined : spokenLanguage === "English" && !interviewer
    ? "en-IN-Wavenet-" + guruVoices.get(character)
    : CLOUD_LOCALES[spokenLanguage] + "-Chirp3-HD-" + geminiVoice;
  const guruEdgeName = guru ? (spokenLanguage === "English" ? EDGE_PERSONA_CONFIG[character]?.enVoice
    : EDGE_VOICES[spokenLanguage]?.[voiceGender]) : undefined;
  const guruEdgeLabel = `${guruEdgeName}(${character})`;
  let pinned = guru && sessionKey ? guruSpeakers.get(sessionKey) : undefined;
  const expected: unknown = guru && req.body.pinnedVoice;
  if (typeof expected === "string" && expected) {
    // Only accept the exact current persona, locale and supported models.
    // A client may confirm a pin but cannot override an established speaker.
    if (!pinned && sessionKey) {
      const model = guruModels.find(m => expected === `${m}:${geminiVoice}(${character})`);
      if (model) {
        const mode = isModernGeminiTtsModel(model) ? "interactions" : "generateContent_plain";
        pinned = { provider: "gemini", voiceLabel: expected, route: { model, mode, touched: now }, touched: now };
      } else if (expected === guruEdgeLabel) {
        pinned = { provider: "edge", voiceLabel: expected, touched: now };
      } else if (expected === `${cloudName}(${character})`) {
        pinned = { provider: "google-cloud", voiceLabel: expected, touched: now };
      }
    }
    if (pinned?.voiceLabel !== expected) {
      res.status(409).json({ error: "Voice does not match the selected teacher or language." });
      return;
    }
  }
  if (pinned) pinned.touched = now;
  const lockedSession = guru ? pinned?.route : sessionKey ? tutorSessions.get(sessionKey) : undefined;
  const lockedEdge = sessionKey && !guru ? edgeSessions.get(sessionKey) : undefined;
  const remember = (clip: Pick<AudioClip, "route" | "provider" | "voiceLabel">) => {
    if (!sessionKey || res.destroyed) return;
    if (guru) {
      if (guruSpeakers.size >= 5000 && !guruSpeakers.has(sessionKey)) guruSpeakers.delete(guruSpeakers.keys().next().value!);
      // Do not retain the audio itself or the learner's text in session state.
      const identity = pinned ?? clip;
      guruSpeakers.set(sessionKey, { provider: identity.provider, voiceLabel: identity.voiceLabel, route: identity.route, touched: Date.now() });
      voiceChosen?.();
      return;
    }
    if (clip.route) {
      if (tutorSessions.size >= 5000 && !tutorSessions.has(sessionKey)) tutorSessions.delete(tutorSessions.keys().next().value!);
      tutorSessions.set(sessionKey, { ...clip.route, touched: Date.now() });
    } else if (clip.provider === "edge") {
      if (edgeSessions.size >= 5000 && !edgeSessions.has(sessionKey)) edgeSessions.delete(edgeSessions.keys().next().value!);
      edgeSessions.set(sessionKey, { voice: clip.voiceLabel.split("(")[0]!, touched: Date.now() });
    }
  };
  const preferEdge = !guru && (Boolean(lockedEdge) || (!lockedSession && req.query.provider === "edge"));
  const fastTts = guru || req.query.fast === "1" || req.query.stream === "1";
  const wantStream = req.query.stream === "1" && !preferEdge;
  const resolvedEdge = guru && guruEdgeName ? { voice: guruEdgeName, voiceLabel: guruEdgeLabel }
    : lockedEdge ? { voice: lockedEdge.voice, voiceLabel: `${lockedEdge.voice}(${character})` }
    : resolveEdgeVoice(cleaned, language, voiceGender, character);
  const edgeKey = `edge:${resolvedEdge.voiceLabel}:${cleaned}`;
  const activeRoute = getPreferredGlobalRoute();
  const modelScope = lockedSession?.model ?? activeRoute?.model ?? "default";
  const modeScope = lockedSession?.mode ?? activeRoute?.mode ?? "default";
  const cacheKey = preferEdge
    ? edgeKey
    : `gemini:${modelScope}:${modeScope}:${character || voiceGender}:${geminiVoice}:${effectiveScriptLang === "Hindi" && language === "Marathi" ? "Marathi" : effectiveScriptLang}:${style}:${cleaned}`;
  const cached = guru ? undefined : AUDIO_CACHE.get(cacheKey);
  if (cached) {
    remember(cached);
    sendAudio(res, cached.audio, cached.contentType, cached.provider, cached.voiceLabel, {
      "X-TTS-Cache": "HIT",
      "X-TTS-Timing": `${Date.now() - reqStartedAt}ms`,
    });
    return;
  }

  const failures: string[] = [];

  const saveCache = (audio: Buffer, contentType: string, provider: string, voiceLabel: string, keyOverride?: string, route?: TutorSessionLock) => {
    const key = keyOverride ?? cacheKey;
    if (AUDIO_CACHE.size > 800) {
      const oldestKey = AUDIO_CACHE.keys().next().value;
      if (oldestKey) AUDIO_CACHE.delete(oldestKey);
    }
    AUDIO_CACHE.set(key, { audio, contentType, provider, voiceLabel, route });
  };

  const loadEdge = async (onPcm?: (chunk: Buffer) => void): Promise<AudioClip> => {
    const cachedEdge = AUDIO_CACHE.get(edgeKey);
    if (cachedEdge) return cachedEdge;
    let pending = IN_FLIGHT_TTS.get(edgeKey);
    if (!pending) {
      pending = generateEdge(cleaned, resolvedEdge, fastTts, guru, onPcm)
        .then((generated) => {
          const item = { audio: generated.audio, contentType: "audio/mpeg", provider: "edge", voiceLabel: generated.voice };
          saveCache(item.audio, item.contentType, item.provider, item.voiceLabel, edgeKey);
          return item;
        })
        .finally(() => {
          IN_FLIGHT_TTS.delete(edgeKey);
        });
      IN_FLIGHT_TTS.set(edgeKey, pending);
    }
    return pending;
  };
  const tryEdge = async () => {
    const result = await loadEdge();
    remember(result);
    sendAudio(res, result.audio, result.contentType, result.provider, result.voiceLabel, {
      "X-TTS-Cache": "MISS",
      "X-TTS-Timing": `${Date.now() - reqStartedAt}ms`,
    });
  };

  // A different provider can win the first utterance only. A pinned Gemini
  // speaker can recover from a quota block while retaining its prebuilt voice.
  const tryGuru = async (): Promise<boolean> => {
    const keys = getCandidateApiKeys();
    const models = pinned?.provider === "edge" ? [] : lockedSession ? [lockedSession.model] : guruModels;
    const order = keys.map((_, i) => i).sort((a, b) => Number(b === lockedSession?.keyIndex) - Number(a === lockedSession?.keyIndex));
    const startedAt = Date.now();
    const deadline = startedAt + (lockedSession ? (visual ? 3500 : 2650) : wantStream ? 2600 : 3100);
    let releaseCaption: (() => void) | undefined;
    let retryIn = 0;
    const failuresByRoute = new Set<string>();
    let committed = false;
    let standby: Promise<AudioClip | undefined> | undefined;
    let attempts = 0;
    let reason = keys.length ? "unavailable" : "unconfigured";
    const backupWins = new AbortController();
    let readyTimer: ReturnType<typeof setTimeout> | undefined;
    let finished = false;
    let outputEdge = false;
    let pcmBytes = 0;
    let edgeReady!: () => void;
    const edgeStarted = new Promise<void>(resolve => { edgeReady = resolve; });
    const packets: Buffer[] = [];
    const offerBackup = () => {
      if (!wantStream || committed || finished || res.destroyed || readyTimer) return;
      readyTimer = setTimeout(() => {
        if (!finished && !committed && !res.destroyed) backupWins.abort();
      }, Math.max(0, startedAt + (visual ? 2100 : 1800) - Date.now()));
    };
    const acceptEdgePcm = (data: Buffer) => {
      if (finished || committed || res.destroyed || res.writableEnded) return;
      if (outputEdge) { res.write(data); return; }
      // Remove encoder padding, retaining 20 ms of audio before speech.
      if (!pcmBytes) {
        let at = 0;
        while (at + 1 < data.length && Math.abs(data.readInt16LE(at)) < 64) at += 2;
        if (at + 1 >= data.length) return;
        data = data.subarray(Math.max(0, at - 960));
      }
      packets.push(data);
      pcmBytes += data.length;
      if (pcmBytes >= 4800) { edgeReady(); offerBackup(); }
    };
    const prepareBackup = () => {
      if (lockedSession || res.destroyed || committed || standby || finished) return;
      standby = loadEdge(wantStream ? acceptEdgePcm : undefined).catch(() => undefined);
      void standby.then(clip => { if (clip) offerBackup(); });
    };
    const warmup = pinned || !wantStream ? undefined : setTimeout(prepareBackup, 1050);
    const close = new AbortController();
    const cancel = () => close.abort();
    res.once("close", cancel);
    try {
      type GuruStage = { model: string; mode: TtsTransportMode; allowVertex: boolean };
      const stages: GuruStage[] = lockedSession
        ? [{ model: lockedSession.model, mode: lockedSession.mode, allowVertex: true }]
        : [
            ...models.map((model): GuruStage => ({ model, mode: "interactions", allowVertex: true })),
            ...models.map((model): GuruStage => ({ model, mode: "generateContent_styled", allowVertex: false })),
          ];
      if (lockedSession && CURRENT_MODELS.includes(lockedSession.model)) {
        stages.push({
          model: lockedSession.model === FLASH ? LITE : FLASH,
          mode: lockedSession.mode, allowVertex: true,
        });
      }
      // Reserve attempts across stages so an exhausted interactions quota or
      // invalid credential never starves modern Gemini streamGenerateContent.
      const attemptLimit = Math.max(8, stages.length * 2);
      search: for (const [stageIndex, stage] of stages.entries()) {
        const { model, mode, allowVertex } = stage;
        const interactions = mode === "interactions";
        const cacheId = `guru:${model}:${mode}:${character}:${geminiVoice}:${spokenLanguage}:${cleaned}`;
        // Existing clients use X-TTS-Voice as their session pin. Always
        // expose the actual model in X-TTS-Model, including for cache hits.
        const label = `${model}:${geminiVoice}(${character})`;
        const sessionLabel = pinned?.voiceLabel ?? label;
        const modelHeaders: Record<string, string> = { "X-TTS-Model": label };
        if (lockedSession && model !== lockedSession.model) modelHeaders["X-TTS-Fallback"] = "gemini-quota";
        const project = allowVertex && isModernGeminiTtsModel(model) && vertexBillingDisabledUntil <= Date.now()
          ? cloudProject() : "";
        const candidates = project ? [...order.slice(0, 1), -1, ...order.slice(1)] : [...order];
        const routeKey = (index: number) => index === -1 ? "vertex" : keys[index]!;
        const readyAt = (index: number) => {
          const key = routeKey(index);
          if (key === "vertex") {
            return Math.max(vertexBillingDisabledUntil,
              endpointCooldownUntil.get(endpointCooldownKey(model, "guru_" + mode, key)) ?? 0);
          }
          return Math.max(guruAuthRetryAt.get(key) ?? 0,
            invalidApiKeyUntil.get(key) ?? 0,
            endpointCooldownUntil.get(endpointCooldownKey(model, "guru_" + mode, key)) ?? 0);
        };
        // A cached greeting must not bind a new learner to a model that cannot
        // currently answer. Existing sessions can always replay their recordings.
        if (!lockedSession && !candidates.some(i => readyAt(i) <= Date.now())) continue;
        if (lockedSession) {
          const pending = recordingCaption.get(cacheId);
          if (pending) await pending;
          if (res.destroyed) return true;
        }
        const hit = AUDIO_CACHE.get(cacheId);
        if (hit && !res.destroyed) {
          remember(hit);
          sendAudio(res, hit.audio, hit.contentType, hit.provider, sessionLabel, { ...modelHeaders, "X-TTS-Cache": "HIT" });
          return true;
        }
        if (lockedSession && !recordingCaption.has(cacheId)) {
          let finish!: () => void;
          recordingCaption.set(cacheId, new Promise<void>(resolve => { finish = resolve; }));
          releaseCaption = () => {
            recordingCaption.delete(cacheId);
            finish();
          };
        }
        const modelDeadline = !lockedSession && stageIndex === 0 && models.length > 1
          ? startedAt + 1450 : deadline;
        // Try independent routes first. A final attempt can recover a brief
        // outage or a short quota window without ever changing the voice.
        let retry: { index: number; at: number } | undefined;
        const considerRetry = (index: number, at: number) => {
          if (lockedSession && at + 350 < deadline && (!retry || at < retry.at)) retry = { index, at };
        };
        for (let pos = 0; pos <= candidates.length; pos++) {
          const lastTry = pos === candidates.length;
          if (lastTry && !retry) break;
          const keyIndex = lastTry ? retry!.index : candidates[pos]!;
          const vertex = keyIndex === -1;
          const apiKey = routeKey(keyIndex);
          const next = Math.max(readyAt(keyIndex), lastTry ? retry!.at : 0);
          if (next > Date.now()) {
            if (!lastTry || next + 350 >= deadline) {
              failuresByRoute.add(vertex ? "vertex-wait" : "api-wait");
              considerRetry(keyIndex, next);
              continue;
            }
            await delay(next - Date.now(), undefined, { signal: close.signal }).catch(() => {});
            if (close.signal.aborted || readyAt(keyIndex) > Date.now()) break;
          }
          if (res.destroyed) return true;
          const remaining = deadline - Date.now();
          if (backupWins.signal.aborted || remaining < 120 || attempts >= attemptLimit) break search;
          // Reserve time for a second route if the first one never responds.
          const firstAudioBudget = Math.min(remaining, modelDeadline - Date.now(),
            lockedSession && !attempts ? (visual ? 1850 : 1450) : !lockedSession ? 1450 : remaining);
          if (firstAudioBudget < 100 || attempts >= attemptLimit - (stages.length - stageIndex - 1)) break;
          attempts++;
          const first = new AbortController();
          const timer = setTimeout(() => first.abort(), firstAudioBudget);
          const route = { model, mode, keyIndex: vertex ? undefined : keyIndex, touched: Date.now() };
          let received = false;
          let firstAudioMs = 0;
          try {
            const signal = AbortSignal.any([first.signal, close.signal, backupWins.signal, AbortSignal.timeout(12_000)]);
            // The shared token refresh may finish in the background for a
            // later request. Never let it stall this learner's playback.
            const access = vertex ? {project, token: await Promise.race([
              getCloudTtsToken("vertex"),
              new Promise<never>((_, reject) => {
                if (signal.aborted) reject(signal.reason);
                else signal.addEventListener("abort", () => reject(signal.reason), {once:true});
              }),
            ])} : undefined;
            const wav = await streamGeminiAudioEndpoint(model, cleaned, geminiVoice,
              (interviewer ? "Professional, conversational Indian English interviewer, clear and natural."
                : "Warm conversational Indian English, clear and natural, like a private tutor.") +
                (spokenLanguage === "English" ? "" : " Speak naturally in " + spokenLanguage +
                  " and Indian English, keeping the same voice and reading both languages as written."),
              apiKey, mode === "generateContent_styled", () => {
                clearTimeout(timer);
                received = true;
                firstAudioMs = Date.now() - reqStartedAt;
                if (!wantStream || res.destroyed) return;
                clearTimeout(warmup);
                committed = true;
                remember({ provider: "gemini", voiceLabel: label, route });
                res.setHeader("Content-Type", "audio/pcm;rate=24000;channels=1;bits=16");
                res.setHeader("Cache-Control", "no-store");
                res.setHeader("X-TTS-Provider", "gemini");
                res.setHeader("X-TTS-Voice", sessionLabel);
                for (const [name, value] of Object.entries(modelHeaders)) res.setHeader(name, value);
                res.setHeader("X-TTS-Mode", vertex?"stream_vertex":"stream_" + mode);
                res.setHeader("X-TTS-Build", TTS_BUILD);
                res.setHeader("X-TTS-TTFB", (Date.now() - reqStartedAt) + "ms");
                res.setHeader("X-Accel-Buffering", "no");
              }, data => {
                if (committed && !res.writableEnded && !res.destroyed) res.write(data);
              }, signal, interactions && !vertex, access);
            if (res.destroyed) return true;
            setPreferredGlobalRoute(model, mode);
            console.info("[tts] " + JSON.stringify({
              model, voice: geminiVoice, mode: vertex ? "vertex" : mode,
              feature: interviewer ? "interview" : visual ? "visual" : "teacher",
              firstAudioMs, bytes: wav.length, attempts,
            }));
            saveCache(wav, "audio/wav", "gemini", label, cacheId, route);
            if (committed) res.end();
            else {
              remember({ provider: "gemini", voiceLabel: label, route });
              sendAudio(res, wav, "audio/wav", "gemini", sessionLabel, { ...modelHeaders, "X-TTS-Mode": vertex ? "vertex" : mode, "X-TTS-Timing": (Date.now() - startedAt) + "ms" });
            }
            return true;
          } catch (err) {
            if (res.destroyed) return true;
            if (committed) {
              if (!res.writableEnded) res.destroy();
              return true;
            }
            markEndpointCooldown(model, "guru_" + mode, apiKey, err);
            const code = err instanceof Error ? err.message.match(/HTTP (\d{3})/)?.[1] : undefined;
            const stepReason = first.signal.aborted || backupWins.signal.aborted ? "timeout" : code ?? (received ? "interrupted" : "unavailable");
            if (stepReason !== "401" || reason === "unavailable") reason = stepReason;
            failuresByRoute.add((vertex ? "vertex-" : "api-") + stepReason);
            if (vertex && code && !res.headersSent) res.setHeader("X-Visual-Gemini-Cloud", code);
            if (code === "401") {
              if (vertex) cloudTokens.delete("vertex");
              else markApiKeyInvalid(apiKey, 5 * 60_000);
            }
            if (!lastTry && (!code || /^5/.test(code) || code === "429" || (vertex && code === "401"))) {
              considerRetry(keyIndex, Math.max(readyAt(keyIndex), Date.now() + 180));
            }
          } finally {
            clearTimeout(timer);
          }
        }
        if (lockedSession) {
          // A transient 5xx or rejected transcript stays on the selected model.
          // Only move to the sibling if every route is actually cooling down.
          const earliest = Math.min(...candidates.map(readyAt));
          if (!Number.isFinite(earliest) || earliest <= Date.now()) break;
          const wait = Math.ceil((earliest - Date.now()) / 1000);
          retryIn = retryIn ? Math.min(retryIn, wait) : wait;
          releaseCaption?.();
          releaseCaption = undefined;
        }
      }
      if (res.destroyed) return true;
      if (lockedSession) {
        if (retryIn) res.setHeader("Retry-After", String(retryIn));
        console.warn("[tts] selected Gemini voice unavailable", {
          model: lockedSession.model, visual, attempts, retryIn, routes: [...failuresByRoute],
        });
        return false;
      }
      if (!pinned) {
        res.setHeader("X-TTS-Fallback", "gemini-" + reason);
        console.warn("[tts] Gemini fallback " + JSON.stringify({ attempts, routes: [...failuresByRoute] }));
      }
      prepareBackup();
      // Once this stream has won, send its buffered beginning and append
      // subsequent packets directly. The completed MP3 is retained for replay.
      if (wantStream && standby) {
        await Promise.race([edgeStarted, standby]);
        if (res.destroyed) return true;
        if (pcmBytes >= 4800) {
          outputEdge = true;
          remember({ provider: "edge", voiceLabel: resolvedEdge.voiceLabel });
          clearTimeout(readyTimer);
          res.setHeader("Content-Type", "audio/pcm;rate=24000;channels=1;bits=16");
          res.setHeader("Cache-Control", "no-store");
          res.setHeader("X-TTS-Provider", "edge");
          res.setHeader("X-TTS-Voice", resolvedEdge.voiceLabel);
          res.setHeader("X-TTS-Model", resolvedEdge.voiceLabel);
          res.setHeader("X-TTS-Mode", "stream_edge");
          res.setHeader("X-TTS-Build", TTS_BUILD);
          res.setHeader("X-TTS-TTFB", (Date.now() - reqStartedAt) + "ms");
          res.setHeader("X-Accel-Buffering", "no");
          for (const packet of packets) res.write(packet);
          packets.length = 0;
          const complete = await standby;
          if (!res.destroyed && !res.writableEnded) {
            if (complete) res.end();
            else res.destroy();
          }
          return true;
        }
      }
      const backup = await standby;
      if (res.destroyed) return true;
      if (!backup) return false;
      remember(backup);
      sendAudio(res, backup.audio, backup.contentType, backup.provider, backup.voiceLabel,
        { "X-TTS-Timing": (Date.now() - reqStartedAt) + "ms" });
      return true;
    } finally {
      finished = true;
      releaseCaption?.();
      clearTimeout(readyTimer);
      clearTimeout(warmup);
      res.off("close", cancel);
    }
  };

  const tryGeminiStream = async (): Promise<boolean> => {
    if (!wantStream) return false;
    // Only skip streamGenerateContent when session mode is pinned exclusively to /interactions
    if (lockedSession?.mode === "interactions") return false;
    const keys = getCandidateApiKeys();
    const availableModels = lockedSession ? [] : await getLatestGeminiTtsModels(keys, !fastTts);
    const activeStreamRoute = getPreferredGlobalRoute();
    const orderedModels = [...new Set([
      ...(lockedSession?.model ? [lockedSession.model] : []),
      ...(!lockedSession?.model && activeStreamRoute && activeStreamRoute.mode !== "interactions" ? [activeStreamRoute.model] : []),
      ...availableModels,
    ])];
    if (orderedModels.length === 0) return false;

    const keyOrder = lockedSession?.keyIndex != null && keys[lockedSession.keyIndex]
      ? [lockedSession.keyIndex, ...keys.map((_, idx) => idx).filter((idx) => idx !== lockedSession.keyIndex)]
      : keys.map((_, idx) => idx);
    const streamTimeoutMs = keys.length > 1 ? 8_000 : 12_000;
    const modelsToTry = lockedSession ? orderedModels : fastTts ? orderedModels.slice(0, 2) : orderedModels;
    const keysToTry = keyOrder.filter((idx) => !isApiKeyInvalid(keys[idx]!));

    for (const streamModel of modelsToTry) {
      const modern = isModernGeminiTtsModel(streamModel);
      const streamModes: TtsTransportMode[] = lockedSession?.mode === "generateContent_plain" || !modern
        ? ["generateContent_plain"]
        : ["generateContent_styled", "generateContent_plain"];
      for (const streamMode of streamModes) {
        for (const keyIndex of keysToTry) {
          const apiKey = keys[keyIndex]!;
          if (isApiKeyInvalid(apiKey) || isEndpointCoolingDown(streamModel, `stream_${streamMode}`, apiKey)) continue;
          if (res.destroyed) return true;
          const budgetMs = fastTts ? 2_400 : 3_200;
          const remaining = budgetMs - (Date.now() - reqStartedAt);
          if (remaining < 300) return false;
          let headersSent = false;
          // A stalled upstream may spend its entire timeout before producing its first sample.
          // Advance to the next route quickly, but allow the rest of a speaking clip to finish.
          const abort = new AbortController();
          const cancel = () => abort.abort();
          const firstSample = setTimeout(cancel, Math.min(fastTts ? 1_450 : 2_200, remaining));
          res.once("close", cancel);
          const voiceLabel = `${streamModel}:${geminiVoice}(${character || voiceGender})`;
          try {
            const wavAudio = await streamGeminiAudioEndpoint(
              streamModel,
              cleaned,
              geminiVoice,
              style,
              apiKey,
              streamMode === "generateContent_styled",
              () => {
                clearTimeout(firstSample);
                headersSent = true;
                remember({ provider: "gemini", voiceLabel, route: { model: streamModel, mode: streamMode, keyIndex, touched: Date.now() } });
                res.setHeader("Content-Type", "audio/pcm;rate=24000;channels=1;bits=16");
                res.setHeader("Cache-Control", "no-store");
                res.setHeader("X-TTS-Provider", "gemini");
                res.setHeader("X-TTS-Model", voiceLabel);
                res.setHeader("X-TTS-Voice", voiceLabel);
                res.setHeader("X-TTS-Mode", `stream_${streamMode}`);
                res.setHeader("X-TTS-Build", TTS_BUILD);
                res.setHeader("X-TTS-TTFB", `${Date.now() - reqStartedAt}ms`);
              },
              (pcmChunk) => {
                if (!res.writableEnded) res.write(pcmChunk);
              },
              AbortSignal.any([abort.signal, AbortSignal.timeout(streamTimeoutMs)]),
            );
            setPreferredGlobalRoute(streamModel, streamMode);
            const resolvedKey = `gemini:${streamModel}:${streamMode}:${character || voiceGender}:${geminiVoice}:${effectiveScriptLang === "Hindi" && language === "Marathi" ? "Marathi" : effectiveScriptLang}:${style}:${cleaned}`;
            saveCache(wavAudio, "audio/wav", "gemini", voiceLabel, resolvedKey, { model: streamModel, mode: streamMode, keyIndex, touched: Date.now() });
            if (!res.writableEnded) res.end();
            return true;
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            markEndpointCooldown(streamModel, `stream_${streamMode}`, apiKey, err);
            if (res.destroyed) return true;
            if (headersSent) {
              // A clean EOF would silently accept a truncated reply on the client.
              if (!res.writableEnded) res.destroy();
              return true;
            }
            if (!(err instanceof SpeechHttpError && err.status === 400)) {
              if (err instanceof SpeechHttpError && err.invalidApiKey) continue;
              if (!fastTts && /\b429\b/.test(msg)) break; // Try next key on rate limit, keep trying if non-429
            }
          } finally {
            clearTimeout(firstSample);
            res.off("close", cancel);
          }
        }
      }
    }
    return false;
  };

  const tryGemini = async () => {
    const pendingKey = preferEdge ? `gemini-fallback:${cacheKey}` : cacheKey;
    let pending = IN_FLIGHT_TTS.get(pendingKey);
    if (!pending) {
      pending = generateGemini(cleaned, geminiVoice, style, lockedSession)
        .then((generated) => {
          const route = { model: generated.model, mode: generated.mode, keyIndex: generated.keyIndex, touched: Date.now() };
          const voiceLabel = `${generated.model}:${geminiVoice}(${character || voiceGender})`;
          const resolvedCacheKey = `gemini:${generated.model}:${generated.mode}:${character || voiceGender}:${geminiVoice}:${effectiveScriptLang === "Hindi" && language === "Marathi" ? "Marathi" : effectiveScriptLang}:${style}:${cleaned}`;
          const item = { audio: generated.audio, contentType: "audio/wav", provider: "gemini", voiceLabel, route };
          saveCache(item.audio, item.contentType, item.provider, item.voiceLabel, resolvedCacheKey, route);
          if (!lockedSession && !preferEdge && !activeRoute) saveCache(item.audio, item.contentType, item.provider, item.voiceLabel, cacheKey, route);
          return item;
        })
        .finally(() => {
          IN_FLIGHT_TTS.delete(pendingKey);
        });
      IN_FLIGHT_TTS.set(pendingKey, pending);
    }
    const result = await pending;
    remember(result);
    sendAudio(res, result.audio, result.contentType, result.provider, result.voiceLabel, {
      "X-TTS-Cache": "MISS",
      "X-TTS-Timing": `${Date.now() - reqStartedAt}ms`,
    });
  };

  const tryCloud = async () => {
    const cloudKey = `cloud:${character}:${cloudName ?? voiceGender}:${language}:${cleaned}`;
    const cachedCloud = AUDIO_CACHE.get(cloudKey);
    if (cachedCloud) {
      if (guru) remember(cachedCloud);
      sendAudio(res, cachedCloud.audio, cachedCloud.contentType, cachedCloud.provider, cachedCloud.voiceLabel);
      return;
    }
    const result = await generateCloudTts(cleaned, language, voiceGender, character, fastTts, cloudName);
    if (guru) remember({ provider: "google-cloud", voiceLabel: result.voiceLabel });
    else if (sessionKey) { tutorSessions.delete(sessionKey); edgeSessions.delete(sessionKey); }
    saveCache(result.audio, "audio/mpeg", "google-cloud", result.voiceLabel, cloudKey);
    sendAudio(res, result.audio, "audio/mpeg", "google-cloud", result.voiceLabel);
  };
  if (guru) {
    if (pinned?.provider !== "google-cloud" && await tryGuru()) return;
    if (pinned?.provider === "google-cloud" || (!pinned && Date.now() >= guruRetryAt)) {
      try { await tryCloud(); return; } catch { guruRetryAt = Date.now() + 60_000; }
    }
  } else if (preferEdge) {
    try { await tryEdge(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
    try { await tryCloud(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
    if (!fastTts) {
      try { await tryGemini(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
    }
  } else if (fastTts) {
    // Low-latency live conversation path: bound Gemini stream to <900ms, skip
    // multi-key non-streaming Gemini retries (~12s), and fail over immediately to
    // warm Edge Neural TTS + Cloud TTS so audio starts under 3s end-to-end.
    try {
      if (await tryGeminiStream()) return;
    } catch (e) {
      failures.push(e instanceof Error ? e.message : String(e));
    }
    try { await tryEdge(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
    try { await tryCloud(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
  } else {
    try {
      if (await tryGeminiStream()) return;
    } catch (e) {
      failures.push(e instanceof Error ? e.message : String(e));
    }
    // Fallback to Gemini TTS then Edge
    try { await tryGemini(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
    try { await tryCloud(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
    try { await tryEdge(); return; } catch (e) { failures.push(e instanceof Error ? e.message : String(e)); }
  }

  if (sessionKey && !guru) { tutorSessions.delete(sessionKey); edgeSessions.delete(sessionKey); }
  if (pinned) {
    res.status(503).json({ error: "Selected voice temporarily unavailable. Tap Listen to retry." });
    return;
  }
  console.warn("[tts] providers unavailable", { attempts: failures.length, character, language });
  res.status(503).json({ error: "All TTS providers failed", details: ["Speech temporarily unavailable. Replay or retry the voice."] });
});

router.get("/tts/voices", async (_req, res) => {
  const models = (await getLatestGeminiTtsModels(getCandidateApiKeys())).filter(isModernGeminiTtsModel);
  res.json({
    build: TTS_BUILD,
    provider: "gemini-auto-latest",
    models,
    characters: CHARACTER_VOICE,
    edgePersonas: EDGE_PERSONA_CONFIG,
  });
});

export default router;
