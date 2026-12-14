import { useEffect, useRef, useState } from "react";
import {
  Apple, ArrowRight, Award, Bike, BookOpen, Brain, BriefcaseBusiness, BusFront, CalendarDays, Car, Cat, CircleHelp,
  Coffee, Dog, Droplets, Flower2, Footprints, Gift, House, Leaf, Moon, Phone, Plane, ShoppingBag,
  Snowflake, TrainFront, TreeDeciduous, Utensils, Waves,
  Cloud, Frown, Globe2, GraduationCap, Handshake, Heart, ImagePlay, IndianRupee, Lightbulb,
  Luggage, MapPin, MessageCircle, MessagesSquare, Mic, Mountain, Palette, PencilLine,
  Presentation, ShieldCheck, Smile, Sparkles, Star, Sun, Target, Ticket, Trophy, Users, X,
  type LucideIcon,
} from "lucide-react";
import type { ConversationTurn, VisualLesson } from "@/lib/live-visuals";
import "./live-visual.css";

const pictures: Record<string, LucideIcon> = {
  confident: Award, opportunity: Sparkles, goal: Target, effort: Mountain, challenge: Mountain,
  fluent: Mic, interview: MessagesSquare, experience: BriefcaseBusiness, salary: IndianRupee,
  manager: Users, deadline: CalendarDays, meeting: Users, presentation: Presentation, colleague: Users,
  responsibility: ShieldCheck, promotion: Trophy, nervous: Frown, excited: Sparkles, proud: Trophy,
  comfortable: Smile, motivated: Target, grateful: Heart, confused: CircleHelp, brave: ShieldCheck,
  understand: Lightbulb, remember: Brain, practice: PencilLine, mistake: PencilLine, knowledge: BookOpen,
  learn: GraduationCap, idea: Lightbulb, decide: Brain, polite: Handshake, opinion: MessageCircle,
  discuss: MessagesSquare, apologize: Heart, promise: Handshake, ticket: Ticket, luggage: Luggage,
  abroad: Globe2, schedule: CalendarDays, immediately: ArrowRight, excellent: Star, honest: ShieldCheck,
  creative: Palette, professional: BriefcaseBusiness, reliable: ShieldCheck, important: Star,
  useful: Lightbulb, interesting: BookOpen, boring: Frown, simple: Lightbulb, "how much…?": ShoppingBag,
  tree: TreeDeciduous, leaf: Leaf, nature: TreeDeciduous, plant: Leaf, flower: Flower2, garden: Flower2,
  fruit: Apple, apple: Apple, hungry: Utensils, food: Utensils, eat: Utensils, lunch: Utensils, dinner: Utensils,
  walk: Footprints, walking: Footprints, run: Footprints, steps: Footprints, step: Footprints,
  cat: Cat, dog: Dog, pet: Dog, car: Car, bus: BusFront, train: TrainFront, plane: Plane,
  flight: Plane, airplane: Plane, fly: Plane, bicycle: Bike, bike: Bike, house: House, home: House,
  school: GraduationCap, student: GraduationCap, friend: Users, friends: Users, family: Users,
  book: BookOpen, read: BookOpen, reading: BookOpen, write: PencilLine, writing: PencilLine,
  call: Phone, phone: Phone, shop: ShoppingBag, bag: ShoppingBag, gift: Gift, money: IndianRupee,
  lake: Waves, ocean: Waves, river: Waves, sea: Waves, water: Droplets, drink: Coffee, tea: Coffee, coffee: Coffee, cup: Coffee, cold: Snowflake,
  hot: Sun, sunny: Sun, day: Sun, sleep: Moon, sleepy: Moon, night: Moon, happy: Smile,
  sad: Frown, smile: Smile, love: Heart, kind: Heart, kindness: Heart, work: BriefcaseBusiness,
};

function Box({ x }: { x: number }) {
  return <g transform={`translate(${x} 48)`}>
    <rect width="34" height="32" rx="4" fill="#0f9486" />
    <path d="M2 1h30l-5 7H7z" fill="#51cabb" />
    <path d="M14 0h6v14l-3-2-3 2" fill="#ffe3a6" />
  </g>;
}

