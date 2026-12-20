import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { ImagePlay, Pause, Play, RotateCcw } from "lucide-react";
import { tableMotion, activityLesson, lessonForReply, type ConversationTurn, type VisualLesson } from "@/lib/live-visuals";
import { ContextStoryboard } from "./context-storyboard";
import "./live-visual.css";

// The input and the teacher's words must be usable while the renderer loads.
const VisualPopup = lazy(() => import("./visual-popup").then(m => ({default:m.VisualPopup})));

function Person({ x, y, flip = false, coat = "#ea5636" }: { x: number; y: number; flip?: boolean; coat?: string }) {
  return <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
    <ellipse cy="2" rx="16" ry="3" fill="#142952" opacity=".18"/>
    <path d="M-5-23L-7-1h5m5-21L7-1h5" fill="none" stroke="#19294e" strokeWidth="5"/>
    <path d="M-9-19l1-18q8-8 16 0l2 18z" fill={coat}/>
    <path d="M-7-35l-6 12" stroke={coat} strokeWidth="5"/>
    <g className="lv-wave">
      <path d="M6-34l9 3 5-10" stroke={coat} strokeWidth="5" fill="none"/>
      <circle cx="21" cy="-42" r="3" fill="#b9613a"/>
    </g>
    <circle cy="-46" r="9" fill="#cf7448"/>
    <path d="M-7-39C-20-55 6-64 10-50Q2-52-3-46L-5-39Z" fill="#1e2541"/>
    <circle cx="5" cy="-46" r="1.3" fill="#291e35"/>
    <path d="M3-42q2 2 4 0" fill="none" stroke="#fff2de" strokeWidth="1.5"/>
  </g>;
}

