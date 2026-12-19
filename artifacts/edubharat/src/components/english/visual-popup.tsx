import { LessonMediaView, useLessonMedia } from "./lesson-studio";
import { CartoonStage, Recall, useCartoonPlan } from "./cartoon-stage";
import { recallCard } from "@/lib/cartoon-script";
import { useState, type ReactNode } from "react";
import {
  Shuffle,
  ArrowDown,
  BookmarkCheck,
  Check,
  Film,
  Image,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  X,
} from "lucide-react";
import { recallExample, tableMotion, type VisualLesson } from "@/lib/live-visuals";
import type { LiveVisualActions } from "./live-visual";
import type { LessonPicture, ReasonLink } from "@/lib/conversation-focus";

const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");

function Photo({ picture, fail }: { picture: LessonPicture; fail: () => void }) {
  // Crop just one tile. SVG viewBox keeps the source photo at its natural proportions.
  const x = (picture.index % 3) * 418 + 3;
  const y = Math.floor(picture.index / 3) * 418 + 3;
  return (
    <svg
      className="lp-photo"
      role="img"
      aria-label={picture.alt}
      data-picture={picture.id}
      viewBox={[x, y, 412, 412].join(" ")}
      preserveAspectRatio="xMidYMid slice"
    >
      <image
        width="1254"
        height="1254"
        href={base + "/learning-scenes/" + picture.sheet + ".webp"}
        onError={fail}
      />
    </svg>
  );
}

function Reason({ link, hindi }: { link: ReasonLink; hindi: boolean }) {
  const result = (
    <div className="lp-clause lp-result">
      <small>{hindi ? "क्या हुआ? · Result" : "What happened?"}</small>
      <strong>{link.result}</strong>
    </div>
  );
  const why = (
    <div className="lp-clause lp-cause">
      <small>
        {link.sample && link.reason
          ? hindi
            ? "उदाहरण · Possible reason"
            : "One possible reason"
          : hindi
            ? "क्यों? · Reason"
            : "Why?"}
      </small>
      <strong>{link.reason || (hindi ? "अपनी वजह बोलिए…" : "Add your reason…")}</strong>
    </div>
  );
  return (
    <div className="lp-clauses" data-initial={!!link.initial}>
      {link.initial ? null : result}
      <div className="lp-link">
        {link.initial ? "Because" : "because"}
        <ArrowDown size={13} aria-hidden="true" />
      </div>
      {why}
      {link.initial ? result : null}
    </div>
  );
}

