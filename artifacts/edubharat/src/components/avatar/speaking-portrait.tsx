import { useEffect, useRef, useState } from "react";
import { subscribeMouthLevel, type MouthLevel } from "@/lib/use-edge-tts";
import landmarks from "./portrait-landmarks.json";

const TILE = 384;
const poseURL = (id: string) => `/images/speaking/${id}`;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function portraitId(imageSrc: string) {
  const id = imageSrc.split("/").pop()?.replace(/\.webp$/, "");
  return id && Object.hasOwn(landmarks, id) ? id as keyof typeof landmarks : undefined;
}

type Props = {
  id: keyof typeof landmarks;
  original: string;
  name: string;
  isSpeaking: boolean;
  onError: () => void;
};

/** Each atlas tile contains independently sampled poses for the eyes, brows,
 * mouth and arms. Only the current coach's tile sheet is needed during a turn. */
export function SpeakingPortrait({ id, original, name, isSpeaking, onError }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [posterFailed, setPosterFailed] = useState(false);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isSpeaking || posterFailed) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let atlas: HTMLImageElement | undefined;
    let frame = 0;
    let lastPaint = 0;
    let clock = 0;
    let blinkAt = 1.4 + Math.random() * 2;
    let energy = 0;
    let activity = 0;
    let playing = false;
    let level: MouthLevel = { openness: 0, width: 0 };
    const rig = landmarks[id];
    const eyeLine = Math.round((rig.eyes[0]![1]! + rig.eyes[1]![1]!) / 2);
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    function stopFrames() {
      cancelAnimationFrame(frame);
      frame = 0;
      lastPaint = 0;
      canvas!.style.opacity = "0";
    }

    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (!ctx || !atlas?.naturalWidth || now - lastPaint < 32) return;
      const dt = lastPaint ? Math.min((now - lastPaint) / 1000, 0.08) : 0;
      lastPaint = now;
      // Count from the first audible syllable, independent of synthesis latency.
      clock += dt;
      energy += (level.openness - energy) * (1 - Math.exp(-dt * 7));
      activity += (Math.min(1, energy * 2.7) - activity) * (1 - Math.exp(-dt * 3));
      const beat = clock * 2.9;
      const left = 0.5 + activity * (0.35 * Math.sin(beat) + 0.14 * Math.sin(beat * 0.43));
      const right = 0.5 + activity * (0.29 * Math.sin(beat * 0.71 + 1) - 0.18 * Math.sin(beat));
      const blink = Math.max(0, 1 - Math.abs(clock - blinkAt) / 0.12);
      if (clock > blinkAt + 0.12) blinkAt = clock + 2.8 + Math.random() * 2.5;
      const brows = clamp(energy * (level.question ? 1.5 : 0.7) + activity * (0.12 + 0.12 * Math.sin(beat)));
      const jaw = clamp(level.openness * (1.18 - level.width * 0.28));

      const stripe = (pose: number, x: number, y: number, w: number, h: number) => {
        const position = clamp(pose) * 8;
        const tile = Math.floor(position);
        const paint = (index: number) => ctx.drawImage(atlas!,
          (index % 3) * TILE + x, Math.floor(index / 3) * TILE + y, w, h, x, y, w, h);
        paint(tile);
        if (tile < 8 && position > tile) {
          ctx.globalAlpha = position - tile;
          paint(tile + 1);
          ctx.globalAlpha = 1;
        }
      };
      ctx.save();
      const lean = activity * (0.009 * Math.sin(beat * 0.37) + 0.004 * Math.sin(beat));
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, TILE, TILE);
      ctx.transform(1, 0, lean, 1, -TILE * lean, 0);
      const neck = 171;
      ctx.save();
      const nod = 1 + activity * 0.014 * Math.sin(beat * 0.8);
      ctx.translate(0, neck * (1 - nod));
      ctx.scale(1, nod);
      stripe(brows, 0, 0, TILE, eyeLine - 7);
      stripe(blink, 0, eyeLine - 7, TILE, 20);
      stripe(jaw, 0, eyeLine + 13, TILE, neck - eyeLine - 13);
      ctx.restore();
      stripe(left, 0, neck, TILE / 2, TILE - neck);
      stripe(right, TILE / 2, neck, TILE / 2, TILE - neck);
      ctx.restore();
      canvas!.style.opacity = "1";
    }

    function sync() {
      if (!visible || motion.matches || document.hidden) { stopFrames(); return; }
      if (!atlas) {
        atlas = new Image();
        atlas.onload = sync;
        atlas.src = poseURL(id) + "-poses.webp";
      }
      if (playing && atlas.complete && atlas.naturalWidth && !frame) frame = requestAnimationFrame(draw);
    }
    const unsubscribe = subscribeMouthLevel(next => {
      level = next;
      if (!playing && next.openness > 0.025) { playing = true; sync(); }
    });
    const observer = new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; sync(); });
    observer.observe(canvas);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      unsubscribe();
      observer.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      if (atlas) atlas.onload = null;
      stopFrames();
    };
  }, [id, isSpeaking, posterFailed]);

  return <>
    <img src={posterFailed ? original : poseURL(id) + ".webp"} alt={name} draggable={false}
      className="absolute inset-0 size-full object-contain" onError={posterFailed ? onError : () => setPosterFailed(true)} />
    <canvas ref={canvasRef} width={TILE} height={TILE} aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full object-contain opacity-0" />
  </>;
}