export function Artwork({ lesson }: { lesson: VisualLesson }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { scene } = lesson;
  const night = scene === "night";
  const rain = scene === "rain";
  const city = rain || scene === "bus" || scene === "talk" || night;
  const water = scene === "boat" || scene === "bridge";
  const [top, bottom] = night ? ["#171848", "#7c66a8"] : rain ? ["#345078", "#b4dfe2"]
    : water ? ["#57b7dc", "#fff0c4"] : ["#ff926d", "#ffe9ac"];
  return <>
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor={top}/><stop offset=".76" stopColor={bottom}/>
      </linearGradient>
    </defs>
    <path d="M0 0H240V136H0Z" fill={`url(#${id})`}/>
    {!rain && <g>
      <circle cx="182" cy="31" r="25" fill="#fff5cf" opacity=".18"/>
      <circle cx="182" cy="31" r="17" fill="#fff5cf"/>
      {night && <circle cx="190" cy="25" r="15" fill="#34305d"/>}
    </g>}
    {night ? Array.from({ length: 22 }, (_, i) => <circle className="lv-glow" key={i}
      cx={(i * 53) % 234} cy={6 + (i * 17) % 49} r={i % 3 === 0 ? 1.6 : .8} fill="#ffedae"/>)
      : <g className="lv-drift" fill={rain ? "#273f66" : "#fff6df"} opacity=".75">
        <path d="M16 33q0-10 11-9a13 13 0 0 1 25 1q16-2 17 8zM128 17q3-7 10-6q6-14 16 0q9-1 11 6z"/>
        <path d="M186 54q0-7 12-8q12-24 26 1q10 0 10 7z"/>
      </g>}
    {city ? <>
      {Array.from({ length: 14 }, (_, i) => {
        const y = 46 + ((i * 23) % 39);
        return <g key={i} transform={`translate(${i * 18 - 3} ${y})`}>
          <rect width="20" height="66" fill={night ? "#1a234a" : i % 2 ? "#5e6c8a" : "#758598"}/>
          {[0, 1, 2, 3, 4, 5].map(w => <rect key={w} x={4 + 7 * (w % 2)} y={6 + 9 * Math.floor(w / 2)} width="4" height="5"
            fill={night && (w + i) % 3 ? "#ffdc83" : "#b9d4df"} opacity=".8"/>)}
        </g>;
      })}
      <path d="M0 90H240V136H0Z" fill={night ? "#121a35" : rain ? "#355b75" : "#364862"}/>
      <path d="M0 90H240" stroke="#eee1cd" strokeWidth="4"/>
    </> : <>
      <path d="M0 60L35 37L65 64L110 24L165 72L212 47L240 73V136H0Z" fill="#7783a1"/>
      <path d="M84 52l26-28 30 33-25-12-8 7-7-8z" fill="#fff5df"/>
      <path d="M0 68Q65 51 140 80T240 65V136H0Z" fill="#1b7b79"/>
      <path d="M0 94Q100 104 240 67V136H0Z" fill={water ? "#0086a6" : "#0c555c"}/>
    </>}
    {scene === "bus" && <>
      <path d="M0 128H240" stroke="#ffeaba" strokeDasharray="23 14" strokeWidth="3"/>
      <path d="M22 52V109" stroke="#172848" strokeWidth="4"/>
      <rect x="6" y="44" width="34" height="16" rx="4" fill="#fff8df"/>
      <text x="23" y="56" textAnchor="middle" fontSize="11" fontWeight="900" fill="#103456">BUS</text>
      <Person x={53} y={110} coat="#f9b727"/>
      <g className="lv-bus">
        <rect x="95" y="62" rx="10" width="128" height="52" fill="#ef503d"/>
        <path d="M95 95H223V103H95Z" fill="#ffdb93"/>
        {[101, 122, 143, 164, 185].map(x => <rect key={x} x={x} y="68" width="18" height="21" rx="3" fill="#223856"/>)}
        <path d="M208 69h14v20h-14z" fill="#a5e3e9"/>
        <circle cx="218" cy="105" r="4" fill="#fff6cf"/>
        {[117, 198].map(x => <g key={x}><circle cx={x} cy="113" r="11" fill="#15213b"/><circle cx={x} cy="113" r="5" fill="#dfdfd4"/></g>)}
      </g>
    </>}
    {rain && <>
      {[26, 87, 149, 211].map(x => <ellipse key={x} cx={x} cy={x % 2 ? 123 : 105} rx="24" ry="4" fill="#8ddfe3" opacity=".6"/>)}
      <Person x={111} y={113} coat="#ff9e29"/>
      <path d="M129 77V32" stroke="#f7eedb" strokeWidth="3"/>
      <path d="M78 51Q118-9 165 51Q142 43 133 53Q117 42 103 53Q90 45 78 51Z" fill="#ff633e"/>
      <path d="M103 53Q120-4 133 53Q117 42 103 53" fill="#ffc033"/>
      <g className="lv-rain" stroke="#d5faff" strokeWidth="1.6" opacity=".8">
        {Array.from({ length: 76 }, (_, i) => <path key={i} d={`M${(i * 73) % 268} ${(i * 31) % 176 - 40}l-4 11`}/>)}
      </g>
    </>}
    {scene === "summit" && <>
      <path d="M0 133L106 65L133 66L240 134V136H0Z" fill="#243754"/>
      <path d="M27 127Q187 114 79 101Q52 96 120 67" stroke="#e2b882" strokeWidth="6" fill="none"/>
      <path d="M127 66V19" stroke="#163658" strokeWidth="3"/>
      <path className="lv-flag" d="M128 18L167 23L128 35Z" fill="#e13a34"/>
      <g className="lv-hike"><g transform="scale(.74)"><Person x={135} y={111} coat="#ffc336"/></g></g>
    </>}
    {scene === "talk" && <>
      <Person x={73} y={112}/><Person x={162} y={112} flip coat="#27baaf"/>
      {[0,1].map(i => <g key={i} className={i ? "lv-reply" : "lv-hello"} transform={`translate(${i ? 133 : 55} ${i ? 22 : 10})`}>
        <rect width="53" height="27" rx="13" fill={i ? "#1c4668" : "#fff"}/>
        <path d={i ? "M22 25l8 8 3-9" : "M14 25l-2 8 13-9"} fill={i ? "#1c4668" : "#fff"}/>
        {[17,27,37].map(x => <circle key={x} cx={x} cy="14" r="3" fill={i ? "#fff" : "#186659"}/>)}
      </g>)}
      <path d="M0 128H240" stroke="#54627d" strokeWidth="10"/>
    </>}
    {night && <>
      <path d="M0 108H240V136H0Z" fill="#ab5b45"/>
      <path d="M54 106L71 67L51 47" stroke="#f39554" strokeWidth="5" fill="none"/>
      <path d="M53 44l24 4-15 24-14-18z" fill="#ed6740"/>
      <path className="lv-glow" d="M77 48L176 109H74L62 72Z" fill="#ffda88" opacity=".52"/>
      <path d="M78 104q17-9 43 3 22-12 43-3l-4-22q-23-2-39 9-20-9-39-9z" fill="#fff4d9"/>
      <path d="M121 91v15m-28-16 19 4m-20 3 18 3m23-6 17-4m-17 10 14-3" stroke="#836764" strokeWidth="2"/>
      <path className="lv-write" d="M137 98l33-43" stroke="#ffc32d" strokeWidth="6"/>
    </>}
    {scene === "calendar" && <>
      {[31,139].map((x,i) => <g key={x} transform={`translate(${x} 38)`}>
        <rect width="70" height="76" rx="9" fill="#fffbeb"/>
        <path d="M0 20V8Q0 0 9 0H61Q70 0 70 8V20Z" fill={i ? "#03826f" : "#e45439"}/>
        <path d="M13 -4V6m44-10V6" strokeWidth="4" stroke="#21304a"/>
        <text x="35" y="15" textAnchor="middle" fontWeight="bold" fill="white" fontSize="12">{i ? "FRI" : "MON"}</text>
        <text x="35" y="61" textAnchor="middle" fontWeight="800" fill="#263751" fontSize="38">{i ? "12" : "8"}</text>
      </g>)}
      <path className="lv-arrow" d="M103 77h29m-11-11 11 11-11 11" fill="none" stroke="#feae2d" strokeWidth="6"/>
    </>}
    {scene === "fork" && <>
      <path d="M94 136L105 100L35 71Q82 76 120 91L217 69L137 101L148 136Z" fill="#f4cb8e"/>
      <path d="M119 96V36" stroke="#402b36" strokeWidth="6"/>
      <path d="M123 39H70L56 49L70 59H123Z" fill="#fff4d9"/>
      <path className="lv-glow" d="M117 63H167L180 73L167 83H117Z" fill="#ffa930"/>
      <path d="M98 49H74l6-5m-6 5 6 5m49 19h33l-6-5m6 5-6 5" stroke="#154457" fill="none" strokeWidth="3"/>
      <Person x={97} y={128} coat="#4e86d6"/>
    </>}
    {water && <g className="lv-drift" stroke="#c2f6ec" opacity=".85" strokeWidth="2">
      {[0,1,2,3,4,5,6,7,8,9].map(i => <path key={i} d={`M${i * 26 - 12} ${106 + i * 11 % 27}h19`}/>)}
    </g>}
    {scene === "boat" && <g className="lv-boat">
      <path d="M67 93H172L152 112H83Z" fill="#853c2d"/><path d="M65 92H171" stroke="#ffd9a2" strokeWidth="6"/>
      <path d="M113 91V23" stroke="#313d53" strokeWidth="3"/>
      <path d="M109 30L76 83H109Z" fill="#fc7243"/><path d="M117 31L163 83H117Z" fill="#fff6da"/>
    </g>}
    {scene === "bridge" && <>
      <path d="M0 77H47V136H0ZM195 77H240V136H195Z" fill="#183f4d"/>
      <path d="M24 80H216M58 107V39M182 107V39M58 40Q119 96 182 40M22 79L58 40M182 40L216 79" fill="none" stroke="#af4938" strokeWidth="5"/>
      <path d="M78 57V80M99 65V80M141 65V80M162 57V80" stroke="#ae4b3f" strokeWidth="2"/>
      <g className="lv-cross"><rect x="106" y="68" width="24" height="10" rx="3" fill="#ffd15d"/><path d="M110 68l4-6h9l4 6" fill="#253453"/></g>
    </>}
  </>;
}