function Ball({ x, y, motion }: { x: number; y: number; motion: string }) {
  return <g transform={`translate(${x} ${y})`}>
    <g className={`lv-motion lv-${motion}`}>
      <circle r="10" fill="#de4c19" />
      <circle cy="-1.5" r="9" fill="#ff802f" />
      <path d="M-6 -3q1 -3 5 -4" fill="none" stroke="#ffdf97" strokeWidth="3" />
    </g>
  </g>;
}

function Artwork({ lesson }: { lesson: VisualLesson }) {
  const { scene, title } = lesson;
  switch (scene) {
    case "over":
    case "under":
    case "between":
    case "into":
      return <>
        <ellipse cx="64" cy="81" rx="59" ry="5" fill="#bae4d9" />
        {scene === "over" && <>
          <Box x={47} />
          <path d="M13 70Q64 -29 115 70" fill="none" stroke="#298f87" strokeDasharray="3 5" strokeWidth="2" />
          <Ball x={64} y={21} motion="over" />
        </>}
        {scene === "under" && <>
          <path d="M30 43v34m68 0V43" stroke="#875037" strokeWidth="8" />
          <rect x="17" y="30" width="94" height="14" rx="5" fill="#b57242" />
          <Ball x={64} y={70} motion="slide" />
        </>}
        {scene === "between" && <><Box x={8} /><Box x={86} /><Ball x={64} y={70} motion="drop" /></>}
        {scene === "into" && <>
          <path d="M35 50l8-14h42l8 14" fill="#116861" />
          <Ball x={64} y={44} motion="drop" />
          <path d="M35 50h58v26q0 5-5 5H40q-5 0-5-5z" fill="#0f9486" />
          <path d="M35 50h58l11 14H24" fill="#5bc9b8" />
        </>}
      </>;
    case "across":
      return <>
        <path d="M0 76q16-8 32 0t32 0t32 0t32 0v24H0" fill="#61c1e6" />
        <path d="M0 53h128v32h-16C105 54 23 54 16 85H0" fill="#a26343" />
        <path d="M13 25h100m-7-6 7 6-7 6" stroke="#128478" strokeWidth="3" fill="none" />
        <Ball x={64} y={42} motion="across" />
      </>;
    case "request":
      return <>
        <ellipse cx="62" cy="81" rx="49" ry="7" fill="#afddd1" />
        <path d="M87 47h11c16 0 9 23-12 19" fill="none" stroke="#0f766e" strokeWidth="7" />
        <path d="M29 43h62q0 37-31 37T29 43" fill="#119888" />
        <ellipse cx="60" cy="44" rx="31" ry="8" fill="white" />
        <ellipse cx="60" cy="45" rx="26" ry="5" fill="#a76035" />
        <path d="M40 56q2 7 8 11" stroke="#75d4bf" strokeWidth="4" fill="none" />
        <path className="lv-motion lv-steam" d="M49 33c7-8-6-9 1-17m10 15c8-8-7-10 1-20m10 22c7-8-6-9 1-17" fill="none" stroke="#399c93" strokeWidth="3" />
        <MessageCircle x="88" y="8" size="27" fill="#fb8236" stroke="#fb8236" />
        <path d="M95 21h13" stroke="white" strokeWidth="3" strokeDasharray="0.1 6" />
      </>;
    case "rain":
      return <>
        <Cloud x="18" y="-7" size="50" fill="#488eb7" stroke="none" />
        <Cloud x="51" y="-3" size="46" fill="#488eb7" stroke="none" />
        <path className="lv-motion lv-rain" d="M15 32l-7 25m21-25-14 55m30-55L32 81m26-47L47 73m28-38L65 75m26-42L77 91m28-58L92 84m25-45-12 47" stroke="#279add" strokeDasharray="5 8" strokeWidth="3" />
        <path d="M68 42v39q0 15-12 4" fill="none" stroke="currentColor" strokeWidth="4" />
        <path d="M29 70a40 30 0 0 1 78 0q-13-9-26 0-13-9-26 0-13-9-26 0" fill="#f77636" />
        <path d="M55 70q0-18 13-30 13 12 13 30-13-9-26 0" fill="#ffbf5a" />
      </>;
    case "clock":
      return <>
        <circle cx="64" cy="50" r="37" fill="white" stroke="#158577" strokeWidth="5" />
        <path d="M64 20v4m0 52v4M34 50h4m52 0h4" stroke="#77bbae" strokeWidth="4" />
        <path d="M64 50H45" stroke="currentColor" strokeWidth="6" />
        <path className="lv-motion lv-clock" d="M64 50V25" stroke="#ed6a25" strokeWidth="4" />
        <circle cx="64" cy="50" r="4" fill="currentColor" />
      </>;
    case "later":
      return <>
        {["Mon","Fri"].map((day, i) => <g key={day} transform={`translate(${i ? 80 : 5} 27)`}>
          <rect width="43" height="46" rx="6" fill="white" stroke="#90c5be" />
          <path d="M0 13V6Q0 0 6 0h31q6 0 6 6v7" fill={i ? "#ed6a25" : "#148579"} />
          <path d="M12 -3v8m19-8v8" stroke="currentColor" strokeWidth="4" />
          <text x="21.5" y="34" fontSize="14" fontWeight="800" textAnchor="middle" fill="currentColor">{day}</text>
        </g>)}
        <g className="lv-motion lv-next"><ArrowRight x="51" y="40" size="26" strokeWidth={3} /></g>
      </>;
    case "future":
    case "daily":
    case "past": {
      const index = scene === "past" ? 0 : scene === "daily" ? 1 : 2;
      return <>
        <path d="M16 45h96" stroke="#68b9ae" strokeWidth="4" />
        {(scene === "daily" ? ["Mon","Tue","Wed"] : ["Past","Now","Next"]).map((label,i) =>
          <g key={label} transform={`translate(${20 + i*44} 45)`}>
            <circle r="6" fill="#117c72" />
            <text y="26" fontSize="13" fontWeight="700" textAnchor="middle" fill="currentColor">{label}</text>
          </g>)}
        <g transform={`translate(${20 + index*44} 45)`}><circle className={`lv-motion lv-${scene}`} r="10" fill="#f77828" stroke="white" strokeWidth="2" /></g>
      </>;
    }
    case "journey":
    case "place":
    case "sunrise":
      return <>
        <g className={scene === "sunrise" ? "lv-motion lv-sun" : ""}>
          <Sun x={scene === "sunrise" ? 38 : 9} y="10" size={scene === "sunrise" ? 52 : 32} stroke="#eb8a29" fill="#ffbf45" />
        </g>
        <path d="M0 62q31-35 71-3l57-28v69H0" fill="#6cccaa" />
        <path d="M0 64q47 25 76-3t52-6v45H0" fill="#108577" />
        {scene === "place" && <g className="lv-motion lv-drop"><MapPin x="42" y="23" size="50" stroke="white" fill="#ea672e" /></g>}
        {scene === "journey" && <>
          <path d="M0 80h128" stroke="#ddf6ed" strokeWidth="3" strokeDasharray="12 8" />
          <g className="lv-motion lv-bus"><BusFront x="37" y="23" size="57" fill="#ffc464" strokeWidth={1.5} /></g>
        </>}
      </>;
    case "progress":
      return <>
        <path d="M15 82V67h26V54h26V40h24V25h22v57" fill="#18a08f" />
        <path className="lv-motion lv-rise" d="M18 52l25-22 13 4L81 12m-13 0h13v13" fill="none" stroke="#ee6d24" strokeWidth="5" />
      </>;
    case "talk":
      return <>
        <MessageCircle x="13" y="9" size="61" fill="#0e9485" stroke="white" strokeWidth={1} />
        <path d="M33 38h22" stroke="white" strokeDasharray="0.1 10" strokeWidth="5" />
        <g className="lv-motion lv-reply">
          <g transform="translate(116 35) scale(-1 1)"><MessageCircle size="53" fill="#f47730" stroke="white" strokeWidth={1} /></g>
          <path d="M80 60h20" stroke="white" strokeDasharray="0.1 9" strokeWidth="5" />
        </g>
      </>;
    default: {
      // Use a concrete object in the teacher's example for new vocabulary when possible.
      const cues = [title.toLowerCase(), ...(lesson.example?.toLowerCase().match(/[a-z]+/g) ?? [])];
      const cue = cues.find(word => Object.hasOwn(pictures, word));
      const Icon = (cue && pictures[cue]) || BookOpen;
      return <>
        <circle cx="64" cy="50" r="39" fill="white" />
        <Icon x="37" y="24" size="54" stroke="#0d766d" fill="#bdf0e0" strokeWidth={1.6} />
        <g className="lv-motion lv-reply"><Sparkles x="85" y="11" size="24" stroke="#d97122" fill="#ffcb68" /></g>
      </>;
    }
  }
}

