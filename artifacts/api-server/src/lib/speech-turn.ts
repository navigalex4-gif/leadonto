type SpeechResult = {
  type?: string;
  is_final?: boolean;
  speech_final?: boolean;
  channel?: { alternatives?: Array<{ transcript?: string }> };
};

export function endpointTiming(value: unknown) {
  const pause = typeof value === "number" && Number.isFinite(value)
    ? Math.min(2200, Math.max(600, Math.round(value))) : 1000;
  return { endpointing: String(pause), utterance_end_ms: String(Math.max(1200, pause + 300)) };
}

// Each microphone turn has its own buffer. A provider may emit several final
// segments, interim revisions and then a boundary with no text.
export class SpeechTurn {
  private committed = "";
  private latest = "";
  private done = false;

  receive(data: SpeechResult) {
    if (this.done) return;
    const text = data.channel?.alternatives?.[0]?.transcript?.trim() ?? "";
    if (text) {
      this.latest = this.committed ? this.committed + " " + text : text;
      if (data.is_final) this.committed = this.latest;
    }
    if (data.type === "UtteranceEnd" || data.speech_final === true) return this.finish();
    if (text) return { type: "interim", text: this.latest, speechFinal: false };
    return undefined;
  }

  finish() {
    if (this.done || !this.latest) return;
    this.done = true;
    return { type: "final", text: this.latest, speechFinal: true };
  }

  get complete() { return this.done; }
}