// Capture the GIF poster for paused and reduced-motion views without changing the illustration.
function GifPoster({ src, title, onError }: { src: string; title: string; onError: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      const el = canvas.current;
      const ctx = el?.getContext("2d");
      if (el && ctx) ctx.drawImage(image, 0, 0, el.width, el.height);
      else onError();
    };
    image.onerror = onError;
    image.src = src;
    return () => { image.onload = null; image.onerror = null; };
  }, [src, onError]);
  return <canvas ref={canvas} width={384} height={216} className="block w-full aspect-video object-contain"
    role="img" aria-label={`Illustration of ${title}`} />;
}

function TableMotion({direction, playing, sentence}: {direction: string; playing: boolean; sentence: string}) {
  const [started, setStarted] = useState(playing);
  useEffect(() => { if (playing) setStarted(true); }, [playing]);
  const above = direction === "over";
  const top = direction === "on" || direction === "onto";
  const end = above ? 284 : direction === "beside" ? 76 : 164;
  const height = top ? 67 : 138;
  return <div className="bg-teal-50">
    <svg viewBox="0 0 320 180" role="img" aria-label={sentence} className="block w-full">
      <path fill="#d1e5dd" d="M0 151h320v29H0z"/>
      <path stroke="#885742" strokeWidth="10" d="M106 85v66M222 85v66"/>
      <rect x="91" y="80" width="146" height="12" rx="5" fill="#bd7852"/>
      <path d={above ? "M28 138Q160 -92 284 138" : top ? "M28 138Q60 6 164 67" : "M28 138H"+end} fill="none" strokeDasharray="4 5" stroke="#217c78" strokeWidth="2"/>
      <g style={{transform: "translate("+end+"px,"+height+"px)", animationName: !started ? "none" : above ? "lv-over" : top ? "lv-onto" : "lv-roll", animationDuration: "3.5s", animationIterationCount: "infinite", animationPlayState: playing ? "running" : "paused", ...{ "--lv-end": end+"px" }}}>
        <circle r="13" fill="#e95932"/><path d="M-10 7Q0 -5 10 -7" stroke="#ffde8d" strokeWidth="4" fill="none"/>
      </g>
    </svg>
    <p className="lv-table-line px-3 pb-2 text-sm font-bold text-teal-900">{sentence}</p>
  </div>;
}

