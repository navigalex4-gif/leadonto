import { completeCaption, PendingSpeech } from "./pending-speech";
import { useCallback, useEffect, useRef, useState } from "react";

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

export type SpeechRecognitionStatus = "idle" | "warming" | "listening" | "processing" | "error";

type AnyWindow = Window & { webkitAudioContext?: typeof AudioContext };
// End a candidate turn promptly after they stop, while still allowing a
// natural short pause inside an answer.
// Keep natural pauses inside a candidate's answer. Cutting at 650ms was
// especially damaging on Indian English, where speakers often pause between
// clauses; the resulting fragments were harder for STT to understand.
// Keep the final clause of a naturally paced answer in the same utterance.
// This matters for Indian-English speakers who often pause briefly between
// clauses; the server model is more accurate when it receives the full thought.
// Finish a turn quickly enough for the interviewer to answer within roughly
// three seconds, while retaining a useful pause between clauses.
const SILENCE_MS = 1_350;
const MIN_UTTERANCE_MS = 360;
const MAX_UTTERANCE_MS = 45_000;
const VAD_INTERVAL_MS = 50;
// Android microphones often deliver quiet but perfectly usable speech after
// browser echo cancellation. The previous floor could leave the live session
// visibly listening while never marking a phrase as started.
const MIN_VAD_THRESHOLD = 0.008;
const MAX_VAD_THRESHOLD = 0.05;
// Immediately transition UI back to listening when stream & AudioContext are warm.
const WARMUP_MS = 20;
const PRE_ROLL_CHUNKS = 15;
const RECORDER_TIMESLICE_MS = 120;
// Provisional preview runs only if the live streaming WebSocket has not
// already emitted interim captions during this utterance, so users always see
// live spoken words typed into the answer box without delaying final STT.
const ENABLE_SERVER_PREVIEW = true;

type SpeechRecognitionOptions = {
  silenceMs?: number;
  realtime?: boolean;
  prepareDuringPause?: boolean;
  helperLanguage?: string;
  onUnclearSpeech?: () => void;
  onVoicedFrame?: (data: Float32Array, sampleRate: number, now: number) => void;
};

function getMimeType(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/aac"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

async function acquireMicStream(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
  } catch (err) {
    const name = err instanceof DOMException ? err.name : "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
      throw err;
    }
    // Fallback for mobile drivers/WebViews that reject custom echo/channel constraints
    return navigator.mediaDevices.getUserMedia({ audio: true });
  }
}

function createSafeMediaRecorder(stream: MediaStream): MediaRecorder {
  const mimeType = getMimeType();
  const configs: MediaRecorderOptions[] = mimeType
    ? [{ mimeType, audioBitsPerSecond: 96_000 }, { mimeType }, {}]
    : [{ audioBitsPerSecond: 96_000 }, {}];
  for (const cfg of configs) {
    try {
      return Object.keys(cfg).length ? new MediaRecorder(stream, cfg) : new MediaRecorder(stream);
    } catch {
      // Try looser MediaRecorder configuration for iOS Safari / Android Chrome variants
    }
  }
  return new MediaRecorder(stream);
}

function formatMicError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  const raw = err instanceof Error ? err.message : String(err ?? "");
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || /permission|denied|not allowed/i.test(raw)) {
    return "माइक की अनुमति बंद है — कृपया ब्राउज़र में ताला (🔒) दबाकर माइक Allow करें, या नीचे टाइप करें। (Mic permission blocked — allow Microphone in browser settings or type below.)";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || /not found|no device/i.test(raw)) {
    return "कोई माइक्रोफ़ोन नहीं मिला — कृपया माइक/इयरफ़ोन जांचें या नीचे टाइप करें। (No microphone detected — check your mic or type below.)";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "माइक किसी दूसरे ऐप में व्यस्त है — कृपया बाकी कॉल/ऐप बंद करके फिर टैप करें। (Mic is busy in another app — close other audio apps and tap again.)";
  }
  return raw || "माइक शुरू नहीं हो पाया — कृपया फिर से टैप करें या नीचे टाइप करें। (Could not start microphone — tap again or type below.)";
}

/**
 * MediaRecorder + local VAD STT.
 *
 * This deliberately does not use SpeechRecognition. Android Chrome's native
 * Web Speech service plays its own start/stop earcon, outside the page audio
 * graph. MediaRecorder is silent at the browser level; only the resulting
 * utterance is sent to the server for transcription.
 */
