import type { CartoonPlan } from "@/lib/cartoon-script";
import { paintCartoon } from "./cartoon-painter";

// A small, incremental GIF89a writer for opaque cartoon frames. Per-frame palettes
// use the actual illustration colours. No uploads, wasm downloads or remote URLs.
export class CartoonGif {
  private bytes: number[] = [];
  constructor(
    private width: number,
    private height: number,
  ) {
    this.ascii("GIF89a");
    this.u16(width);
    this.u16(height);
    this.bytes.push(0x70, 0, 0, 0x21, 0xff, 11);
    this.ascii("NETSCAPE2.0");
    this.bytes.push(3, 1, 0, 0, 0);
  }
  private u16(v: number) {
    this.bytes.push(v & 255, v >>> 8);
  }
  private ascii(v: string) {
    for (const c of v) this.bytes.push(c.charCodeAt(0));
  }
  private histogram = new Uint32Array(32768);
  private lookup = new Uint16Array(32768);
  private samples = new Uint32Array(32768);
  private pixels = new Uint16Array(0);
  frame(rgba: Uint8ClampedArray, delay = 10) {
    const { width, height, bytes, histogram, lookup, samples } = this;
    if (rgba.length !== width * height * 4) throw Error("Invalid cartoon frame dimensions");
    if (!this.pixels.length) this.pixels = new Uint16Array(width * height);
    histogram.fill(0);
    lookup.fill(0);
    const keys: number[] = [];
    for (let i = 0; i < rgba.length; i += 4) {
      const r = rgba[i]!,
        g = rgba[i + 1]!,
        b = rgba[i + 2]!;
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      this.pixels[i >> 2] = key;
      if (!histogram[key]) {
        keys.push(key);
        samples[key] = (r << 16) | (g << 8) | b;
      }
      histogram[key] = histogram[key]! + 1;
    }
    keys.sort((a, b) => histogram[b]! - histogram[a]!);
    bytes.push(0x21, 0xf9, 4, 4);
    this.u16(delay);
    bytes.push(0, 0, 0x2c, 0, 0, 0, 0);
    this.u16(width);
    this.u16(height);
    bytes.push(0x87);
    const lut = new Uint8Array(768);
    for (let i = 0; i < 256; i++) {
      const key = keys[i],
        v = key === undefined ? 0 : samples[key]!;
      if (key !== undefined) lookup[key] = i;
      lut[i * 3] = v >> 16;
      lut[i * 3 + 1] = v >> 8;
      lut[i * 3 + 2] = v;
    }
    for (let i = 256; i < keys.length; i++) {
      const key = keys[i]!,
        v = samples[key]!,
        red = v >> 16,
        green = (v >> 8) & 255,
        blue = v & 255;
      let best = 1e8;
      for (let j = 0; j < 768; j += 3) {
        const d = (lut[j]! - red) ** 2 + 2 * (lut[j + 1]! - green) ** 2 + (lut[j + 2]! - blue) ** 2;
        if (d < best) {
          best = d;
          lookup[key] = j / 3;
          if (best < 48) break;
        }
      }
    }
    bytes.push(...lut, 8);
    const dict = new Map<number, number>();
    let codeWidth = 9,
      next = 258,
      bits = 0,
      count = 0,
      last = 0,
      block = bytes.length;
    bytes.push(0);
    const push = (v: number) => {
      if (last === 255) {
        block = bytes.length;
        bytes.push(0);
        last = 0;
      }
      bytes.push(v & 255);
      bytes[block] = ++last;
    };
    const send = (code: number) => {
      bits |= code << count;
      count += codeWidth;
      while (count >= 8) {
        push(bits);
        count -= 8;
        bits >>>= 8;
      }
      if (next === 1 << codeWidth && codeWidth < 12) codeWidth++;
    };
    send(256);
    let prefix = lookup[this.pixels[0]!]!;
    for (let i = 1; i < this.pixels.length; i++) {
      const ch = lookup[this.pixels[i]!]!,
        pair = prefix * 256 + ch;
      const combined = dict.get(pair);
      if (combined !== undefined) {
        prefix = combined;
        continue;
      }
      send(prefix);
      if (next < 4096) dict.set(pair, next++);
      else {
        send(256);
        dict.clear();
        next = 258;
        codeWidth = 9;
      }
      prefix = ch;
    }
    send(prefix);
    send(257);
    if (count > 0) push(bits);
    bytes.push(0);
  }
  finish() {
    return new Uint8Array([...this.bytes, 0x3b]);
  }
}

export const posterTime = (p: CartoonPlan) =>
  ["jump", "throw", "catch", "juggle", "dance", "fly", "give", "run", "chase", "leave"].includes(p.action)
    ? 0.386
    : 0.63;
export async function makeMedia(p: CartoonPlan, type: "picture" | "gif", signal: AbortSignal): Promise<Blob> {
  const surface = document.createElement("canvas"),
    gif = type === "gif";
  surface.width = gif ? 320 : 768;
  surface.height = gif ? 180 : 432;
  const ctx = surface.getContext("2d", { alpha: false, willReadFrequently: gif });
  if (!ctx) throw Error("Canvas not available");
  if (!gif) {
    paintCartoon(ctx, p, posterTime(p));
    return new Promise((resolve, reject) =>
      surface.toBlob((b) => (b ? resolve(b) : reject(Error("Picture export failed"))), "image/png"),
    );
  }
  const writer = new CartoonGif(surface.width, surface.height);
  // Yield after each frame, including on phones without OffscreenCanvas.
  for (let i = 0; i < 32; i++) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 4));
    if (signal.aborted) throw Error("Lesson changed");
    paintCartoon(ctx, p, i / 32);
    writer.frame(ctx.getImageData(0, 0, surface.width, surface.height).data);
  }
  return new Blob([writer.finish()], { type: "image/gif" });
}