const turnClips = new Map([
  ["Please go ahead", "go-ahead"],
  ["I’m listening", "listening"],
  ["Break the ice", "break-ice"],
  ["Colleague", "colleague"],
]);
const exactClips = new Set([...turnClips.keys(), "Miss the bus", "Commute", "A downpour", "Burn the midnight oil", "Pull an all-nighter", "Oblivious", "Onto", "Perseverance", "Serene", "At a crossroads", "Postpone", "Bridge the gap"]);
const preciseStories = new Set(["Yes, please", "No, thank you", "reliable", "opportunity", "confident", "Meticulous", "Under the weather", "A piece of cake", "Call it a day", "Borrow or lend", "On time or in time"]);
function hasScene(lesson:VisualLesson) {
  return !!tableMotion(lesson.example) || exactClips.has(lesson.title) || preciseStories.has(lesson.title)
    || (!!lesson.link && lesson.scene !== "definition");
}

function LessonScene({ lesson, playing, version, clip, popup=false }: { lesson:VisualLesson; playing:boolean;version:number;clip?:string;popup?:boolean }) {
  const [failed,setFailed]=useState(false);
  const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
  const src = base + "/learning-scenes/" + (clip ?? turnClips.get(lesson.title) ?? lesson.scene) + ".gif?v="+version;
  const movement = tableMotion(lesson.example)?.direction;
  const alt = lesson.picture?.alt || (lesson.link ? lesson.link.reason || lesson.link.result : lesson.title);
  const story = !clip && !lesson.link && !exactClips.has(lesson.title);
  if (movement) return <TableMotion direction={movement} playing={playing} sentence={lesson.example} />;
  if (story && (!popup || preciseStories.has(lesson.title))) return <ContextStoryboard lesson={lesson} playing={playing}/>;
  if (failed && clip && lesson.picture) {
    const pic=lesson.picture;
    return <svg className="lp-photo" role="img" aria-label={pic.alt} viewBox={[pic.index%3*418+3,Math.floor(pic.index/3)*418+3,412,412].join(" ")}>
      <image width="1254" height="1254" href={base+"/learning-scenes/"+pic.sheet+".webp"}/>
    </svg>;
  }
  if (failed) return <svg viewBox="0 0 240 136" role="img" aria-label={"Illustration of "+alt}
    className={"block w-full aspect-video "+(playing?"":"lv-still")}><Artwork lesson={lesson}/></svg>;
  if (!playing) return <GifPoster src={src} title={alt} onError={()=>setFailed(true)}/>;
  return <img key={src} src={src} alt={"Animated scene illustrating "+alt} width={clip?320:384} height={clip?200:216}
    className="block w-full object-contain" onError={()=>setFailed(true)} />;
}

