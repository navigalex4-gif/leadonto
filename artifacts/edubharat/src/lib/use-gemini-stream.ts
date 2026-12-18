import { useState, useCallback, useRef } from "react";

export type StreamOptions = {
  maxTokens?: number;
  endpoint?: string;
  /** Abort a conversational turn that cannot produce a useful reply quickly. */
  timeoutMs?: number;
  /** Only bound the wait for the first meaningful text on a live call. */
  firstContentMs?: number;
  /** Explicit helper language for the current AI response. */
  responseLanguage?: string;
  /** Forces a native-script-first response for the latest learner turn. */
  nativeInputDetected?: boolean;
};

async function* parseSSE(response: Response, signal: AbortSignal): AsyncGenerator<string> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      if (signal.aborted) break;
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        try {
          const data = JSON.parse(line.slice(6)) as { content?: string; done?: boolean; error?: string };
          if (data.error) throw new Error(data.error);
          if (data.done) return;
          if (data.content) yield data.content;
        } catch (e) {
          if (e instanceof Error && e.message !== "Unexpected end of JSON input") throw e;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export function useGeminiStream() {
  const [text, setText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const stream = useCallback(
    async (
      prompt: string,
      system?: string,
      onChunk?: (chunk: string, fullText: string) => void,
      options?: StreamOptions,
    ): Promise<string> => {
      // Cancel any in-flight stream before starting a new one
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const requestId = ++requestIdRef.current;
      const timeoutId = options?.timeoutMs
        ? setTimeout(() => controller.abort(), options.timeoutMs)
        : null;

      const firstContentTimer = options?.firstContentMs
        ? setTimeout(() => controller.abort(), options.firstContentMs) : undefined;
      let fullText = "";
      setIsStreaming(true);
      setText("");
      setError(null);

      try {
        const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
        const response = await fetch(`${base}${options?.endpoint ?? "/api/ai/stream"}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // Keep conversational turns compact so the first useful interviewer
          // sentence starts within the 4–5 second UX target.
          body: JSON.stringify({
            prompt,
            system,
            maxTokens: options?.maxTokens ?? 700,
            responseLanguage: options?.responseLanguage,
            nativeInputDetected: options?.nativeInputDetected,
          }),
          credentials: "include",
          signal: controller.signal,
        });

        if (!response.ok) throw new Error(`Server error ${response.status}`);

        let firstChunk = true;
        for await (const chunk of parseSSE(response, controller.signal)) {
          if (requestId !== requestIdRef.current) return "";
          if (firstChunk && chunk.trim()) {
            clearTimeout(firstContentTimer);
            firstChunk = false;
            console.info("[voice-latency] first-ai-token");
          }
          fullText += chunk;
          setText(fullText);
          onChunk?.(chunk, fullText);
        }
        if (!fullText.trim()) throw new Error("AI returned no content");
        return fullText;
      } catch (err) {
        // A slow tail must not replace an already spoken sentence with a different answer.
        if (options?.firstContentMs && requestId === requestIdRef.current) {
          const complete = fullText.match(/^[\s\S]*[.!?।！？](?=\s|$)/u)?.[0]?.trim();
          if (complete) return complete;
        }
        // AbortError is intentional (user cancelled / language change) — don't surface as error
        if (err instanceof Error && err.name === "AbortError") {
          if (requestId === requestIdRef.current && options?.endpoint === "/api/ai/english-tools") {
            setError("The AI response timed out. Please try again.");
          }
          return "";
        }
        if (requestId !== requestIdRef.current) return "";
        const raw = err instanceof Error ? err.message : "AI request failed";
        // Surface friendly quota/rate messages directly
        const friendly = raw.includes("quota") || raw.includes("wait") || raw.includes("busy")
          ? raw
          : "AI request failed — please try again.";
        setError(friendly);
        return "";
      } finally {
        clearTimeout(firstContentTimer);
        if (timeoutId !== null) clearTimeout(timeoutId);
        if (requestId === requestIdRef.current) {
          setIsStreaming(false);
        }
      }
    },
    []
  );

  /**
   * reset — clears visible text/error AND cancels any in-flight stream so
   * isStreaming is set to false immediately (via the stream's finally block).
   * Safe to call even when no stream is running.
   */
  const reset = useCallback(() => {
    requestIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setText("");
    setError(null);
    setIsStreaming(false);
  }, []);

  return { text, isStreaming, error, stream, reset };
}