type Part = { name: string; text: string };
const clean = (line: string) => line.replace(/^[“"']|[”"']$/g, "").trim();
function taughtLine(lesson: VisualLesson, text: string) {
  if (lesson.link || lesson.picture || lesson.contrast || tableMotion(lesson.example)) return lesson.example;
  const quoted = text.match(
    /(?:say|saying|example|repeat|try|like this|practise|कहिए|बोलिए|उदाहरण)[,: ]+["“]([^”"\n]{4,175})[”"]/iu,
  )?.[1];
  if (lesson.context) {
    const suggestion = text.match(
      /\b(?:you (?:could|can) say|try saying|for example|try this|repeat after me|say this|start with)[,: ]+([^!?।.]{4,160}[.!?।]?)/i,
    )?.[1];
    return clean(quoted || suggestion || lesson.example || text.split(/(?<=[.!?।])\s+/)[0] || lesson.title);
  }
  return lesson.example || quoted || "";
}

// Highlight actual phrases in their original order. Only label roles that
// are explicit in the sentence. Unknown constructions remain intact.
export function phraseParts(line: string): Part[] {
  const split = line
    .replace(/^(?:imagine|suppose|picture this)[,: ]+/i, "")
    .split(
      /(?=\s+\b(?:because|but|although|so that|instead of|before|after|during|at|with|for|into|under|from|to the|in the|yesterday|tomorrow|today|last (?:week|night|year)|this (?:morning|week|evening))\b)/i,
    )
    .map((t) => t.trim())
    .filter(Boolean);
  const parts: Part[] = [];
  for (const [i, part] of split.entries()) {
    if (i === 0) {
      const m = part.match(
        /^((?:I|we|she|he|they|you|it|my (?:friend|sister|brother|mother|father|teacher|manager|colleague))\b)\s+(.+)$/i,
      );
      if (m && !/^(?:should|must|could|would|can|need to) say/i.test(m[2]!)) {
        parts.push(
          { name: /^it$/i.test(m[1]!) ? "Subject" : "Who", text: m[1]! },
          { name: "What happens", text: m[2]! },
        );
      } else parts.push({ name: "Main idea", text: part });
    } else {
      const name =
        /^(?:before|after|during|yesterday|tomorrow|today|last|this|at \d|in the (?:morning|evening|afternoon))\b/i.test(
          part,
        )
          ? "When"
          : /^(?:so that|because)\b/i.test(part)
            ? "Why"
            : /^(?:but|although|instead of)\b/i.test(part)
              ? "Contrast"
              : /^(?:in the|into|under|at|to the) (?:park|office|station|table|market|home|school|college|airport|store|bank|cafe|shop|library|hospital|beach)\b/i.test(
                    part,
                  )
                ? "Where"
                : "Detail";
      parts.push({ name, text: part });
    }
  }
  return parts;
}

function Marked({ line, word }: { line: string; word: string }) {
  const i = line.toLowerCase().replace(/’/g, "'").indexOf(word.toLowerCase().replace(/’/g, "'"));
  if (i < 0 || !word) return <>{line}</>;
  return (
    <>
      {line.slice(0, i)}
      <mark>{line.slice(i, i + word.length)}</mark>
      {line.slice(i + word.length)}
    </>
  );
}

function Changes({ before, after }: { before: string; after: string }) {
  const left = before.split(" "),
    right = after.split(" ");
  const diff = (line: string[], other: string[]) =>
    line.map((word, i) => (
      <span key={i}>
        {i ? " " : ""}
        {other.some((w) => w.toLowerCase() === word.toLowerCase()) ? word : <mark>{word}</mark>}
      </span>
    ));
  return (
    <div className="lp-change">
      <div>
        <small>Before</small>
        <s>{diff(left, right)}</s>
      </div>
      <ArrowDown size={16} aria-hidden="true" />
      <div>
        <small>Natural English</small>
        <strong>{diff(right, left)}</strong>
      </div>
    </div>
  );
}

type PopupProps = {
  lesson: VisualLesson;
  language: string;
  text: string;
  close: () => void;
  actions?: LiveVisualActions;
  renderScene: (playing: boolean, version: number, clip?: string) => ReactNode;
  sceneAvailable: boolean;
};
export function VisualPopup({ lesson, language, text, close, actions, renderScene, sceneAvailable }: PopupProps) {
  const [version, setVersion] = useState(0);
  const [playing, setPlaying] = useState(
    () => typeof window === "undefined" || !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [quiz, setQuiz] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  const [photoMode, setPhotoMode] = useState(lesson.preferPhoto ?? lesson.picture?.sheet === "places");
  const photo = lesson.picture;
  const mood = photo?.sheet === "feelings";
  const showPhoto = photo && (photoMode || !mood) && !failed;
  const movement = tableMotion(lesson.example);
  const clip = mood && !showPhoto ? "feel-" + photo.id : undefined;
  const link = lesson.link;
  const realCorrection =
    lesson.contrast && !link && !photo && (!sceneAvailable || /\binstead of\b/i.test(text))
      ? lesson.contrast
      : undefined;
  const line = lesson.cartoon && lesson.subject ? lesson.subject : taughtLine(lesson, text);
  const [variant, setVariant] = useState(0);
  const [format, setFormat] = useState<"motion" | "gif" | "picture">(lesson.format ?? "motion");
  const generated =
    !!variant || !!lesson.cartoon || (!sceneAvailable && !photo && !realCorrection && !!(line || lesson.meaning));
  const plan = useCartoonPlan(lesson, realCorrection?.say || line, variant, generated);
  const phrase = realCorrection?.say || line || lesson.title;
  const media = useLessonMedia(lesson, phrase, plan);
  const hasVisual = !!media.item || generated || (!realCorrection && (showPhoto || clip || sceneAvailable));
  const definitionGap =
    plan.focus &&
    !lesson.context &&
    !lesson.link &&
    !realCorrection &&
    lesson.meaning &&
    !lesson.meaning.toLowerCase().includes(plan.focus.toLowerCase()) &&
    lesson.meaning.length < 130
      ? { question: "____ means " + lesson.meaning, answer: plan.focus }
      : undefined;
  const card = generated ? (recallCard(plan) ?? definitionGap) : undefined;
  const remix = () => {
    media.reset();
    setVariant((n) => n + 1);
    setFormat("motion");
    setQuiz(false);
  };
  const still = generated ? format === "picture" : !!showPhoto;
  const sceneVisible = !!hasVisual && (!quiz || (generated && !!card));
  const blank = !link && !realCorrection && !lesson.context && recallExample(lesson);
  const parts = !hasVisual && !link && !realCorrection && line ? phraseParts(line) : [];
  const hindi = language === "Hindi";
  const gloss = hindi ? (link ? "क्योंकि" : photo?.hindi || lesson.word?.hindi) : undefined;
  const title = quiz
    ? "Fill in the blank"
    : link
      ? "Giving a reason"
      : realCorrection
        ? "Say it naturally"
        : movement
          ? movement.direction[0]!.toUpperCase() + movement.direction.slice(1) + " the table"
          : lesson.title === "Learning in context" ||
              lesson.title === "Your sentence" ||
              (lesson.context && !photo && !lesson.cartoon)
            ? "Your sentence"
            : lesson.title;
  const clue = link
    ? "Grammar"
    : realCorrection
      ? "Correction"
      : mood
        ? "Feeling"
        : photo
          ? "Situation"
          : lesson.context
            ? "Sentence"
            : "Expression";
  const offerMotion = media.item ? media.item.type?.startsWith("video/") : !still || (!!link && !generated);
  return (
    <dialog
      open
      aria-modal="false"
      aria-label="Visual explanation"
      className={"lp-box" + (generated ? " ct-box" : "")}
      data-focus={lesson.title}
      data-lesson={clue}
    >
      <header>
        <div className="lp-heading">
          <span className="lp-tag">{clue}</span>
          <h3>{title}</h3>
          {gloss && !quiz && (
            <span className="lp-gloss" lang="hi">
              {gloss}
            </span>
          )}
        </div>
        <button type="button" className="lp-close" aria-label="Close visual" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <div
        key={version}
        className={
          "lp-core" + (sceneVisible ? " lp-side" : "") + (showPhoto && !generated ? " lp-with-photo" : "")
        }
        data-motion={playing ? "play" : "pause"}
      >
        {sceneVisible &&
          (media.item && !quiz ? (
            <LessonMediaView item={media.item} playing={playing} />
          ) : generated ? (
            <CartoonStage
              plan={plan}
              playing={playing}
              version={version}
              format={format}
              change={(next) => {
                setFormat(next);
                if (next !== "picture") setPlaying(true);
              }}
              remix={remix}
              quiz={quiz}
            />
          ) : (
            <div className="lp-view">
              {showPhoto ? (
                <Photo picture={photo!} fail={() => setFailed(true)} />
              ) : (
                renderScene(playing, version, clip)
              )}
            </div>
          ))}
        <div className="lp-copy">
          {quiz && card ? (
            <Recall card={card} />
          ) : quiz && blank ? (
            <p className="lp-sentence">{blank}</p>
          ) : link ? (
            <Reason link={link} hindi={hindi} />
          ) : realCorrection ? (
            <Changes before={realCorrection.avoid} after={realCorrection.say} />
          ) : (
            <>
              {!lesson.context && lesson.meaning && lesson.meaning !== line && lesson.meaning !== gloss && (
                <p className="lp-meaning">{lesson.meaning}</p>
              )}
              {movement && !generated && (
                <p className="lp-meaning">
                  {
                    (
                      {
                        under: "Below the table top.",
                        over: "From one side to the other, above the table.",
                        on: "Resting on the surface.",
                        onto: "Moving up to the surface.",
                        beside: "Next to the table.",
                      } as Record<string, string>
                    )[movement.direction]
                  }
                </p>
              )}
              {parts.length > 1 ? (
                <div className="lp-parts" aria-label={line}>
                  {parts.slice(0, 6).map((part, i) => (
                    <div key={i} style={{ animationDelay: i * 0.26 + "s" }}>
                      <small>{part.name}</small>
                      <strong>
                        {i === 5
                          ? parts
                              .slice(5)
                              .map((p) => p.text)
                              .join(" ")
                          : part.text}
                      </strong>
                    </div>
                  ))}
                </div>
              ) : (
                line && (
                  <p className="lp-sentence">
                    <Marked line={line} word={movement?.direction || lesson.title} />
                  </p>
                )
              )}
              {mood && !generated && <p className="lp-cue">{photo.alt}</p>}
              {!generated &&
                !parts.length &&
                !photo &&
                !lesson.context &&
                lesson.memoryTip &&
                lesson.memoryTip !== line &&
                !lesson.word && <p className="lp-tip">{lesson.memoryTip}</p>}
            </>
          )}
          {!quiz && phrase && media.controls}
        </div>
      </div>
      <footer>
        {!generated && !quiz && (
          <button type="button" aria-label="New cartoon" onClick={remix}>
            <Shuffle size={14} />
            Cartoon
          </button>
        )}
        {mood && !generated && !quiz && !failed && (
          <button
            type="button"
            onClick={() => {
              setPhotoMode(!showPhoto);
              setVersion((n) => n + 1);
            }}
          >
            {showPhoto ? <Film size={14} /> : <Image size={14} />}
            {showPhoto ? "GIF" : "Photo"}
          </button>
        )}
        {variant > 0 && !quiz && (photo || sceneAvailable || realCorrection) && !lesson.cartoon && (
          <button type="button" onClick={() => setVariant(0)}>
            Original
          </button>
        )}
        {offerMotion && !quiz && (
          <>
            <button
              type="button"
              aria-label="Replay"
              title="Replay"
              onClick={() => {
                setVersion((n) => n + 1);
                setPlaying(true);
              }}
            >
              <RotateCcw size={14} />
              <span>Replay</span>
            </button>
            <button
              type="button"
              aria-label={playing ? "Pause animation" : "Play animation"}
              title={playing ? "Pause animation" : "Play animation"}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
            </button>
          </>
        )}
        {!quiz && actions?.onSpeakSlow && (
          <button
            type="button"
            aria-label="Hear slowly"
            title="Hear slowly"
            onClick={() => actions.onSpeakSlow?.(phrase)}
          >
            <Volume2 size={14} />
            <span>Hear slowly</span>
          </button>
        )}
        {(blank || card) && (
          <button type="button" onClick={() => setQuiz((q) => !q)}>
            {quiz ? "Show answer" : "Quiz"}
          </button>
        )}
        {!quiz && actions?.onRemembered && (
          <button
            type="button"
            title={saved ? "Saved" : "Remember this"}
            aria-label={saved ? "Saved" : "Remember this"}
            disabled={saved}
            onClick={() => {
              setSaved(true);
              actions.onRemembered?.(lesson);
            }}
          >
            {saved ? <Check size={14} /> : <BookmarkCheck size={14} />}
          </button>
        )}
        {!quiz && actions?.onTryPhrase && (
          <button
            type="button"
            className="lp-try"
            onClick={() => actions.onTryPhrase?.(link ? link.result + " because " : phrase)}
          >
            Try it
          </button>
        )}
      </footer>
    </dialog>
  );
}