export function SceneMedia({ lesson, className = "" }: { lesson: VisualLesson; className?: string }) {
  const [playing, setPlaying] = useState(() => typeof window === "undefined" || !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [version, setVersion] = useState(0);
  return <div className={"min-w-0 "+className}>
    <div className="relative overflow-hidden rounded-xl border border-teal-100 bg-teal-50 shadow-2xs">
      <LessonScene key={version} lesson={lesson} playing={playing} version={version}/>
    </div>
    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
      <button type="button" onClick={() => { setPlaying(true); setVersion(n => n + 1); }}
        className="inline-flex min-h-8 items-center gap-1 rounded-full bg-teal-50 px-2.5 text-xs font-bold text-teal-900 hover:bg-teal-100">
        <RotateCcw size={14} aria-hidden="true" /> Replay
      </button>
      <button type="button" onClick={() => setPlaying(p => !p)}
        className="inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
        {playing ? <Pause size={14} /> : <Play size={14} />}{playing ? "Pause" : "Play"}
      </button>
    </div>
  </div>;
}

// Shared optional visual panel for any completed learning activity.
export function ActivityVisual({title,content}:{title:string;content:string}) {
  const [open,setOpen]=useState(false);
  const lesson=content.length < 220 ? lessonForReply(content) ?? activityLesson(title,content) : activityLesson(title,content);
  if(!content.trim()) return null;
  return <div className="my-2 rounded-xl border border-teal-200 bg-white p-2">
    <button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-bold text-teal-900">
      <ImagePlay size={16}/>{open?"Hide animated example":"Watch animated example"}
    </button>
    {open&&<SceneMedia key={content.slice(0,200)} lesson={lesson}/>}
  </div>;
}

export type LiveVisualActions = {
  onSpeakSlow?: (text: string) => void;
  onTryPhrase?: (text: string) => void;
  onRemembered?: (lesson: VisualLesson) => void;
};

// Use the turn as identity. Replaying an earlier lesson must never open two copies.
export function useLiveVisuals(latest: ConversationTurn | undefined, language: string, actions?: LiveVisualActions) {
  const [open, setOpen] = useState<ConversationTurn | null>(() => latest?.visual ? latest : null);
  useEffect(() => {
    setOpen(latest?.visual ? latest : null);
  }, [latest]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [open]);

  return (turn: ConversationTurn) => {
    if (!turn.visual) return null;
    return (
      <div className="lv-wrap w-full min-w-0 text-left">
        {open === turn ? (
          <Suspense fallback={<span className="text-sm text-slate-700">{turn.visual.example}</span>}>
            <VisualPopup key={turn.text + turn.visual.title} lesson={turn.visual} language={language} text={turn.text}
              close={() => setOpen(null)} actions={actions} sceneAvailable={hasScene(turn.visual)}
              renderScene={(playing, version,clip)=><LessonScene key={version} lesson={turn.visual!} playing={playing} version={version} clip={clip} popup/>}/>
          </Suspense>
        ) : (
          <button type="button" onClick={() => setOpen(turn)}
            className="inline-flex min-h-8 items-center gap-1.5 text-xs font-bold text-teal-800 underline underline-offset-2 hover:text-teal-950">
            <ImagePlay size={16} aria-hidden="true" />
            View visual · {turn.visual.title}
          </button>
        )}
      </div>
    );
  };
}
