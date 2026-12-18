import { Router, type IRouter, type Request, type Response } from "express";
import { SpeechClient } from "@google-cloud/speech";
import { GoogleGenAI } from "@google/genai";
import multer from "multer";
import { getAI, markVertexUnavailable } from "./ai.js";

function outsideHelperScript(text: string, helper: string): boolean {
  const scripts: Record<string, RegExp> = {
    Hindi: /[\u0900-\u097F]/u, Marathi: /[\u0900-\u097F]/u,
    Tamil: /[\u0B80-\u0BFF]/u, Telugu: /[\u0C00-\u0C7F]/u,
    Bengali: /[\u0980-\u09FF]/u, Assamese: /[\u0980-\u09FF]/u,
    Gujarati: /[\u0A80-\u0AFF]/u, Kannada: /[\u0C80-\u0CFF]/u,
    Malayalam: /[\u0D00-\u0D7F]/u, Punjabi: /[\u0A00-\u0A7F]/u,
    Odia: /[\u0B00-\u0B7F]/u, Urdu: /[\u0600-\u06FF]/u,
  };
  const allowed = scripts[helper];
  return [...text].some(c => /\p{L}/u.test(c) && !/\p{Script=Latin}/u.test(c) && !allowed?.test(c));
}

const router: IRouter = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

// The realtime endpoint is upgraded by the HTTP server before Express sees it.
// Keep a lightweight HTTP response as well so the artifact health probe does
// not report a false 500/failed service while WebSocket clients are healthy.
router.get("/stt/live", (_req: Request, res: Response) => {
  res.json({
    status: "ready",
    transport: "websocket",
    deepgramConfigured: Boolean(process.env["DEEPGRAM_API_KEY"]),
  });
});

router.get("/stt/health", (_req: Request, res: Response) => {
  const geminiConfigured = Boolean(
    process.env["GEMINI_API_KEY"]
    ?? process.env["GEMINI API KEY"]
    ?? process.env["GOOGLE_VERTEX_SERVICE_ACCOUNT_JSON"],
  );
  const googleSpeechConfigured = Boolean(
    process.env["GOOGLE_CLOUD_SPEECH_SERVICE_ACCOUNT_JSON"]
    ?? process.env["GOOGLE_CLOUD_TTS_SERVICE_ACCOUNT_JSON"],
  );
  const deepgramConfigured = Boolean(process.env["DEEPGRAM_API_KEY"]);
  res.json({
    status: deepgramConfigured || googleSpeechConfigured || geminiConfigured ? "ready" : "misconfigured",
    providers: {
      deepgram: deepgramConfigured,
      googleCloudSpeech: googleSpeechConfigured,
      geminiFallback: geminiConfigured,
    },
  });
});

const LANGUAGE_CODES: Record<string, string> = {
  English: "en-IN",
  Hindi: "hi-IN",
  Tamil: "ta-IN",
  Telugu: "te-IN",
  Bengali: "bn-IN",
  Marathi: "mr-IN",
  Gujarati: "gu-IN",
  Kannada: "kn-IN",
  Malayalam: "ml-IN",
  Punjabi: "pa-IN",
  Odia: "or-IN",
  Assamese: "as-IN",
  Urdu: "ur-IN",
};

let googleSpeechClient: SpeechClient | null = null;
let googleSpeechDisabledUntil = 0;
const WORKPLACE_PHRASES = [
  "CRM", "customer relationship management", "lead generation", "sales pipeline",
  "follow up", "prospect", "conversion", "target", "objection handling",
  "Excel", "dashboard", "KPI", "SLA", "SQL", "KYC", "underwriting",
  "customer service", "business analyst", "software developer",
];

function isLikelyCorruptedIndicTranscript(text: string, language: string): boolean {
  if (language === "English") return false;
  const words = text.trim().split(/\s+/u).filter(Boolean);
  if (words.length < 4) return false;
  const singleIndicLetters = words.filter((word) =>
    /^[\u0900-\u0D7F\u0600-\u06FF]$/u.test(word.replace(/[,.!?।॥]/gu, "")),
  ).length;
  return singleIndicLetters >= 3 && singleIndicLetters / words.length >= 0.45;
}

function getGoogleSpeechClient(): SpeechClient {
  if (googleSpeechClient) return googleSpeechClient;
  const rawCredentials =
    process.env["GOOGLE_CLOUD_SPEECH_SERVICE_ACCOUNT_JSON"]
    ?? process.env["GOOGLE_CLOUD_TTS_SERVICE_ACCOUNT_JSON"];
  if (!rawCredentials) {
    throw new Error("GOOGLE_CLOUD_TTS_SERVICE_ACCOUNT_JSON is not configured");
  }
  let credentials: { client_email: string; private_key: string };
  try {
    credentials = JSON.parse(rawCredentials) as { client_email: string; private_key: string };
  } catch {
    // Sanitize any raw carriage returns / unescaped newlines
    const sanitized = rawCredentials.replace(/\r/g, "").replace(/\n/g, "\\n");
    credentials = JSON.parse(sanitized) as { client_email: string; private_key: string };
  }
  googleSpeechClient = new SpeechClient({ credentials });
  return googleSpeechClient;
}