type OpenVisual = { lesson: VisualLesson; automatic: boolean };

// The lesson stays attached to its transcript turn. Only the open card is temporary.
export function useLiveVisuals(latest: ConversationTurn | undefined, live: boolean, paused: boolean, speaking: boolean, language: string) {
  const [open, setOpen] = useState<OpenVisual | null>(null);
  const previous = useRef<ConversationTurn | undefined>(undefined);
  useEffect(() => {
    const changed = previous.current !== latest;
    previous.current = latest;
    if (!live || paused || speaking) setOpen(null);
    else if (changed) setOpen(latest?.visual ? { lesson: latest.visual, automatic: true } : null);
  }, [latest, live, paused, speaking]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("keydown", dismiss);
    const timer = open.automatic ? window.setTimeout(() => setOpen(null), 12000) : undefined;
    return () => {
      document.removeEventListener("keydown", dismiss);
      window.clearTimeout(timer);
    };
  }, [open]);

  return (turn: ConversationTurn) => {
    const lesson = turn.visual;
    if (!lesson) return null;
    const expanded = open?.lesson === lesson;
    return (
      <div className="w-full min-w-0 max-w-xl text-left">
        <button type="button" aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 underline underline-offset-2 hover:text-teal-950 py-1.5"
          onClick={() => setOpen(expanded ? null : { lesson, automatic: false })}>
          <ImagePlay size={16} aria-hidden="true" />
          {expanded ? "Hide visual" : `View visual · ${lesson.title}`}
        </button>
        {expanded && (
          <div key={lesson.title} role="region" aria-label="Visual explanation" aria-live="polite"
            className="lv-card relative grid items-center gap-3 rounded-2xl border border-teal-200 bg-white p-2.5 shadow-sm">
            <svg aria-hidden="true" viewBox="0 0 128 100" strokeLinecap="round" strokeLinejoin="round"
              className="w-full rounded-xl bg-gradient-to-br from-amber-50 to-teal-100 text-slate-800">
              <Artwork lesson={lesson} />
            </svg>
            <div className="min-w-0 text-[13px] sm:text-sm leading-snug text-slate-700">
              <h3 className="pr-6 font-extrabold text-teal-900 text-sm sm:text-base">{lesson.title}</h3>
              <p>{lesson.meaning}</p>
              {language === "Hindi" && lesson.word && <p lang="hi" className="font-semibold text-teal-800">{lesson.word.hindi}</p>}
              {lesson.example && <p className="mt-1 font-semibold text-slate-900">{lesson.example}</p>}
            </div>
            <button type="button" aria-label="Close visual" onClick={() => setOpen(null)}
              className="absolute right-0 top-0 rounded-full p-2 text-slate-500 hover:bg-slate-100">
              <X size={17} />
            </button>
          </div>
        )}
      </div>
    );
  };
}