export function useSpeechRecognition(language = "English", options?: SpeechRecognitionOptions) {
  const voicedFrameRef = useRef(options?.onVoicedFrame);
  voicedFrameRef.current = options?.onVoicedFrame;
  const silenceMs = options?.silenceMs ?? SILENCE_MS;
  const realtime = options?.realtime ?? false;
  const prepareDuringPause = realtime && options?.prepareDuringPause === true;
  const [pendingSpeech] = useState(() => new PendingSpeech());
  const contiguousRef = useRef(true);
  const requestedAtRef = useRef(0);
  const helperLanguage = options?.helperLanguage ?? "English";
  const effectiveSilenceMs = realtime ? Math.min(2200, Math.max(600, silenceMs)) : silenceMs;
  const [status, setStatus] = useState<SpeechRecognitionStatus>("idle");
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  const shouldContinueRef = useRef(false);
  const onPhraseRef = useRef<((text: string) => void) | null>(null);
  const onUnclearSpeechRef = useRef(options?.onUnclearSpeech);
  useEffect(() => { onUnclearSpeechRef.current = options?.onUnclearSpeech; }, [options?.onUnclearSpeech]);
  const blockedUntilRef = useRef(0);
  const wakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warmupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  // requestAnimationFrame is throttled or paused in minimized/background tabs.
  // A timer keeps VAD and the no-speech handoff alive while the window is hidden.
  const monitorTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const utteranceRecorderRef = useRef<MediaRecorder | null>(null);
  const utteranceRecorderChunksRef = useRef<Blob[]>([]);
  const rollingChunksRef = useRef<Blob[]>([]);
  // The first WebM chunk contains the container initialization segment.
  // Preserve it separately because the rolling pre-roll is intentionally
  // capped and can otherwise discard the header before speech starts.
  const recordingHeaderRef = useRef<Blob | null>(null);
  const utteranceChunksRef = useRef<Blob[]>([]);
  const utteranceActiveRef = useRef(false);
  const utteranceStartedRef = useRef(0);
  const lastVoiceRef = useRef(0);
  const noiseFloorRef = useRef(0.004);
  const audioLevelRef = useRef(0);
  const speechStartRef = useRef(0);
  const firstAudioRef = useRef(0);
  const generationRef = useRef(0);
  const captureStartingRef = useRef(false);
  const transcribingRef = useRef(false);
  const externalSuppressUntilRef = useRef(0);
  const retryCaptureRef = useRef<(() => void) | null>(null);
  const serverSttFailureCountRef = useRef(0);
  const previewAbortRef = useRef<AbortController | null>(null);
  const previewInFlightRef = useRef(false);
  const lastPreviewAtRef = useRef(0);
  const utteranceIdRef = useRef(0);
  const liveSocketRef = useRef<WebSocket | null>(null);
  const liveFinalizingRef = useRef(false);
  const liveInterimTextRef = useRef("");
  const interimAtRef = useRef(0);
  const latestComplete = useCallback(() => prepareDuringPause
    ? completeCaption(liveInterimTextRef.current, interimAtRef.current, lastVoiceRef.current)
    : liveInterimTextRef.current.trim(), [prepareDuringPause]);
  const livePendingAudioRef = useRef<Blob[]>([]);
  const liveSpeechStartedAtRef = useRef(0);
  const liveInterimReportedRef = useRef(false);
  const liveLastEventAtRef = useRef(0);

  const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
  const isSupported =
    typeof window !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined" &&
    Boolean(window.AudioContext || (window as AnyWindow).webkitAudioContext);

  const clearTimers = useCallback(() => {
    if (wakeTimerRef.current !== null) clearTimeout(wakeTimerRef.current);
    if (warmupTimerRef.current !== null) clearTimeout(warmupTimerRef.current);
    wakeTimerRef.current = null;
    warmupTimerRef.current = null;
  }, []);

  const cancelRecorder = useCallback(() => {
    pendingSpeech.cancel();
    contiguousRef.current = true;
    requestedAtRef.current = 0;
    liveSocketRef.current?.close();
    liveSocketRef.current = null;
    liveFinalizingRef.current = false;
    liveInterimTextRef.current = "";
    livePendingAudioRef.current = [];
    const recorder = recorderRef.current;
    recorderRef.current = null;
    const utteranceRecorder = utteranceRecorderRef.current;
    utteranceRecorderRef.current = null;
    chunksRef.current = [];
    utteranceRecorderChunksRef.current = [];
    rollingChunksRef.current = [];
    recordingHeaderRef.current = null;
    utteranceChunksRef.current = [];
    utteranceActiveRef.current = false;
    if (recorder && recorder.state !== "inactive") {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      try { recorder.stop(); } catch { /* already stopped */ }
    }
    if (utteranceRecorder && utteranceRecorder.state !== "inactive") {
      utteranceRecorder.ondataavailable = null;
      utteranceRecorder.onstop = null;
      try { utteranceRecorder.stop(); } catch { /* already stopped */ }
    }
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;
    previewInFlightRef.current = false;
  }, [pendingSpeech]);

  const stopMonitoring = useCallback(() => {
    if (monitorTimerRef.current !== null) clearInterval(monitorTimerRef.current);
    monitorTimerRef.current = null;
    audioLevelRef.current = 0;
    setAudioLevel(0);
    cancelRecorder();
  }, [cancelRecorder]);

  const discardUtteranceRecorder = useCallback(() => {
    const recorder = utteranceRecorderRef.current;
    utteranceRecorderRef.current = null;
    utteranceRecorderChunksRef.current = [];
    if (recorder && recorder.state !== "inactive") {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      try { recorder.stop(); } catch { /* already stopped */ }
    }
  }, []);

  const openRealtimeSocket = useCallback((generation: number, mimeType: string) => {
    if (!realtime || typeof WebSocket === "undefined" || liveSocketRef.current || !shouldContinueRef.current) return;
    const baseUrl = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(`${protocol}//${window.location.host}${baseUrl}/api/stt/live`);
    liveSocketRef.current = socket;
    socket.binaryType = "arraybuffer";
    socket.onopen = () => {
      if (generation !== generationRef.current || !shouldContinueRef.current) {
        socket.close();
        return;
      }
      socket.send(JSON.stringify({ type: "start", language, helperLanguage, mimeType, pauseMs: effectiveSilenceMs }));
      for (const chunk of livePendingAudioRef.current) socket.send(chunk);
      livePendingAudioRef.current = [];
      console.info("[voice-latency] realtime-stt-ready");
      liveLastEventAtRef.current = performance.now();
    };
    socket.onmessage = (event) => {
      if (generation !== generationRef.current || !shouldContinueRef.current || liveSocketRef.current !== socket || liveFinalizingRef.current) return;
      let message: { type?: string; text?: string };
      try { message = JSON.parse(String(event.data)) as typeof message; } catch { return; }
      if (message.type === "error" || message.type === "closed") {
        // Deepgram may terminate a stream after sending useful interim text
        // without emitting speech_final. Let the existing blob STT path finish
        // the current utterance instead of leaving the mic in a dead state.
        if (liveSocketRef.current === socket) liveSocketRef.current = null;
        socket.close();
        return;
      }
      if (!message.text) return;
      if (outsideHelperScript(message.text, helperLanguage)) {
        liveInterimTextRef.current = "";
        setInterimTranscript("");
        if (message.type === "final") {
          // Keep the local recording for language-constrained batch STT.
          liveSocketRef.current = null;
          socket.close();
        }
        return;
      }
      if (message.type === "interim") {
        liveLastEventAtRef.current = performance.now();
        if (!liveInterimReportedRef.current) {
          liveInterimReportedRef.current = true;
          console.info("[voice-latency] first-interim-transcript", {
            elapsedMs: liveSpeechStartedAtRef.current
              ? Math.round(performance.now() - liveSpeechStartedAtRef.current)
              : undefined,
          });
        }
        interimAtRef.current = Date.now();
        liveInterimTextRef.current = message.text.trim();
        setInterimTranscript(message.text);
        return;
      }
      if (message.type === "final" && !liveFinalizingRef.current) {
        if (prepareDuringPause && (!completeCaption(message.text, Date.now(), lastVoiceRef.current)
          || (utteranceActiveRef.current && Date.now() - lastVoiceRef.current < effectiveSilenceMs - 100))) {
          liveInterimTextRef.current = "";
          liveSocketRef.current = null;
          socket.close();
          return;
        }
        liveFinalizingRef.current = true;
        utteranceActiveRef.current = false;
        utteranceIdRef.current += 1;
        setInterimTranscript("");
        stopMonitoring();
        setStatus("listening");
        discardUtteranceRecorder();
        console.info("[voice-latency] final-transcript", {
          elapsedMs: liveSpeechStartedAtRef.current
            ? Math.round(performance.now() - liveSpeechStartedAtRef.current)
            : undefined,
        });
        socket.close();
        liveSocketRef.current = null;
        onPhraseRef.current?.(message.text);
        retryCaptureRef.current?.();
      }
    };
    socket.onerror = () => {
      if (liveSocketRef.current === socket) liveSocketRef.current = null;
    };
    socket.onclose = () => {
      if (liveSocketRef.current === socket) liveSocketRef.current = null;
    };
  }, [discardUtteranceRecorder, helperLanguage, language, realtime, stopMonitoring, effectiveSilenceMs, prepareDuringPause]);

  const recognizeBlob = useCallback(async (blob: Blob, signal: AbortSignal) => {
    const form = new FormData();
    form.append("audio", blob, `utterance.${blob.type.includes("mp4") ? "mp4" : "webm"}`);
    form.append("language", language);
    form.append("helperLanguage", helperLanguage);
    form.append("mode", "final");
    const response = await fetch(`${base}/api/stt`, {
      method: "POST", credentials: "include", body: form, signal,
    });
    const body = await response.json().catch(() => ({})) as { text?: string; error?: string };
    if (!response.ok) throw new Error(body.error ?? "Speech transcription failed.");
    const text = body.text?.trim() ?? "";
    if (!text || outsideHelperScript(text, helperLanguage)) throw new Error("No reliable English/helper-language speech was detected.");
    return text;
  }, [base, helperLanguage, language]);

  const transcribe = useCallback(async (blob: Blob, generation: number) => {
    // Very short but valid answers are common in an interview (for example,
    // "Yes, I have used Excel"). Dropping sub-800-byte WebM blobs made the
    // session appear frozen because no phrase reached Interview Ace.
    if (blob.size < 320 || generation !== generationRef.current) {
      if (generation === generationRef.current && shouldContinueRef.current) {
        liveFinalizingRef.current = false;
        setStatus("listening");
        retryCaptureRef.current?.();
      }
      return;
    }
    transcribingRef.current = true;
    setStatus("processing");
    setInterimTranscript("");
    let notifyUnclear = false;
    try {
      let text = await pendingSpeech.take(lastVoiceRef.current);
      if (generation !== generationRef.current || !shouldContinueRef.current || Date.now() < blockedUntilRef.current) return;
      if (!text) {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), prepareDuringPause ? 4_000 : realtime ? 10_000 : 12_000);
        try { text = await recognizeBlob(blob, controller.signal); }
        finally { window.clearTimeout(timeout); }
      }
      if (text && generation === generationRef.current && shouldContinueRef.current && Date.now() >= blockedUntilRef.current) {
        serverSttFailureCountRef.current = 0;
         setError(null);
        setTranscript((previous) => `${previous}${previous ? " " : ""}${text}`);
        onPhraseRef.current?.(text);
      }
    } catch (err) {
      if (generation === generationRef.current && shouldContinueRef.current) {
        if (onUnclearSpeechRef.current && blob.size >= 4000 && !(err instanceof DOMException && err.name === "AbortError")) {
          serverSttFailureCountRef.current = 0;
          notifyUnclear = true;
        } else {
          // Keep the silent MediaRecorder/server path after a provider hiccup.
          serverSttFailureCountRef.current += 1;
          if (serverSttFailureCountRef.current >= 2) {
            setError("We couldn't hear a clear answer. Please try again or type your answer.");
            serverSttFailureCountRef.current = 0;
          }
        }
      }
    } finally {
      transcribingRef.current = false;
      liveFinalizingRef.current = false;
      if (notifyUnclear && generation === generationRef.current && shouldContinueRef.current) {
        onUnclearSpeechRef.current?.();
      } else if (generation === generationRef.current && shouldContinueRef.current && Date.now() >= blockedUntilRef.current) {
        setStatus("listening");
        retryCaptureRef.current?.();
      }
    }
  }, [pendingSpeech, prepareDuringPause, realtime, recognizeBlob]);

  // A MediaRecorder running continuously produces WebM fragments. Joining a
  // header to a sparse selection of those fragments is not reliably decodable
  // by Deepgram or Google. Keep a second recorder that starts exactly when an
  // utterance starts and stop it at the end, so batch STT always receives one
  // complete WebM container.
  const startUtteranceRecorder = useCallback(() => {
    if (!streamRef.current || utteranceRecorderRef.current) return;
    try {
      const recorder = createSafeMediaRecorder(streamRef.current);
      const chunks: Blob[] = [];
      utteranceRecorderChunksRef.current = chunks;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.start();
      utteranceRecorderRef.current = recorder;
    } catch {
      // The original recorder remains available as a degraded fallback.
      utteranceRecorderRef.current = null;
      utteranceRecorderChunksRef.current = [];
    }
  }, []);

  const finishUtteranceRecorder = useCallback((
    generation: number,
    fallbackBlob: Blob,
  ) => {
    const recorder = utteranceRecorderRef.current;
    if (!recorder) {
      void transcribe(fallbackBlob, generation);
      return;
    }
    utteranceRecorderRef.current = null;
    const chunks = utteranceRecorderChunksRef.current;
    utteranceRecorderChunksRef.current = [];
    const submit = () => {
      const blob = new Blob(chunks, { type: recorder.mimeType || getMimeType() || "audio/webm" });
      void transcribe(blob.size >= 320 ? blob : fallbackBlob, generation);
    };
    recorder.onstop = submit;
    if (recorder.state === "inactive") submit();
    else {
      try { recorder.stop(); } catch { submit(); }
    }
  }, [transcribe]);

  const prepareMicrophone = useCallback(async (): Promise<boolean> => {
    if (!isSupported) return false;
    try {
      if (!streamRef.current || streamRef.current.getTracks().every((t) => t.readyState !== "live")) {
        streamRef.current = await acquireMicStream();
      }
      if (!contextRef.current) {
        const AC = window.AudioContext ?? (window as AnyWindow).webkitAudioContext;
        if (!AC) throw new Error("Audio input is not supported in this browser.");
        try {
          contextRef.current = new AC({ latencyHint: "interactive" });
        } catch {
          contextRef.current = new AC();
        }
        const source = contextRef.current.createMediaStreamSource(streamRef.current);
        const analyser = contextRef.current.createAnalyser();
        analyser.fftSize = voicedFrameRef.current ? 2048 : 1024;
        analyser.smoothingTimeConstant = 0.2;
        source.connect(analyser);
        analyserRef.current = analyser;
      }
      await contextRef.current.resume().catch(() => {});
      setError(null);
      return true;
    } catch (err) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setError(formatMicError(err));
      setStatus("error");
      return false;
    }
  }, [isSupported]);

  // Provisional text comes from the same silent recorder as final STT. It is
  // display-only: it never calls onPhrase and can never submit an answer.
  const requestPreview = useCallback(async (blob: Blob, generation: number, utteranceId: number) => {
    if (
      previewInFlightRef.current
      || blob.size < 1200
      || generation !== generationRef.current
      || !shouldContinueRef.current
    ) return;
    previewInFlightRef.current = true;
    const controller = new AbortController();
    previewAbortRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 7_000);
    try {
      const form = new FormData();
      form.append("audio", blob, `preview.${blob.type.includes("mp4") ? "mp4" : "webm"}`);
      form.append("language", language);
      form.append("helperLanguage", helperLanguage);
      form.append("mode", "preview");
      const response = await fetch(`${base}/api/stt`, {
        method: "POST",
        credentials: "include",
        body: form,
        signal: controller.signal,
      });
      const body = await response.json().catch(() => ({})) as { text?: string };
      const text = body.text?.trim() ?? "";
      if (
        response.ok
        && text
        && generation === generationRef.current
        && utteranceId === utteranceIdRef.current
        && utteranceActiveRef.current
        && shouldContinueRef.current
      ) {
        setInterimTranscript(text);
      }
    } catch {
      // Preview is best-effort; final server transcription remains authoritative.
    } finally {
      window.clearTimeout(timeout);
      if (previewAbortRef.current === controller) previewAbortRef.current = null;
      previewInFlightRef.current = false;
    }
  }, [base, helperLanguage, language]);

  const startCapture = useCallback(async () => {
    if (!shouldContinueRef.current || !isSupported || captureStartingRef.current) return;
    if (Date.now() < blockedUntilRef.current || transcribingRef.current) return;
    captureStartingRef.current = true;
    const generation = generationRef.current;
    try {
      const alreadyWarm = Boolean(streamRef.current && contextRef.current);
      if (!streamRef.current || streamRef.current.getTracks().every((t) => t.readyState !== "live")) {
        streamRef.current = await acquireMicStream();
      }
      if (!shouldContinueRef.current || generation !== generationRef.current) return;
      if (!contextRef.current) {
        const AC = window.AudioContext ?? (window as AnyWindow).webkitAudioContext;
        if (!AC) throw new Error("Audio input is not supported in this browser.");
        try {
          contextRef.current = new AC({ latencyHint: "interactive" });
        } catch {
          contextRef.current = new AC();
        }
        const source = contextRef.current.createMediaStreamSource(streamRef.current);
        const analyser = contextRef.current.createAnalyser();
        analyser.fftSize = voicedFrameRef.current ? 2048 : 1024;
        analyser.smoothingTimeConstant = 0.2;
        source.connect(analyser);
        analyserRef.current = analyser;
      }
      if (contextRef.current.state === "suspended") {
        await contextRef.current.resume().catch(() => {});
      }
      if (generation !== generationRef.current || !shouldContinueRef.current || Date.now() < blockedUntilRef.current) return;
      streamRef.current.getAudioTracks().forEach(track => { track.enabled = true; });
      setError(null);
      if (warmupTimerRef.current !== null) clearTimeout(warmupTimerRef.current);
      if (alreadyWarm) {
        warmupTimerRef.current = null;
        setStatus("listening");
      } else {
        setStatus("warming");
        warmupTimerRef.current = setTimeout(() => {
          warmupTimerRef.current = null;
          if (shouldContinueRef.current && generation === generationRef.current) setStatus("listening");
        }, WARMUP_MS);
      }

      if (!recorderRef.current) {
        const recorder = createSafeMediaRecorder(streamRef.current!);
        recorderRef.current = recorder;
        recorder.ondataavailable = (event) => {
          if (!event.data.size) return;
           recordingHeaderRef.current ||= event.data;
          firstAudioRef.current ||= performance.now();
          if (realtime && liveSocketRef.current) {
            if (liveSocketRef.current.readyState === WebSocket.OPEN) {
              liveSocketRef.current.send(event.data);
            } else if (liveSocketRef.current.readyState === WebSocket.CONNECTING) {
              livePendingAudioRef.current.push(event.data);
            }
          }
          if (utteranceActiveRef.current) {
            utteranceChunksRef.current.push(event.data);
          } else {
            rollingChunksRef.current.push(event.data);
            if (rollingChunksRef.current.length > PRE_ROLL_CHUNKS) {
              rollingChunksRef.current.shift();
              contiguousRef.current = false;
            }
          }
        };
        recorder.start(RECORDER_TIMESLICE_MS);
      }
      openRealtimeSocket(generation, recorderRef.current?.mimeType || getMimeType() || "audio/webm");
       if (monitorTimerRef.current !== null) return;
      const captureRate = contextRef.current!.sampleRate;
      const size = captureRate > 64000 ? 4096 : 2048;
      if (voicedFrameRef.current) analyserRef.current!.fftSize = size;
      let data = new Float32Array(analyserRef.current!.fftSize);
      const monitor = () => {
        if (!shouldContinueRef.current || generation !== generationRef.current) return;
        const analyser = analyserRef.current;
        if (!analyser) return;
        if (voicedFrameRef.current && data.length < size) {
          analyser.fftSize = size;
          data = new Float32Array(size);
        }
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (const sample of data) sum += sample * sample;
        const rms = Math.sqrt(sum / data.length);
        const normalizedLevel = Math.min(1, rms * 8);
        if (Math.abs(normalizedLevel - audioLevelRef.current) > 0.005) {
          audioLevelRef.current = normalizedLevel;
          setAudioLevel(normalizedLevel);
        }
        const now = Date.now();
        const recorder = recorderRef.current;
        const threshold = Math.min(
          MAX_VAD_THRESHOLD,
          Math.max(MIN_VAD_THRESHOLD, noiseFloorRef.current * 1.7 + 0.003),
        );
        if (voicedFrameRef.current && recorder?.state === "recording" && utteranceActiveRef.current
            && now >= blockedUntilRef.current && now >= externalSuppressUntilRef.current
            && rms >= threshold && !transcribingRef.current) {
          voicedFrameRef.current(data, captureRate, now);
        }
        if (!utteranceActiveRef.current && rms < threshold) {
          noiseFloorRef.current = noiseFloorRef.current * 0.96 + rms * 0.04;
        }

        if (recorder && !transcribingRef.current && !utteranceActiveRef.current && now >= blockedUntilRef.current && rms >= threshold) {
          utteranceActiveRef.current = true;
          utteranceIdRef.current += 1;
          lastPreviewAtRef.current = 0;
          liveInterimTextRef.current = "";
          setInterimTranscript("");
           utteranceChunksRef.current = [
             ...(recordingHeaderRef.current ? [recordingHeaderRef.current] : []),
             ...rollingChunksRef.current.filter((chunk) => chunk !== recordingHeaderRef.current),
           ];
          rollingChunksRef.current = [];
          utteranceStartedRef.current = now;
          lastVoiceRef.current = now;
          speechStartRef.current = performance.now();
           liveSpeechStartedAtRef.current = speechStartRef.current;
           liveInterimReportedRef.current = false;
          firstAudioRef.current = 0;
           startUtteranceRecorder();
          console.info("[stt] speech started", { atMs: Math.round(speechStartRef.current), threshold });
          setStatus("listening");
        } else if (recorder && recorder.state === "recording" && utteranceActiveRef.current) {
          if (rms >= threshold) {
            lastVoiceRef.current = now;
            if (pendingSpeech.active) pendingSpeech.cancel();
          }
          // Preserve the entire pause window. Once the last voiced samples
          // have reached the encoder, start recognition in parallel with it.
          // Any resumed speech invalidates this candidate. A real socket
          // transcript always wins over the batch request.
          if (prepareDuringPause && !latestComplete() && !pendingSpeech.active
            && now - lastVoiceRef.current >= 230 && now - utteranceStartedRef.current >= MIN_UTTERANCE_MS
            && recorder.mimeType.includes("webm")) {
            const stamp = lastVoiceRef.current;
            const full = contiguousRef.current;
            const inner = utteranceRecorderRef.current;
            if (!full && inner?.state === "recording" && requestedAtRef.current !== stamp) {
              requestedAtRef.current = stamp;
              try { inner.requestData(); } catch { /* finish with the normal complete upload */ }
            } else if (full || (requestedAtRef.current === stamp && now - stamp >= 340)) {
              const chunks = full ? utteranceChunksRef.current : utteranceRecorderChunksRef.current;
              const candidate = new Blob(chunks, { type: recorder.mimeType });
              if (candidate.size >= 1200) {
                previewAbortRef.current?.abort();
                pendingSpeech.prepare(stamp, signal => recognizeBlob(candidate, signal));
              }
            }
          }
          if (
            ENABLE_SERVER_PREVIEW
            && !pendingSpeech.active
            && (!prepareDuringPause || now - lastVoiceRef.current < 180)
            && !liveInterimReportedRef.current
            && now - utteranceStartedRef.current >= 650
            && now - lastPreviewAtRef.current >= 900
            && utteranceChunksRef.current.length >= 3
            && !previewInFlightRef.current
          ) {
            lastPreviewAtRef.current = now;
            void requestPreview(
              new Blob([...utteranceChunksRef.current], { type: recorder.mimeType || "audio/webm" }),
              generation,
              utteranceIdRef.current,
            );
          }
          const quietLongEnough = now - lastVoiceRef.current >= effectiveSilenceMs;
          const maxLength = now - utteranceStartedRef.current >= MAX_UTTERANCE_MS;
           if (
             (
               !realtime
               || !liveSocketRef.current
               || liveSocketRef.current.readyState === WebSocket.CLOSED
               || (
                 realtime
                 && now - lastVoiceRef.current >= effectiveSilenceMs
                 && performance.now() - liveLastEventAtRef.current >= 280
               )
             )
             && !liveFinalizingRef.current
             && ((quietLongEnough && now - utteranceStartedRef.current >= MIN_UTTERANCE_MS) || maxLength)
           ) {
             liveFinalizingRef.current = true;
            utteranceActiveRef.current = false;
            utteranceIdRef.current += 1;
            previewAbortRef.current?.abort();
            previewAbortRef.current = null;
            previewInFlightRef.current = false;
             const utterance = new Blob(
               [
                 ...(recordingHeaderRef.current ? [recordingHeaderRef.current] : []),
                 ...utteranceChunksRef.current.filter((chunk) => chunk !== recordingHeaderRef.current),
               ],
               { type: recorder.mimeType || "audio/webm" },
             );
            utteranceChunksRef.current = [];
            // If the socket stalls, use a complete caption or finish recognition
            // from the recording, including any remaining words.
            const recognized = realtime ? latestComplete() : "";
            if (recognized) {
              stopMonitoring();
              setInterimTranscript("");
              setTranscript(previous => `${previous}${previous ? " " : ""}${recognized}`);
              setStatus("listening");
              onPhraseRef.current?.(recognized);
              retryCaptureRef.current?.();
              return;
            }
            console.info("[stt] speech ended", {
              atMs: Math.round(performance.now()),
              durationMs: now - utteranceStartedRef.current,
              bytes: utterance.size,
            });
             finishUtteranceRecorder(generation, utterance);
          }
        }
         // Keep this loop timer-based: animation frames stop being delivered
         // reliably when a laptop window is minimized or a mobile tab is hidden.
      };
       monitorTimerRef.current = setInterval(monitor, VAD_INTERVAL_MS);
    } catch (err) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setError(formatMicError(err));
      setStatus("error");
    } finally {
      captureStartingRef.current = false;
    }
  }, [
    effectiveSilenceMs,
    pendingSpeech,
    latestComplete,
    prepareDuringPause,
    recognizeBlob,
    finishUtteranceRecorder,
    isSupported,
    openRealtimeSocket,
    realtime,
    requestPreview,
    startUtteranceRecorder,
  ]);

  const suppressUntil = useCallback((epochMs: number) => {
    externalSuppressUntilRef.current = epochMs;
  }, []);

  const blockFor = useCallback((ms: number) => {
    blockedUntilRef.current = Date.now() + ms;
    if (wakeTimerRef.current !== null) clearTimeout(wakeTimerRef.current);
    wakeTimerRef.current = null;
    if (ms > 0) {
      stopMonitoring();
      if (shouldContinueRef.current) {
        wakeTimerRef.current = setTimeout(() => {
          wakeTimerRef.current = null;
          void startCapture();
        }, ms + 60);
      }
    } else if (shouldContinueRef.current) {
      void startCapture();
    }
  }, [startCapture, stopMonitoring]);

  const pause = useCallback(() => {
    clearTimers();
    lastVoiceRef.current = 0;
    liveFinalizingRef.current = false;
    blockedUntilRef.current = Date.now() + 10 * 60 * 1000;
    stopMonitoring();
    setInterimTranscript("");
    setStatus("idle");
  }, [clearTimers, stopMonitoring]);

  const suspend = useCallback(() => {
    shouldContinueRef.current = false;
    onPhraseRef.current = null;
    generationRef.current++;
    transcribingRef.current = false;
    streamRef.current?.getAudioTracks().forEach(track => { track.enabled = false; });
    pause();
  }, [pause]);

  const stop = useCallback(() => {
    shouldContinueRef.current = false;
    onPhraseRef.current = null;
    generationRef.current++;
    clearTimers();
    stopMonitoring();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    analyserRef.current = null;
    if (contextRef.current) void contextRef.current.close().catch(() => {});
    contextRef.current = null;
    transcribingRef.current = false;
    audioLevelRef.current = 0;
    setAudioLevel(0);
    setStatus("idle");
    setInterimTranscript("");
  }, [clearTimers, stopMonitoring]);

  const startContinuous = useCallback((onPhrase: (text: string) => void) => {
    if (!isSupported) {
      setError("Voice input is not supported in this browser. Use Chrome or Edge.");
      setStatus("error");
      return;
    }
    const wasContinuing = shouldContinueRef.current;
    shouldContinueRef.current = true;
    onPhraseRef.current = onPhrase;
    // The continuity watchdog calls this repeatedly. Do not invalidate an
    // active recorder or an in-flight transcription when it re-kicks the loop.
    if (!wasContinuing) {
      generationRef.current++;
      lastVoiceRef.current = 0;
    }
    setError(null);
    void startCapture();
  }, [isSupported, startCapture]);

  const start = useCallback((onResult?: (text: string) => void) => {
    startContinuous((text) => {
      onResult?.(text);
      stop();
    });
  }, [startContinuous, stop]);

  const reset = useCallback(() => {
    stop();
    setTranscript("");
    setError(null);
  }, [stop]);

  // Manual "Done speaking / Send now" trigger for noisy rooms or mobile users
  const finishCurrentSpeech = useCallback(() => {
    const recorder = recorderRef.current;
    if (!shouldContinueRef.current || transcribingRef.current || liveFinalizingRef.current) return false;
    const rawChunks = utteranceActiveRef.current
      ? utteranceChunksRef.current
      : rollingChunksRef.current;
    const combined = [
      ...(recordingHeaderRef.current ? [recordingHeaderRef.current] : []),
      ...rawChunks.filter((c) => c !== recordingHeaderRef.current),
    ];
    if (!combined.length && !utteranceRecorderRef.current) return false;
    liveFinalizingRef.current = true;
    utteranceActiveRef.current = false;
    utteranceIdRef.current += 1;
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;
    previewInFlightRef.current = false;
    const mimeType = recorder?.mimeType || getMimeType() || "audio/webm";
    const fallbackBlob = new Blob(combined, { type: mimeType });
    const recognized = realtime ? latestComplete() : "";
    if (recognized) {
      stopMonitoring();
      setInterimTranscript("");
      setTranscript(previous => `${previous}${previous ? " " : ""}${recognized}`);
      setStatus("listening");
      onPhraseRef.current?.(recognized);
      retryCaptureRef.current?.();
      return true;
    }
    utteranceChunksRef.current = [];
    rollingChunksRef.current = [];
    finishUtteranceRecorder(generationRef.current, fallbackBlob);
    return true;
  }, [finishUtteranceRecorder, latestComplete, realtime, stopMonitoring]);

  useEffect(() => stop, [stop]);

  // If TTS wakes the mic while an utterance is still being transcribed,
  // startCapture() intentionally returns. Retry as soon as transcription
  // finishes, while still respecting the current speaker-tail block.
  useEffect(() => {
    retryCaptureRef.current = () => {
      if (!shouldContinueRef.current || transcribingRef.current || recorderRef.current) return;
      const delay = Math.max(60, blockedUntilRef.current - Date.now() + 60);
      if (wakeTimerRef.current !== null) clearTimeout(wakeTimerRef.current);
      wakeTimerRef.current = setTimeout(() => {
        wakeTimerRef.current = null;
        if (shouldContinueRef.current && !transcribingRef.current && !recorderRef.current) {
          void startCapture();
        }
      }, delay);
    };
    return () => {
      retryCaptureRef.current = null;
    };
  }, [startCapture]);

  useEffect(() => {
    const recover = () => {
      if (shouldContinueRef.current && !recorderRef.current && !transcribingRef.current) {
        void startCapture();
      }
    };
    document.addEventListener("visibilitychange", recover);
    window.addEventListener("pageshow", recover);
    window.addEventListener("focus", recover);
    return () => {
      document.removeEventListener("visibilitychange", recover);
      window.removeEventListener("pageshow", recover);
      window.removeEventListener("focus", recover);
    };
  }, [startCapture]);

  return {
    status,
    transcript,
    interimTranscript,
    audioLevel,
    error,
    isSupported,
    isListening: status === "listening" || status === "warming",
    isContinuous: shouldContinueRef.current,
    lastVoicedAt: () => lastVoiceRef.current,
    hasPendingSpeech: () => utteranceActiveRef.current || transcribingRef.current || liveFinalizingRef.current,
    start,
    startContinuous,
    prepareMicrophone,
    finishCurrentSpeech,
    stop,
    reset,
    blockFor,
    suppressUntil,
    suspend,
    pause,
  };
}