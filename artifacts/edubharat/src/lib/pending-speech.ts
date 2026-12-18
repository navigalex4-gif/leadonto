// Overlap recognition with endpoint detection. A pause is never itself a
// submission. Only the recorder's normal end-of-turn path can take the result.
export class PendingSpeech {
  private item?: { stamp: number; controller: AbortController; text: Promise<string> };

  get active() { return Boolean(this.item); }

  cancel() {
    this.item?.controller.abort();
    this.item = undefined;
  }

  prepare(stamp: number, recognise: (signal: AbortSignal) => Promise<string>) {
    this.cancel();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1750);
    const text = recognise(controller.signal).catch(() => "").finally(() => clearTimeout(timer));
    this.item = { stamp, controller, text };
  }

  async take(stamp: number, waitMs = 250): Promise<string> {
    const candidate = this.item;
    if (!candidate) return "";
    if (candidate.stamp !== stamp) {
      this.cancel();
      return "";
    }
    // A stalled first upload must not burn the whole turn budget before
    // trying the complete container. The microphone has already stopped.
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const text = await Promise.race([candidate.text, new Promise<string>(resolve => {
      timeout = setTimeout(() => { candidate.controller.abort(); resolve(""); }, waitMs);
    })]);
    clearTimeout(timeout);
    if (this.item !== candidate) return "";
    this.item = undefined;
    return candidate.controller.signal.aborted ? "" : text;
  }
}

// A socket hypothesis that predates the last voiced sample can drop the
// object of a question. Keep it as a caption, never as the completed turn.
export function completeCaption(text: string, arrivedAt: number, lastVoicedAt: number) {
  return arrivedAt >= lastVoicedAt + 80 && !/(?:\.{2,}|…)\s*$/.test(text) ? text.trim() : "";
}
