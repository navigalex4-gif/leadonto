import { useEffect, useMemo, useRef, useState } from "react";
import { Clapperboard, Image, Shuffle } from "lucide-react";
import { createPlan, refinedPlan, type Illustrated, type CartoonPlan } from "@/lib/cartoon-script";
import { makeMedia, posterTime } from "./cartoon-media";
import { paintCartoon } from "./cartoon-painter";

const api = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "") + "/api/ai/cartoon";
type Format = "picture" | "gif" | "motion";

// Plan only after the teacher has responded. Never hold the voice turn for an illustration.
export function useCartoonPlan(lesson: Illustrated, line: string, variant: number, active: boolean) {
  const [session] = useState(() => Math.floor(Math.random() * 1e5));
  const local = useMemo(() => createPlan(lesson, line, session + variant), [lesson, line, variant, session]);
  const [enriched, setEnriched] = useState<{ from: CartoonPlan; plan: CartoonPlan }>();
  useEffect(() => {
    if (
      !active ||
      (local.exact && !variant) ||
      /\S+@\S+|\b(?:\d[ -]?){7,}\b|https?:\/\/|\b(?:account number|my address|my password|my name is)\b/i.test(
        local.phrase,
      )
    )
      return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 6700);
    const debounce = window.setTimeout(() => {
      void fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        signal: ctrl.signal,
        body: JSON.stringify({
          focus: local.focus,
          drawTarget: local.drawTarget,
          ...(local.focus && local.prop !== "none" && local.prop !== "custom" && (local.cue || local.exact)
            ? { action: local.action, prop: local.prop }
            : {}),
          phrase: local.phrase,
          meaning: lesson.context ? "" : lesson.meaning.slice(0, 170),
          variation: variant + (lesson.take ?? 0),
        }),
      })
        .then(async (r) => (r.ok && r.status !== 204 ? refinedPlan(await r.json(), local) : undefined))
        .then((plan) => {
          if (plan && !ctrl.signal.aborted) setEnriched({ from: local, plan });
        })
        .catch(() => {})
        .finally(() => clearTimeout(timer));
    }, 210);
    return () => {
      clearTimeout(debounce);
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [active, local, lesson, variant]);
  return enriched?.from === local ? enriched.plan : local;
}

type Props = {
  plan: CartoonPlan;
  playing: boolean;
  version: number;
  format: Format;
  change: (mode: Format) => void;
  remix: () => void;
  quiz: boolean;
};
export function CartoonStage({ plan, playing, version, format, change, remix, quiz }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const progress = useRef(0);
  const [result, setResult] = useState<{ plan: CartoonPlan; format: Format; url?: string }>();
  const [second, setSecond] = useState(false);
  const exported = result?.plan === plan && result.format === format ? result : undefined;
  const show = exported?.url && (format === "picture" || playing);
  useEffect(() => {
    if (format === "motion") return;
    const ctrl = new AbortController();
    let url = "";
    void makeMedia(plan, format, ctrl.signal)
      .then((blob) => {
        if (ctrl.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setResult({ plan, format, url });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setResult({ plan, format });
      });
    return () => {
      ctrl.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [plan, format, version]);
  useEffect(() => {
    progress.current = 0;
    setSecond(false);
  }, [plan, format, version]);
  useEffect(() => {
    const node = canvas.current,
      ctx = node?.getContext("2d", { alpha: false });
    if (!node || !ctx) return;
    const still = !playing || format === "picture";
    let next = 0,
      last = 0,
      mark = -1;
    if (still && !progress.current) progress.current = posterTime(plan);
    function tick(time: number) {
      if (!ctx) return;
      if (!still) next = requestAnimationFrame(tick);
      if (!still && last && time - last < 41) return;
      if (!still && last) progress.current = (progress.current + Math.min(100, time - last) / 3200) % 1;
      last = time;
      if (!show) paintCartoon(ctx, plan, progress.current);
      const step = progress.current < 0.49 ? 0 : 1;
      if (step !== mark) {
        setSecond(step === 1);
        mark = step;
      }
    }
    tick(performance.now());
    return () => cancelAnimationFrame(next);
  }, [plan, playing, version, format, show]);
  const caption = second ? plan.payoff : plan.cue;
  const label = quiz ? "Cartoon clue" : plan.phrase;
  return (
    <div
      className="ct-scene"
      data-maker={plan.ai ? "planned" : "local"}
      data-actor={plan.actor}
      data-action={plan.action}
      data-prop={plan.prop}
      data-place={plan.place}
      data-format={format}
      data-seed={plan.seed}
    >
      <div className="ct-screen">
        <canvas ref={canvas} width="576" height="324" role="img" aria-label={label} hidden={!!show} />
        {show && (
          <img
            src={exported.url}
            alt={label}
            data-generated={format}
            width={format === "gif" ? 320 : 768}
            height={format === "gif" ? 180 : 432}
          />
        )}
        {format !== "motion" && !exported && (
          <small role="status">Drawing {format === "gif" ? "GIF" : "picture"}…</small>
        )}
        {exported && !exported.url && <small role="status">Showing animation</small>}
      </div>
      {!quiz && plan.cue && plan.payoff && (
        <div className="ct-caption">
          <b>{second ? 2 : 1}/2</b> {caption}
        </div>
      )}
      {!quiz && (
        <div className="ct-options" role="group" aria-label="Cartoon controls">
          <button
            type="button"
            onClick={() => change(format === "gif" ? "motion" : "gif")}
            aria-pressed={format === "gif"}
          >
            <Clapperboard size={14} />
            GIF
          </button>
          <button
            type="button"
            onClick={() => change(format === "picture" ? "motion" : "picture")}
            aria-pressed={format === "picture"}
          >
            <Image size={14} />
            Picture
          </button>
          <button type="button" aria-label="New cartoon" title="New cartoon" onClick={remix}>
            <Shuffle size={14} />
            New
          </button>
        </div>
      )}
    </div>
  );
}

export function Recall({ card }: { card: { question: string; answer: string } }) {
  const [attempt, setAttempt] = useState("");
  const [hint, setHint] = useState(false);
  const normalize = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/’/g, "'")
      .replace(/\s+/g, " ")
      .replace(/[.!?]+$/, "");
  const correct = normalize(card.answer) === normalize(attempt);
  return (
    <div className="ct-recall">
      <p className="lp-sentence">{card.question}</p>
      {correct ? (
        <p className="ct-right" role="status">
          Correct! {card.answer}
        </p>
      ) : (
        <>
          <input
            aria-label="Missing word or phrase"
            autoComplete="off"
            value={attempt}
            placeholder="Fill the gap"
            maxLength={85}
            onChange={(e) => setAttempt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                setHint(true);
              }
            }}
          />
          <button type="button" onClick={() => setHint(true)}>
            Hint
          </button>
          {hint && (
            <p className="ct-hint">
              {card.answer
                .split(" ")
                .map((w) => w.slice(0, 1) + "_".repeat(Math.min(15, w.length - 1)))
                .join(" ")}
            </p>
          )}
        </>
      )}
    </div>
  );
}