async function transcribeWithGoogleCloud(
  buffer: Buffer,
  mimeType: string,
  language: string,
): Promise<string> {
  if (googleSpeechDisabledUntil > Date.now()) {
    throw new Error("Google Cloud Speech disabled (billing/auth cooldown)");
  }
  const encoding = mimeType.includes("ogg") ? "OGG_OPUS" : "WEBM_OPUS";
  let results: Array<{ alternatives?: Array<{ transcript?: string | null }> | null }> = [];
  try {
    const [response] = await getGoogleSpeechClient().recognize({
    audio: { content: buffer.toString("base64") },
    config: {
      encoding,
      // MediaRecorder emits Opus at the browser's standard 48 kHz rate, but
      // the WebM container often omits that metadata. Google otherwise reads
      // it as 0 Hz and rejects the request before transcription begins.
      sampleRateHertz: 48000,
      languageCode: LANGUAGE_CODES[language] ?? "en-IN",
      // Keep Indian English primary, but allow Google's recognizer to resolve
      // common US/UK pronunciations used inside Indian workplace speech.
      ...(language === "English" ? { alternativeLanguageCodes: ["en-US", "en-GB"] } : {}),
      // Candidate turns are bounded by the client VAD. Hindi needs the
      // long-form recognizer: latest_short frequently drops Devanagari vowel
      // signs and turns "कैसे" into "क स". English can stay on the quicker
      // short-form model for conversational latency.
      model: language === "English" ? "latest_short" : "latest_long",
      enableAutomaticPunctuation: true,
      // These phrases are English workplace vocabulary. Applying them to
      // Hindi/Marathi or another native-language turn biases recognition into
      // unrelated fragments and malformed single-letter output.
      ...(language === "English"
        ? { speechContexts: [{ phrases: WORKPLACE_PHRASES, boost: 8 }] }
        : {}),
      // Preserve word boundaries and improve clarity for names, tools, and
      // interview terminology without changing the authoritative server STT
      // path or reintroducing browser SpeechRecognition.
      useEnhanced: true,
    },
    });
    results = response.results ?? [];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const code = (err as { code?: number })?.code;
    if (code === 7 || code === 16 || /billing|PERMISSION_DENIED|UNAUTHENTICATED/i.test(msg)) {
      googleSpeechDisabledUntil = Date.now() + 30 * 60_000;
    }
    throw err;
  }
  const transcript = results
    .map((result) => result.alternatives?.[0]?.transcript ?? "")
    .join(" ")
    .trim();
  if (isLikelyCorruptedIndicTranscript(transcript, language)) {
    throw new Error("Google Cloud returned a low-quality native-language transcript");
  }
  return transcript;
}

