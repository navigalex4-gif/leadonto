import { useEffect, useRef, useState } from "react";
import { subscribeMouthLevel, type MouthLevel } from "@/lib/use-edge-tts";
import { createConversationMotion } from "./conversation-motion";
import landmarks from "./portrait-landmarks.json";

const TILE = 384;
const poseURL = (id: string) => `/images/speaking/${id}`;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function portraitId(imageSrc: string) {
  const id = imageSrc.split("/").pop()?.replace(/(?:-rest)?\.webp$/, "");
  return id && Object.hasOwn(landmarks, id) ? id as keyof typeof landmarks : undefined;
}

export function portraitPoster(imageSrc: string) {
  const id = portraitId(imageSrc);
  return id ? poseURL(id) + "-rest.webp" : imageSrc;
}

type Props = {
  id: keyof typeof landmarks;
  name: string;
  isSpeaking: boolean;
  listenerLevel?: number;
  onError: () => void;
};

function layer(size: number, alpha: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas.getContext("2d", { alpha });
}

export function SpeakingPortrait({ id, name, isSpeaking, listenerLevel, onError }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef({ isSpeaking, listenerLevel });
  const wake = useRef<() => void>(() => {});
  const [posterLoaded, setPosterLoaded] = useState(false);

  useEffect(() => {
    state.current = { isSpeaking, listenerLevel };
    wake.current();
  }, [isSpeaking, listenerLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !posterLoaded) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rig = landmarks[id];
    const seated = "wrists" in rig;
    const sample = createConversationMotion(seated);
    const eyeLine = Math.round((rig.eyes[0]![1]! + rig.eyes[1]![1]!) / 2);
    const neck = rig.mouth[1]! + 40;
    const center = rig.mouth[0]!;
    let image: HTMLImageElement | undefined;
    let atlas: CanvasRenderingContext2D | null = null;
    let composite: CanvasRenderingContext2D | null = null;
    let head: CanvasRenderingContext2D | null = null;
    let neckMask: CanvasGradient;
    let frame = 0;
    let lastPaint = 0;
    let clock = 0;
    let blinkAt = 1.6 + Math.random() * 2;
    let visible = false;
    let level: MouthLevel = { openness: 0, width: 0 };
    let resting = true;

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      lastPaint = 0;
      resting = true;
      canvas!.style.opacity = "0";
    }

    function draw(now: number) {
      if (!ctx || !atlas || !composite || !head) return;
      frame = requestAnimationFrame(draw);
      if (now - lastPaint < 32) return;
      const dt = lastPaint ? Math.min((now - lastPaint) / 1000, 0.08) : 0;
      lastPaint = now;
      clock += dt;
      const { isSpeaking: speaking, listenerLevel: listener } = state.current;
      const voice = speaking ? level.openness : 0;
      const pose = sample(dt, speaking, voice, !!level.question, listener ?? 0);
      resting = !pose.nod && !pose.left && !pose.right;
      if (!speaking && listener === undefined && resting) { stop(); return; }

      const blink = Math.max(0, 1 - Math.abs(clock - blinkAt) / 0.12);
      if (clock > blinkAt + 0.12) blinkAt = clock + 2.7 + Math.random() * 3.5;
      const brows = clamp(voice * (level.question ? 0.95 : 0.5) + Math.max(0, -pose.nod) * 0.48);
      const jaw = clamp(voice * (1.18 - level.width * 0.28));

      const stripe = (value: number, x: number, y: number, w: number, h: number) => {
        const position = clamp(value) * 8;
        const tile = Math.floor(position);
        const paint = (index: number) => composite!.drawImage(atlas!.canvas,
          (index % 3) * TILE + x, Math.floor(index / 3) * TILE + y, w, h, x, y, w, h);
        paint(tile);
        if (position > tile) {
          composite!.globalAlpha = position - tile;
          paint(tile + 1);
          composite!.globalAlpha = 1;
        }
      };
      stripe(brows, 0, 0, TILE, eyeLine - 7);
      stripe(blink, 0, eyeLine - 7, TILE, 20);
      stripe(jaw, 0, eyeLine + 13, TILE, neck - eyeLine - 13);
      if (seated) {
        // Keep the supported elbows, sleeves and other hand in the same still
        // frame. Only the area beyond the active wrist needs a gesture tile.
        stripe(0, 0, neck, TILE, TILE - neck);
        for (const [side, amount] of [pose.left, pose.right].entries()) {
          if (!amount) continue;
          const [wx, wy] = rig.wrists[side]!;
          const x = side === 0 ? wx! - 3 : TILE / 2;
          const end = side === 0 ? TILE / 2 : wx! + 3;
          const y = wy! - 44;
          stripe(amount, x, y, end - x, TILE - y);
        }
      } else {
        stripe(pose.left, 0, neck, TILE / 2, TILE - neck);
        stripe(pose.right, TILE / 2, neck, TILE / 2, TILE - neck);
      }

      // Turn the whole face about the neck. Feather into the shoulders so
      // blinks, brows and mouth travel with the head without a cut at the collar.
      head.clearRect(0, 0, TILE, TILE);
      head.fillStyle = "#fff";
      head.fillRect(0, 0, TILE, neck + 42);
      head.save();
      head.translate(center + pose.turn * 6, neck + pose.nod * 4.5);
      head.rotate(pose.roll * 0.065);
      head.transform(1 - Math.abs(pose.turn) * 0.023, 0, -pose.turn * 0.017, 1 - pose.nod * 0.035, 0, 0);
      head.drawImage(composite.canvas, -center, -neck);
      head.restore();
      head.globalCompositeOperation = "destination-in";
      head.fillStyle = neckMask;
      head.fillRect(0, 0, TILE, TILE);
      head.globalCompositeOperation = "source-over";

      const lean = seated ? 0 : pose.turn * 0.012 + (pose.right - pose.left) * 0.006;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, TILE, TILE);
      ctx.save();
      ctx.transform(1, 0, lean, 1, -TILE * lean, 0);
      ctx.drawImage(composite.canvas, 0, 0);
      ctx.drawImage(head.canvas, 0, 0);
      ctx.restore();
      canvas!.style.opacity = "1";
    }

    function sync() {
      if (!visible || motion.matches || document.hidden) { if (frame) stop(); return; }
      const { isSpeaking: speaking, listenerLevel: listener } = state.current;
      if (!speaking && listener === undefined && resting) { if (frame) stop(); return; }
      if (!image) {
        image = new Image();
        image.onload = () => {
          atlas = layer(TILE * 3, false);
          composite = layer(TILE, false);
          head = layer(TILE, true);
          if (!atlas || !head || !composite || !image) return;
          // Flatten the cutout on white before blending two arm or mouth poses.
          atlas.fillStyle = "#fff";
          atlas.fillRect(0, 0, TILE * 3, TILE * 3);
          atlas.drawImage(image, 0, 0);
          neckMask = head.createLinearGradient(0, neck - 3, 0, neck + 39);
          neckMask.addColorStop(0, "white");
          neckMask.addColorStop(1, "rgba(255,255,255,0)");
          sync();
        };
        image.src = poseURL(id) + "-poses.webp?v=2";
      }
      if (atlas && !frame) frame = requestAnimationFrame(draw);
    }
    wake.current = sync;
    const unsubscribe = subscribeMouthLevel(next => { level = next; });
    const observer = new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; sync(); });
    observer.observe(canvas);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      wake.current = () => {};
      unsubscribe();
      observer.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      if (image) image.onload = null;
      stop();
    };
  }, [id, posterLoaded]);

  return <>
    <img src={poseURL(id) + "-rest.webp"} alt={name} draggable={false}
      className="absolute inset-0 size-full bg-white object-contain" onLoad={() => setPosterLoaded(true)} onError={onError} />
    <canvas ref={canvasRef} width={TILE} height={TILE} aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full object-contain opacity-0" />
  </>;
}
