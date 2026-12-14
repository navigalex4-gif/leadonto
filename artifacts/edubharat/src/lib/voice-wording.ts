import type { Address, Practice } from "./adaptive-practice";
import { resolveAddress } from "./adaptive-practice";

// In a natural answer the learner's first-person agreement is more useful
// than pitch. Reject reported speech, lessons, questions and mixed examples.
export function firstPersonForm(text: string): Address | undefined {
  if (/["“”‘’?:？]|\b(?:translate|meaning|role.?play|pretend|repeat|says?|said|example|matlab|bola|boli|pronouns?)\b|उदाहरण|मतलब|कहा|अनुवाद|बोला|बोली|कहती|कहता/iu.test(text)) return;
  const line = text.toLowerCase().trim().replace(/[.!।]+$/, "").replace(/\s+/gu, " ");
  if (/[.!।]|\b(?:aur|or)\b|और|या तो/u.test(line)) return;
  if (/^(?:मैं |मै |main |mein |mai |मी |હું |ਮੈਂ |میں )/u.test(line) && line.length < 150) {
    const fem = /(?:रही|गई|गयी|करती|चाहती|पढ़ती|पढ़ती|जाती|रहती|सीखती|होती|आयी|आई|थी)(?: ह[ूु][ँं]?| थी)?$|(?:करते|शिकते|गेली|आले|राहते)(?: आहे)?$|(?:ਕਰਦੀ|ਗਈ|ਰਹੀ)(?: ਹਾਂ)?$|(?:કરતી|ગઈ|રહી)(?: છું)?$|(?:کرتی|گئی|رہی)(?: ہوں)?$|\b(?:rahi|gayi|karti|chahti|padhti|jaati|rehti|seekhti|aayi|thi)(?: hoo?n| thi)?$/u.test(line);
    const masc = /(?:रहा|गया|करता|चाहता|पढ़ता|पढ़ता|जाता|रहता|सीखता|होता|आया|था)(?: ह[ूु][ँं]?| था)?$|(?:करतो|शिकतो|गेलो|आलो|राहतो)(?: आहे)?$|(?:ਕਰਦਾ|ਗਿਆ|ਰਿਹਾ)(?: ਹਾਂ)?$|(?:કરતો|ગયો|રહ્યો)(?: છું)?$|(?:کرتا|گیا|رہا)(?: ہوں)?$|\b(?:raha|gaya|karta|chahta|padhta|jaata|rehta|seekhta|aaya|tha)(?: hoo?n| tha)?$/u.test(line);
    if (fem !== masc) return fem ? "feminine" : "masculine";
  }
  return undefined;
}

// Normalised difference over a 40–50 ms time-domain window. A frame with
// insufficient periodicity is unvoiced. The scratch buffers hold no history.
export function fundamental(samples: Float32Array, rate: number) {
  if (rate < 8000 || samples.length < rate * .026) return;
  const step = Math.max(1, Math.floor(rate / 8000));
  const hz = rate / step;
  const count = Math.floor(samples.length / step);
  const data = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let value = 0;
    for (let j = 0; j < step; j++) value += samples[i * step + j]!;
    data[i] = value / step;
  }
  const minLag = Math.floor(hz / 380);
  const maxLag = Math.min(Math.ceil(hz / 76), Math.floor(count / 2));
  const size = count - maxLag;
  let sum = 0;
  let last = 1;
  for (let lag = 1; lag <= maxLag; lag++) {
    let distance = 0;
    for (let i = 0; i < size; i++) {
      const delta = data[i]! - data[i + lag]!;
      distance += delta * delta;
    }
    sum += distance;
    const normal = sum > 1e-6 ? distance * lag / sum : 1;
    if (lag > minLag && last < .16 && normal >= last) {
      const f = hz / (lag - 1);
      if (f >= 78 && f <= 360) return f;
      return;
    }
    last = normal;
  }
  return undefined;
}

// Optional, temporary wording estimate. A vocal range does not identify a
// person. Abstain on overlap, flat tones, too few frames or mixed speakers.
export class VoiceWording {
  private frames: number[] = [];
  private spoken?: Address;
  private estimate?: Address;
  private lastFrame = 0;
  reset() {
    this.frames = [];
    this.estimate = this.spoken = undefined;
    this.lastFrame = 0;
  }
  sample(data: Float32Array, rate: number, now: number) {
    if (this.estimate || this.spoken || now - this.lastFrame < 44) return;
    this.lastFrame = now;
    const hz = fundamental(data, rate);
    if (!hz) return;
    this.frames.push(hz);
    if (this.frames.length > 80) this.frames.shift();
  }
  resolve(prefs: Practice, profile: string, text: string, naturalSpeech: boolean): Address {
    const stored = resolveAddress(prefs, profile);
    if (stored !== "neutral" || prefs.address === "neutral") return stored;
    const signal = naturalSpeech ? firstPersonForm(text) : undefined;
    if (signal) this.spoken = signal;
    if (this.spoken) return this.spoken;
    if (prefs.address !== "voice") return "neutral";
    if (!this.estimate && naturalSpeech && this.frames.length >= 16 && text.trim().split(/\s+/).length >= 3) {
      const f = [...this.frames].sort((a, b) => a - b);
      const low = f[Math.floor(f.length * .15)]!;
      const high = f[Math.floor(f.length * .85)]!;
      const median = f[Math.floor(f.length / 2)]!;
      if (high / low > 1.045 && high / low < 1.7) {
        if (median <= 137 && high < 155) this.estimate = "masculine";
        if (median >= 195 && low > 178) this.estimate = "feminine";
      }
      if (this.estimate) this.frames = [];
    }
    return this.estimate ?? "neutral";
  }
}