async function transcribeWithGemini(
  buffer: Buffer,
  mimeType: string,
  language: string,
  helperLanguage = "English",
): Promise<string> {
  const audioMimeType = mimeType.toLowerCase().includes("mp4")
    ? "audio/mp4"
    : mimeType.toLowerCase().includes("ogg")
      ? "audio/ogg"
      : "audio/webm";
  const englishOnly = language === "English" && helperLanguage === "English";
  const languageInstruction = englishOnly
    ? "The audio is spoken in English (including Indian English). Transcribe strictly in English using Latin letters."
    : language === "English"
      ? `The learner may code-switch only between English and ${helperLanguage}. Transcribe English in Latin script and ${helperLanguage} in its normal written script. Do not infer a third language from unclear audio. If unintelligible, return an empty transcript.`
      : `The selected language is ${language}. Preserve the words as spoken; do not translate them into English.`;
  const prompt = [
    "Transcribe the attached microphone recording exactly as spoken.",
    languageInstruction,
    "Do not translate, summarize, correct grammar, answer questions, or invent missing words.",
    "Return only the transcript. If no intelligible speech is present, return an empty response.",
  ].join(" ");

  const runWithClient = async (ai: GoogleGenAI) => {
    const models = ["gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-flash-latest"];
    let lastErr: unknown;
    for (const model of models) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [{
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: audioMimeType,
                  data: buffer.toString("base64"),
                },
              },
            ],
          }],
          config: {
            maxOutputTokens: 1024,
            temperature: 0,
          },
        });
        return (response.text ?? "")
          .trim()
          .replace(/^```(?:text)?\s*/i, "")
          .replace(/\s*```$/i, "")
          .trim();
      } catch (err) {
        lastErr = err;
        const status = (err as { status?: number })?.status;
        const msg = err instanceof Error ? err.message : String(err);
        if (status === 404 || /NOT_FOUND|no longer available/i.test(msg)) continue;
        throw err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr ?? "Gemini transcription unavailable"));
  };

  try {
    return await runWithClient(getAI());
  } catch (err) {
    markVertexUnavailable(err);
    const apiKey = (
      process.env["GEMINI_API_KEY"]
      ?? process.env["GEMINI API KEY"]
      ?? process.env["GEMINI_API_KEY_BACKUP"]
      ?? process.env["GEMINI_FALLBACK_API_KEY"]
      ?? ""
    ).replace(/^["'\s]+|["'\s]+$/g, "");
    if (!apiKey) throw err;
    return await runWithClient(new GoogleGenAI({ apiKey }));
  }
}

function getDeepgramLanguage(language: string, helperLanguage = "English"): string {
  // Deepgram accepts the Indian English locale directly. When Helper Language
  // is strictly English, stay on en-IN so noisy speech cannot emit stray Indic script.
  if (language === "English") return helperLanguage !== "English" ? "multi" : "en-IN";
  const languages: Record<string, string> = {
    English: "en-IN",
    Hindi: "hi",
    Tamil: "ta",
    Telugu: "te",
    Bengali: "bn",
    Marathi: "mr",
    Gujarati: "gu",
    Kannada: "kn",
    Malayalam: "ml",
    Punjabi: "pa",
    Odia: "or",
    Assamese: "as",
    Urdu: "ur",
  };
  return languages[language] ?? "en-IN";
}

async function transcribeWithDeepgram(
  buffer: Buffer,
  mimeType: string,
  language: string,
  helperLanguage = "English",
): Promise<string> {
  const apiKey = process.env["DEEPGRAM_API_KEY"];
  if (!apiKey) throw new Error("DEEPGRAM_API_KEY is not configured");

  const dgLanguage = getDeepgramLanguage(language, helperLanguage);
  const params = new URLSearchParams({
    model: dgLanguage === "multi" ? "nova-3" : "nova-2",
    language: dgLanguage,
    smart_format: "true",
    punctuate: "true",
    utterances: "true",
    filler_words: "true",
    numerals: "true",
    paragraphs: "false",
  });
  const baseMime = (mimeType.split(";")[0] ?? "").trim().toLowerCase();
  const contentType = baseMime || "audio/webm";
  const response = await fetch(`https://api.deepgram.com/v1/listen?${params}`, {
    method: "POST",
    headers: {
      Authorization: `Token ${apiKey}`,
      "Content-Type": contentType,
    },
    body: buffer,
    signal: AbortSignal.timeout(helperLanguage === "Hindi" ? 1400 : 5000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Deepgram returned ${response.status}${detail ? `: ${detail.slice(0, 240)}` : ""}`);
  }
  const data = await response.json() as {
    results?: {
      channels?: Array<{
        alternatives?: Array<{ transcript?: string }>;
      }>;
    };
  };
  const transcript = data.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";
  if (isLikelyCorruptedIndicTranscript(transcript, language)) {
    throw new Error("Deepgram returned a low-quality native-language transcript");
  }
  return transcript;
}

router.post("/stt", upload.single("audio"), async (req: Request, res: Response) => {
  if (!req.file?.buffer?.length) {
    res.status(400).json({ error: "No microphone audio was received." });
    return;
  }
  const language = String(req.body.language || "English");
  const helperLanguage = String(req.body.helperLanguage || "English");
  const mimeType = req.file.mimetype || "audio/webm";
  const isPreview = req.body.mode === "preview";
  // Nova is particularly reliable for natural conversational English. Google
  // remains first for Indian-language input, where its locale support is
  // stronger. Both providers are attempted before the AI fallback.
  const google = { name: "Google Cloud", run: () => transcribeWithGoogleCloud(req.file!.buffer, mimeType, language) };
  const deepgram = { name: "Deepgram Nova", run: () => transcribeWithDeepgram(req.file!.buffer, mimeType, language, helperLanguage) };
  // Gemini uses the same API key already used by chat and TTS, so it remains
  // a working transcription fallback even when Deepgram or Cloud Speech
  // credentials have not been added to Railway.
  const gemini = { name: "Gemini Flash audio transcription", run: () => transcribeWithGemini(req.file!.buffer, mimeType, language, helperLanguage) };
  const providers = language === "English"
    ? helperLanguage === "Hindi" ? [deepgram, gemini, google]
      : helperLanguage !== "English" ? [gemini, deepgram, google] : [deepgram, google, gemini]
    : [google, deepgram, gemini];

  for (const provider of providers) {
    try {
      const text = await provider.run();
      if (!text.trim() || outsideHelperScript(text, language === "English" ? helperLanguage : language)) throw new Error(`${provider.name} returned an empty or off-language transcript`);
      res.json({ text });
      return;
    } catch (error) {
      console.warn(`[stt] ${provider.name} unavailable; trying next provider:`, error);
    }
  }

  // Partial preview blobs can be too short or lack a complete container
  // header. They are display-only and must never turn a working microphone
  // session into a failed final transcription.
  if (isPreview) {
    res.json({ text: "" });
    return;
  }

  // Do not ask a general-purpose chat model to guess at failed microphone
  // audio. It can turn silence or a malformed WebM fragment into plausible
  // text, which then enters the conversation as a fake student turn.
  console.warn("[stt] all transcription providers returned no reliable transcript", {
    bytes: req.file.buffer.length,
    mimeType,
    language,
  });
  res.status(502).json({ error: "Speech transcription is temporarily unavailable. Please try speaking again." });
});

export default router;