import { requestedCartoon, instantWord } from "./cartoon-script";
import { addReason, clarification, findPicture, focusLesson, pictureRequest, reasonLesson, type LessonPicture, type ReasonLink } from "./conversation-focus";
import { WORD_MAP, type WordPowerEntry } from "./word-power";

export type Scene = "bus" | "rain" | "summit" | "talk" | "night" | "calendar" | "fork" | "boat" | "bridge" | "onto" | "emotion" | "oblivious" | "definition";
export type VisualLesson = {
  title: string;
  meaning: string;
  example: string;
  scene: Scene;
  word?: WordPowerEntry;
  context?: boolean;
  cartoon?: boolean;
  format?: "gif" | "picture" | "motion";
  render?: "video" | "picture";
  take?: number;
  subject?: string;
  picture?: LessonPicture;
  preferPhoto?: boolean;
  link?: ReasonLink;
  memoryTip?: string;
  contrast?: { avoid: string; say: string };
};
export type ConversationTurn = { role: "user" | "ai"; text: string; visual?: VisualLesson };

type LessonExtras = {
  memoryTip: string;
  contrast?: { avoid: string; say: string };
};

const LESSON_EXTRAS: Record<string, LessonExtras> = {
  "Under the weather": {
    memoryTip: "Picture dark grey clouds right over your head — feeling slightly sick or low.",
    contrast: { avoid: "I am under the weather rain", say: "I'm feeling a bit under the weather today." },
  },
  "A piece of cake": {
    memoryTip: "As effortless as eating one sweet slice of cake.",
  },
  "Call it a day": {
    memoryTip: "Close your laptop at evening and call the workday complete.",
  },
  "On time or in time": {
    memoryTip: "ON time = right on the scheduled clock dot · IN time = safety buffer before too late.",
    contrast: { avoid: "Train arrived in time at 9:00", say: "Train left on time; we arrived in time to catch it." },
  },
  "Borrow or lend": {
    memoryTip: "Borrow = Bring TO me · Lend = Leave FROM me.",
    contrast: { avoid: "Please borrow me your pen", say: "Could you lend me your pen? / Can I borrow your pen?" },
  },
  "Oblivious": {
    memoryTip: "Headphones ON, phone ringing loudly beside you — completely unaware!",
  },
  "Neither … nor": {
    memoryTip: "N pairs with N: Neither A nor B (never mix 'neither' with 'or').",
    contrast: { avoid: "Neither Raj or Priya came", say: "Neither Raj nor Priya came." },
  },
  "Either … or": {
    memoryTip: "Two roads at a fork: pick Either Option 1 OR Option 2.",
  },
  "Past tense": {
    memoryTip: "When time is finished (yesterday / last night), step back to the past verb form.",
    contrast: { avoid: "Yesterday I go to office", say: "Yesterday I went to the office." },
  },
  "Future plans": {
    memoryTip: "Use 'going to' for plans already in your mind; 'will' for decisions right now.",
  },
  "Polite requests": {
    memoryTip: "Lead with 'Could you please…' or 'Would you mind…' — instant warmth.",
    contrast: { avoid: "Send me the report fast", say: "Could you please share the report when you're ready?" },
  },
  "I'm on it": {
    memoryTip: "'Onto' = movement onto a surface · 'I'm on it' = I'm handling that task right now!",
    contrast: { avoid: "Don't worry, I'm onto it", say: "Don't worry, I'm on it right now." },
  },
  "Onto": {
    memoryTip: "Watch the parcel jump up and land ONTO the top of a surface.",
    contrast: { avoid: "I will take care onto it", say: "She stepped onto the bus. / I'm on it!" },
  },
  "Onto something": {
    memoryTip: "Picking up clues that lead to a bright new idea or answer.",
  },
  "Miss the bus": {
    memoryTip: "Reaching the stop a moment after the bus pulls away (also used for missing a chance).",
  },
  "Running late": {
    memoryTip: "Chasing the clock — still on your way, behind schedule.",
    contrast: { avoid: "I am coming late always", say: "I'm running 10 minutes late — please start ahead." },
  },
  "Commute": {
    memoryTip: "Your daily two-way travel between home and office/college.",
  },
  "A downpour": {
    memoryTip: "Water pouring DOWN fast from dark clouds — heavy rain!",
  },
  "Burn the midnight oil": {
    memoryTip: "Staying awake past midnight beside a study lamp to finish important work.",
  },
  "Break the ice": {
    memoryTip: "Saying a warm first line that melts awkward silence between strangers.",
  },
  "Postpone": {
    memoryTip: "Push the calendar sticky-note from Monday to Friday ('put off').",
    contrast: { avoid: "Postpone it to tomorrow itself", say: "Let's postpone the call until Friday." },
  },
  "Deadline": {
    memoryTip: "The red finish line on the calendar — finish before time runs out!",
  },
  "Go the extra mile": {
    memoryTip: "Walking one step beyond what is expected to delight someone.",
  },
  "At a crossroads": {
    memoryTip: "Standing where one road splits in two — time to choose your direction.",
  },
  "In the same boat": {
    memoryTip: "Floating together in one boat facing the exact same challenge.",
  },
  "Bridge the gap": {
    memoryTip: "Building a bridge so two distant sides connect easily.",
  },
  "Overwhelmed": {
    memoryTip: "Too many waves at once — take one calm step at a time.",
  },
  "Relieved": {
    memoryTip: "Dark clouds clearing into sunlight once a worry is over.",
  },
};

function enrichLesson(lesson: VisualLesson, reply = ""): VisualLesson {
  const extras = LESSON_EXTRAS[lesson.title];
  let contrast = lesson.contrast ?? extras?.contrast;
  if (!contrast && reply) {
    const m = reply.match(/\binstead of\s+["“‘']?([^"”’.,!?]{4,60})["”’']?(?:[,;]?\s*(?:try|you can|say|use)\s+["“‘']?([^"”’.!?]{4,70})["”’']?)/i);
    if (m?.[1] && m?.[2]) {
      contrast = { avoid: m[1].trim().replace(/\x27$/, ""), say: m[2].trim().replace(/\x27$/, "") };
    }
  }
  const memoryTip = lesson.memoryTip
    ?? extras?.memoryTip
    ?? lesson.word?.example
    ?? (lesson.title === "Learning in context"
      ? "Read the scene, say the key line aloud once, and use it in your next reply."
      : undefined);
  return { ...lesson, ...(memoryTip ? { memoryTip } : {}), ...(contrast ? { contrast } : {}) };
}

type Lesson = [RegExp, Scene, string, string, string];
// A scene illustrates the actual sense of the phrase, never a random noun from the example.
const lessons: Lesson[] = [
  [/\b(?:under the weather)\b/i, "definition", "Under the weather", "Feeling a little ill.", "I’m feeling under the weather, so I’ll stay home today."],
  [/\b(?:a piece of cake)\b/i, "definition", "A piece of cake", "Something very easy to do.", "After all that practice, the test was a piece of cake."],
  [/\b(?:call it a day)\b/i, "night", "Call it a day", "Stop working for today.", "We’ve finished the report. Let’s call it a day."],
  [/\b(?:on time|in time) (?:versus|vs\.?|and|or) (?:in time|on time)\b/i, "definition", "On time or in time", "On time means at the planned time. In time means early enough.", "The train left on time. We arrived just in time to catch it."],
  [/\b(?:borrow (?:versus|vs\.?|and|or) lend|lend (?:versus|vs\.?|and|or) borrow)\b/i, "definition", "Borrow or lend", "You borrow a book and give it back later. You lend a book and get it back later.", "Can I borrow your book? Yes, I can lend it to you."],
  [/\boblivious\b/i, "oblivious", "Oblivious", "Not noticing what’s happening around you.", "Wearing headphones, she was oblivious to her ringing phone."],
  [/\b(?:neither\b.{0,65}\bnor|neither nor)\b/i, "fork", "Neither … nor", "Join two alternatives that are both negative.", "Neither the bus nor the train was on time."],
  [/\b(?:either\b.{0,65}\bor|either or)\b/i, "fork", "Either … or", "Offer a choice between two alternatives.", "We can either take the bus or walk."],
  [/\b(?:past tense|simple past|past[- ]tense|irregular verbs?)\b/i, "calendar", "Past tense", "Describe an action that happened before now. Use the correct past form.", "Yesterday I went to work. This morning I ate breakfast."],
  [/\b(?:future tense|future plans|going to for plans)\b/i, "calendar", "Future plans", "Use going to or will to talk about a future action.", "I’m going to prepare for my interview tomorrow."],
  [/\b(?:polite requests?)\b/i, "talk", "Polite requests", "Use could you or would you to make a respectful request.", "Could you please show me the way to the station?"],
  [/\b(?:customer complaint|wrong (?:order|dish)|refund request)\b/i, "talk", "Handling a complaint", "Explain the issue calmly and ask for a solution.", "I ordered something different. Could you help me with this?"],
  [/\b(?:put yourself in someone.s shoes)\b/i, "emotion", "Put yourself in someone’s shoes", "Try to understand another person's experience or feelings.", "Put yourself in the customer's shoes before you respond."],
  [/\b(?:i['’]m on it|i am on it|we['’]re on it)\b/i, "talk", "I'm on it", "I will take care of the task now.", "Can you send the report? I’m on it."],
  [/\b(?:onto something|on to something)\b/i, "fork", "Onto something", "Beginning to discover a useful idea or solution.", "I think we’re onto something."],
  [/\bonto\b/i, "onto", "Onto", "Movement to a position on a surface. For taking responsibility for a task, say “I’m on it”, not “I’m onto it”.", "She stepped onto the platform."],
  [/\b(?:overwhelmed|overwhelm)\b/i, "emotion", "Overwhelmed", "Feeling that you have too much to manage.", "I felt overwhelmed on my first day at work."],
  [/\b(?:relieved|relief)\b/i, "emotion", "Relieved", "Feeling less worried because something has improved.", "I felt relieved when the interview ended."],
  [/\b(?:take it easy|take a breather)\b/i, "boat", "Take a breather", "Have a short rest before continuing.", "We took a breather after a long meeting."],
  [/\b(?:discuss(?:ed|ing)? about|revert back|good name)\b/i, "talk", "Natural workplace phrasing", "Say “discuss the project” (no about), “get back to you” (instead of revert back), and “May I know your name?”.", "Let's discuss the plan cleanly and get back to you today."],
  [/\b(?:look forward to|looking forward to)\b/i, "calendar", "Look forward to + -ing", "Use a noun or -ing verb after look forward to.", "I look forward to meeting you tomorrow."],
  [/\b(?:resilien(?:t|ce)|bounce back)\b/i, "summit", "Resilience", "The ability to recover after something difficult.", "She showed resilience by training again after a setback."],
  [/\b(?:serene|tranquill?ity|tranquil)\b/i, "boat", "Serene", "Calm and peaceful.", "The lake looked serene at sunrise."],
  [/\b(?:see eye to eye)\b/i, "talk", "See eye to eye", "Agree with someone about something.", "We don’t see eye to eye on the budget."],
  [/\b(?:miss(?:ed|ing)? the bus)\b/i, "bus", "Miss the bus", "Arrive after the bus has left.", "I missed the bus by a minute."],
  [/\b(?:run(?:ning)?|ran) late\b/i, "bus", "Running late", "Be behind schedule.", "I’m running late. Please start without me."],
  [/\bcommut(?:e|ing)\b/i, "bus", "Commute", "Travel regularly between home and work or college.", "My morning commute takes forty minutes."],
  [/\b(?:rain(?:ing|s|ed)? cats and dogs|pouring down|downpour|torrential rain)\b/i, "rain", "A downpour", "Very heavy rain. People also say “It’s raining cats and dogs.”", "We waited for the downpour to stop."],
  [/\b(?:weather(?:ed|ing)? the storm)\b/i, "rain", "Weather the storm", "Get through a difficult period.", "Our savings helped us weather the storm."],
  [/\b(?:burn(?:ed|ing)?|burnt) the midnight oil\b/i, "night", "Burn the midnight oil", "Stay up late working or studying.", "I burned the midnight oil before my exam."],
  [/\b(?:pull(?:ed|ing)? an all[- ]nighter)\b/i, "night", "Pull an all-nighter", "Stay awake all night to get something done.", "We pulled an all-nighter to finish the report."],
  [/\b(?:break|broke|breaking|broken) the ice\b/i, "talk", "Break the ice", "Help people feel comfortable when they first meet.", "I told a joke to break the ice."],
  [/\bcolleagues?\b/i, "talk", "Colleague", "Someone you work with.", "I met a new colleague at work today."],
  [/\b(?:on the same page)\b/i, "talk", "On the same page", "Share the same understanding.", "Let’s check we’re on the same page before we start."],
  [/\b(?:bring|brought|bringing) up (?:a |the |an )?(?:topic|issue|subject|concern|idea)\b/i, "talk", "Bring up", "Start talking about a subject.", "She brought up the issue at lunch."],
  [/\b(?:put(?:ting)? (?:it |the meeting )?off|postpon(?:e|es|ing|ed))\b/i, "calendar", "Postpone", "Move a plan to a later time.", "We put off the meeting until Friday."],
  [/\bdeadline\b/i, "calendar", "Deadline", "The last time or date for finishing something.", "Friday is the deadline. I’ll submit it on Thursday."],
  [/\b(?:go|goes|went|going|gone) the extra mile\b/i, "summit", "Go the extra mile", "Do more than people expect.", "She went the extra mile and delivered the order herself."],
  [/\b(?:uphill battle|uphill struggle)\b/i, "summit", "An uphill battle", "Something that takes a lot of effort.", "Getting our first client was an uphill battle."],
  [/\b(?:perseverance|persevere|persevered)\b/i, "summit", "Perseverance", "Continuing even when progress is difficult.", "It took perseverance to reach the summit."],
  [/\b(?:at a crossroads|at a crossroad)\b/i, "fork", "At a crossroads", "At a point where you must make an important choice.", "After graduation I was at a crossroads."],
  [/\b(?:weigh(?:ing|ed)? (?:up )?(?:the |my |your |our )?options|weigh the pros and cons)\b/i, "fork", "Weigh your options", "Compare choices before deciding.", "I weighed my options before accepting the offer."],
  [/\b(?:in the same boat)\b/i, "boat", "In the same boat", "Facing the same problem as someone else.", "We’re in the same boat. Our flight was cancelled too."],
  [/\b(?:smooth sailing|plain sailing)\b/i, "boat", "Smooth sailing", "Progress with few difficulties.", "Once the permit arrived, it was smooth sailing."],
  [/\b(?:bridge|bridging|bridged) the gap\b/i, "bridge", "Bridge the gap", "Connect two things that are far apart.", "An internship can bridge the gap between college and work."],
  [/\b(?:cross|crossing) that bridge when (?:we|i|you) (?:come|get) to it\b/i, "bridge", "Cross that bridge later", "Deal with a problem only when it actually happens.", "If we run out of space, we’ll cross that bridge when we come to it."],
];

// Common greetings, introductions and elementary words never need an illustration.
export function isBasicVisualTarget(text: string) {
  const normalized = text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  return /^(?:hello|hi|hey|good morning|good afternoon|good evening|good night|thank you|thanks|sorry|please|yes|no|name|my name|my name is(?: .*)?|what is your name|where are you from|i am(?: a)? (?:student|teacher|fine|happy|from .+)|im(?: a)? (?:student|teacher|fine|happy|from .+)|how are you|i live in .+|water|food|school|home|book|pen|friend|family|student|teacher|learn|remember|understand|simple|daily|important|useful|happy|sad|eat|drink|go|come|work|good|bad|introduce|greet)$/.test(normalized);
}

export function tableMotion(text: string) {
  const match = text.match(/\b((?:the |a )?(?:small |red |little )?ball) ((?:is )?(?:rolling|bouncing|moving)|rolls?|rolled|bounces?|bounced|is|moves?|moved) (under|over|onto|on|beside) (a|the) table\b/i);
  if (!match) return;
  const noun = match[1]!.toLowerCase().replace(/^ball$/, "the ball");
  const verb = match[2]!.toLowerCase().replace(/^(rolling|bouncing|moving)$/, "is $1");
  const direction = match[3]!.toLowerCase();
  return { direction, sentence: noun[0]!.toUpperCase() + noun.slice(1) + " " + verb + " " + direction + " " + match[4]!.toLowerCase() + " table." };
}

function askedTerm(student: string) {
  const match = student.trim().match(/(?:what does (.+?) mean|(?:meaning of|define|explain|animation of|gif of) (.+?))[?.!]*$/i);
  const term = (match?.[1] ?? match?.[2] ?? "").replace(/^(?:the )?(?:word|phrase|idiom) /i, "").replace(/^["“‘']|["”’']$/g, "").trim().toLowerCase();
  if (!/^[a-z][a-z'-]*(?: [a-z][a-z'-]*){0,4}$/.test(term) || /^(?:this|that|it|again|how|why|what|the difference|more|in |my |your )\b|\b(?:with|using|please|hindi|english)\b/i.test(term)) return;
  return term;
}

export function activityLesson(title: string, content: string): VisualLesson {
  const text = content.replace(/\s+/g, " ").trim().slice(0, 1600);
  return { title: title.trim().slice(0, 100) || "Learning in context", meaning: text, example: "", scene: "definition", context: true };
}

export function lessonForReply(reply: string, student = ""): VisualLesson | undefined {
  const text = reply.replace(/’/g, "'").replace(/\s+/g, " ").trim();
  const visualRequest = requestedVisual(student);
  if (!text || /\b(?:which (?:word|phrase|expression|sentence)|could you spell|i(?:'m| am) (?:not sure|unsure) (?:what|which)|i (?:missed|didn't catch) (?:that|the end)|what you mean by|say (?:that|it) (?:again|once more)|finish (?:just )?(?:your|the) (?:thought|last part))\b/i.test(text)) return;
  const definition = text.match(/(?:^|[.!?]\s+)(?:the (?:word|phrase|idiom) )?["“‘']?([a-z][a-z'-]*(?: [a-z][a-z'-]*){0,7})["”']?\s+(?:means|refers to|is (?:an idiom|a phrase) (?:for|meaning))\s+/i);
  const named = text.match(/\b(?:the (?:single )?(?:word|phrase|idiom)|(?:word|phrase|idiom) to practise is)\s+["“‘']?([a-z][a-z'-]*(?: [a-z][a-z'-]*){0,4})["”']?(?=[.,!?;:]|\s+(?:means|sounds|is|in Hindi|in English|again)\b|$)/i);
  const quoted = text.match(/\b(?:try saying|use the phrase|repeat after me|practise the phrase|practice the phrase)\s*[:,-]?\s*["“]([^"”]{2,80})["”]/i);
  const subject = askedTerm(student);
  const defined = definition?.[1]?.trim().toLowerCase();
  const target = (defined && !/^(?:it|this|that|the word|this word|the phrase)$/.test(defined)
    ? defined : subject || named?.[1] || quoted?.[1])?.trim().toLowerCase();
  if (!visualRequest && target && isBasicVisualTarget(target)) return;
  const teaching = /\b(?:means|refers to|idiom|phrasal verb|try saying|you (?:can|could) say|instead of|for example|more natural way|a better way|use the phrase|past tense|simple past|irregular verb|neither|either|role.play|imagine|notice the (?:single )?word|the (?:word|phrase)|repeat after me|practise the phrase|practice the phrase)\b/i.test(text);
  const requested = /\b(?:meaning|mean|explain|define|show me|what is|how (?:do|can) i say)\b|मतलब|अर्थ/i.test(student);
  const contextual = /\b(?:imagine|suppose|let's (?:pretend|act out|tell a story)|you(?: are|'re) (?:at|in) (?:an? |the )?|here(?: is|'s) (?:a |the )?(?:situation|scenario|story)|role[ -]?play|picture (?:this|yourself|your|a)|in this scenario|for instance|instead of .{4,80}(?:say|use)|compare .{4,90}(?:with|and)|in a real situation)\b/i.test(text);
  const scenarioRequest = /\b(?:role[ -]?play|tell (?:me |us )?(?:a |another )?story|another example|give me an example|explain (?:it|that) more simply)\b/i.test(student);
  if (!subject && !teaching && !requested && !contextual && !visualRequest && !scenarioRequest) return;
  if (!target && !visualRequest && /^(?:hi|hello|good morning|my name is|i'm from|what is your name)\b/i.test(text)) return;
  const motion = tableMotion(text);
  if (motion) return { ...activityLesson("Where is the ball?", motion.sentence), example: motion.sentence };
  for (const [pattern, scene, title, meaning, example] of lessons) {
    if (!pattern.test(target || text)) continue;
    if (!target && !teaching && !pattern.test(student) && !visualRequest) continue;
    if (title === "Miss the bus" && /\b(?:chance|opportunity)\b/i.test(text)) continue;
    const word = WORD_MAP.get(title.toLowerCase());
    // Teach the example the learner actually heard, when it uses this expression.
    const heard = text.match(/\bfor example[,:]?\s+([^.!?]+[.!?]?)/i)?.[1];
    return enrichLesson({ title, scene, meaning, example: heard && pattern.test(heard) ? heard : example, word }, text);
  }
  const illustrated = (visualRequest && text.length >= 8)
    || (text.length >= 28 && (contextual || scenarioRequest || /\b(?:try saying|for example|instead of|you (?:can|could) say|a better way)\b/i.test(text)));
  const context = illustrated || subject ? enrichLesson({
    ...activityLesson(subject ? subject[0]!.toUpperCase() + subject.slice(1) : "Learning in context", text),
    example: quoted?.[1] || text.match(/(?:for example|try saying)[,:]?\s+["“]?([^"”!?]+[.!?]?)/i)?.[1] || text.split(/(?<=[.!?])\s+/).find(line => !line.endsWith("?")) || "",
  }, text) : undefined;
  if (!target) return context;
  const word = WORD_MAP.get(target);
  if (word) {
    const heard = text.match(/\bfor example[,:]?\s+([^.!?]+[.!?]?)/i)?.[1];
    return enrichLesson({ title: word.word, meaning: word.meaning, example: heard?.toLowerCase().includes(target) ? heard : word.example, scene: "definition", word }, text);
  }
  // Open vocabulary: animate the teacher's real definition and example even
  // when no curated illustration exists. Never attach an unrelated GIF.
  if (definition && target.length >= 2 && target.split(" ").length <= 5 && !isBasicVisualTarget(target)) {
    const after = text.slice((definition.index ?? 0) + definition[0].length);
    const meaning = after.split(/(?<=[.!?])\s+|\bfor example\b|\be\.g\./i)[0]?.trim().replace(/[.!?]+$/, "");
    const example = after.match(/\b(?:for example|e\.g\.)[,:]?\s+([^.!?]+[.!?]?)/i)?.[1]?.trim() ?? "";
    if (meaning && meaning.length >= 8 && meaning.length <= 250) {
      return enrichLesson({ title: target.charAt(0).toUpperCase() + target.slice(1), meaning, example, scene: "definition" }, text);
    }
  }
  return context;
}

// Only correct common voice transcription substitutions in explicit visual commands.
export function spokenVisualRequest(text: string) {
  if (!/\b(?:show|play|display|give|explain|teach)\b|दिखा|समझा/iu.test(text)) return text;
  return text.replace(/\b(?:gift|jiff|jeef) (?=(?:of|on|for|about) (?:(?:a |an )?(?:nervous|happy|sad|angry|excited|confused|relieved|tired|surprised)|break (?:the|that) (?:eyes|ice)|oblivious|miss the bus|commute|downpour)\b)/gi, "GIF ")
    .replace(/\b(gif|animation|visual) (?:of|on|for|about) break (?:the|that) (?:ice|eyes)\b/gi, "$1 of break the ice");
}

export function requestedVisual(text: string): boolean {
  return /\b(?:videos?|cartoons?|comics?|illustrate|gifs?|animations?|(?:show|see|display|give|send|find|need|want|use|using|with) (?:me |us )?(?:an? |the |that |this )?(?:pictures?|photos?|pics?|images?)|(?:picture|photo|pic|image) (?:of|for)|animate|animated (?:scene|example|visual|story)|visuali[sz]e|visually|visual (?:explanation|example)|show (?:me )?(?:a |an )?(?:picture|scene|visual|illustration))\b|फ़?ोटो|तस्वीर|इमेज|एनिमेशन|एनीमेशन|चित्र|जीआईएफ|जी आई एफ|जिफ़?|गिफ़?|विज़ुअल|कार्टून/i.test(text);
}

export function resolveRequestedLesson(student: string, history: ConversationTurn[]): VisualLesson | undefined {
  student = spokenVisualRequest(student);
  const explicit = requestedVisual(student);
  const question = student.replace(/’/g, "'").replace(/\s+/g, " ").trim();
  const asksMeaning = /\b(?:meaning of|what does .+ mean|what is|define|explain)\b|मतलब|अर्थ/i.test(question);
  if (!explicit && !asksMeaning) return;
  if (explicit) {
    const motion = tableMotion(question);
    if (motion) return { ...activityLesson("Where is the ball?", motion.sentence), example: motion.sentence };
  }

  // Match the entire expression first. Only a request without a new subject can refer back.
  const subject = question
    .replace(/^.*?\b(?:meaning of|what does|what is(?: the meaning of)?|define|explain|(?:gifs?|animations?|picture|illustration|visual) (?:of|for|about|showing))\s+/i, "")
    .replace(/^(?:the )?(?:word|idiom|phrase)\s+/i, "")
    .replace(/\s+(?:with|using|in) (?:an? )?(?:gif|animation|picture|illustration|visual)\b.*$/i, "")
    .replace(/\s+in (?:hindi|english|bengali|tamil|telugu|kannada|malayalam|marathi|punjabi|gujarati|odia|assamese|urdu)(?: please)?[?.!]*$/i, "")
    .replace(/\s+(?:mean|please)[?.!]*$/i, "")
    .replace(/^["'“‘]+|["'”’?.!]+$/g, "").trim();
  if (/^(?:because|the word because)$/i.test(subject) || /^(?:show me |a |an |please )*(?:gif|animation|picture|image) (?:of|for) because[?.!]*$/i.test(question)) {
    const recent=history.slice(-3).findLast(t=>t.role==="user" && !requestedVisual(t.text));
    return addReason(recent?.text ?? "");
  }
  if (explicit && /\bbecause\b/i.test(subject)) {
    const actual = reasonLesson(subject);
    if (actual) return actual;
  }
  const match = lessons.find(([pattern]) => {
    const hit = pattern.exec(subject);
    return hit && (hit[0].length === subject.length || (explicit && !/\b(?:instead of|rather than|not)\b/i.test(subject)));
  });
  if (match) {
    const [, scene, title, meaning, example] = match;
    return enrichLesson({ title, meaning, example, scene, word: WORD_MAP.get(title.toLowerCase()) }, question);
  }
  const photo = pictureRequest(question);
  if (photo) return photo;
  const entry = WORD_MAP.get(subject.toLowerCase());
  if (entry && !isBasicVisualTarget(subject)) return lessonForReply(entry.word + " means " + entry.meaning);
  if (!explicit) return;

  const remaining = question.toLowerCase()
    .replace(/\b(?:can|could|would|you|please|i|me|my|a|an|the|and|or|with|using|in|as|of|for|to|want|like|see|have|give|use|that|it|this|one|last|previous|same|word|phrase|expression|sentence|example|again|explain|show|play|replay|send|gifs?|photos?|images?|pics?|pictures?|animations?|animated|animate|visuals?|visually|visuali[sz]e|picture|scene|illustration|explanation)\b/g, "")
    .replace(/(?:एनिमेशन|चित्र|जीआईएफ|दिखाओ|दिखाइए|इसका|इसे|मुझे|फिर से)/gu, "");
  if (/[\p{L}\p{N}]/u.test(remaining)) return;
  const last = [...history].reverse().find(turn => turn.role === "ai");
  if (!last) return;
  return last.visual ?? lessonForReply(last.text, "show a visual");
}

// Each new situation deserves its own scene, even if the generic heading is unchanged.
export function sameVisual(a: VisualLesson | undefined, b: VisualLesson) {
  return a?.scene === b.scene && a.title === b.title && a.meaning === b.meaning && a.example === b.example;
}

export function recallExample(lesson: VisualLesson) {
  if (!lesson.example) return;
  if (lesson.title === "Borrow or lend") return "Can I ____ your book? Yes, I can ____ it to you.";
  if (lesson.title === "On time or in time") return "The train left ____. We arrived just ____ to catch it.";
  const target = (lesson.word?.word ?? lesson.title).toLowerCase().replace(/’/g, "'");
  const at = lesson.example.toLowerCase().replace(/’/g, "'").indexOf(target);
  if (at < 0 || /[a-z]/i.test(lesson.example[at - 1] ?? "") || /[a-z]/i.test(lesson.example[at + target.length] ?? "")) return;
  return lesson.example.slice(0, at) + "____" + lesson.example.slice(at + target.length);
}

export function teacherTurn(text: string, live: boolean, student = ""): ConversationTurn {
  return { role: "ai", text, visual: live ? visualForConversation(text, student) : undefined };
}

// Use the line the teacher actually spoke, even when it follows a Hindi explanation.
export function visualForConversation(reply: string, student: string): VisualLesson | undefined {
  const text = reply.trim();
  if (!text || clarification(text)) return;
  // A teacher's follow-up is not a worked example, even after a Hindi lead-in.
  // Keep quoted demonstrations, corrections, scenarios and explicit requests.
  const followUp = !requestedVisual(student) && !/(?:[“"]|instead of|for example|try saying|you (?:can|could) say|means|imagine|role.play|उदाहरण|जैसे|कहिए|बोलिए)/iu.test(text);
  const taught = followUp ? text.replace(/(?:^|(?<=[.!?।]))\s*[^.!?।]*\?\s*$/u,"").trim() : text;
  const lesson = taught ? teacherExample(taught, student) : undefined;
  if (lesson?.contrast && /\binstead of\b/i.test(text)) return lesson;
  if (tableMotion(text) || (lesson && lesson.scene !== "definition" && lesson.scene !== "emotion" &&
      /\b(?:means|refers to|idiom|phrase|break the ice)\b/i.test(text))) return lesson;
  const focus = focusLesson(taught, student);
  if (focus) return focus;
  if (lesson?.title==="Colleague" || (!lesson && /\bcolleagues?\b/i.test(student))) {
    const stated = [reply,student].find(s=>/^(?:we|i|my|our|her|his|they|he|she|a)\b[^?!।.]{0,112}\bcolleagues?\b[^?!।.]{0,66}\.?$/i.test(s.trim()) && !/\b(?:means|explain|visual|picture|photo|gif|please show|definition)\b/i.test(s));
    if (stated) return {title:"Colleague",scene:"talk",meaning:"Someone you work with.",example:stated.trim()};
  }
  // Coaching directions by themselves are not learner examples.
  if (lesson?.context && /^(?:try adding|give me (?:another|one more)|add (?:a|one|another)|think of a time|let.s practi[cs]e)\b/i.test(text)
      && !/(?:[“"]\w|for example|try saying|you (?:can|could) say)/i.test(text)) return;
  if (lesson && !lesson.context) {
    const pic = findPicture(lesson.title);
    if (pic) return { ...lesson, picture:pic.picture };
  }
  return lesson;
}

function teacherExample(reply: string, student: string): VisualLesson | undefined {
  const text = reply.trim();
  if (!text || /(?:could you (?:say|repeat)|didn't catch|couldn't hear|आवाज़ साफ़ नहीं|कौन सा शब्द|एक बार फिर कहें)/iu.test(text)) return;
  const example = text.match(/(?:^|[।!?]\s*|[,:]\s*|(?:बोलिए|कहें|बोलें|उदाहरण|जैसे|ऐसे|कहिए)\s*)["“]?([A-Za-z][A-Za-z ’'’,\-]{5,}[.!?])/u)?.[1]?.trim();
  if (example && /[\u0900-\u0d7f\u0600-\u06ff]/u.test(text) && !isBasicVisualTarget(example)) {
    const lesson = lessonForReply(example, "show a visual");
    if (lesson) return { ...lesson, example };
  }
  const lesson = lessonForReply(reply, student);
  if (lesson) return lesson;
  if (isBasicVisualTarget(text) || /^(?:hi|hey|hello|good morning|what is your name)\b/i.test(text)) return;
  // A real conversational example can arrive without a definition or "for example" cue.
  if (text.length >= 12 && /\b(?:missed the bus|commut(?:e|ed|ing)|break the ice|burned the midnight oil|raining cats and dogs|rolled under|ball (?:is )?rolling|downpour|oblivious|at a crossroads)\b/i.test(text)) {
    const contextual = lessonForReply(text, "show a visual");
    if (contextual) return { ...contextual, example: example || contextual.example };
  }
  if (/(?:उदाहरण|अंग्रेज़?ी में|ऐसे (?:बोल|कह)|इसे कह|कल्पना कीजिए|मान लीजिए|जैसे कि|\b(?:try this|say this|try adding|you might say|repeat this|let’s practise|let's practise|think of a time)\b)/iu.test(text))
    return { ...activityLesson("Learning in context", text), example: example ?? "" };
  return undefined;
}

const hindiScenes: [RegExp, string, string][] = [
  [/बस (?:छूट|निकल)|बस मिस/u, "Miss the bus", "मेरी बस छूट गई।"],
  [/(?:तेज़?|भारी|मूसलाधार) बारिश|ज़?ोर से बारिश/u, "A downpour", "बहुत तेज़ बारिश हो रही है।"],
  [/सहकर्मी/u, "Colleague", "साथ काम करने वाला व्यक्ति।"],
  [/बातचीत शुरू|बात शुरू|झिझक (?:दूर|तोड़)|ब्रेक द आइस/u, "Break the ice", "पहली मुलाकात में झिझक दूर करके बातचीत शुरू करना।"],
  [/ख़?बर नहीं|बेख़?बर|ऑब्लिवियस/u, "Oblivious", "आसपास क्या हो रहा है, इसका ध्यान न होना।"],
  [/आना जाना|आना[\-–]जाना|रोज़? का सफ़?र/u, "Commute", "रोज़ घर से काम या कॉलेज तक का सफ़र।"],
  [/टालना|टाल दिया|पोस्टपोन/u, "Postpone", "किसी काम को बाद की तारीख तक टालना।"],
  [/हार न मान|लगातार कोशिश/u, "Perseverance", "मुश्किलों के बावजूद कोशिश करते रहना।"],
  [/देर रात तक पढ़/u, "Burn the midnight oil", "देर रात तक पढ़ाई या काम करना।"],
  [/उधार (?:दे|ले)/u, "Borrow or lend", "उधार लेना यानी borrow और देना यानी lend।"],
  [/समय पर|वक़्त पर/u, "On time or in time", "तय समय पर यानी on time और समय रहते यानी in time।"],
];

function shortLesson(title: string, meaning: string, example: string, scene: Scene): ConversationTurn {
  return { role: "ai", text: meaning + " " + example, visual: { title, meaning, example, scene } };
}

// Keep the next practice turn on the example the learner actually supplied.
function followExample(student:string,last?:ConversationTurn):ConversationTurn|undefined {
  if (!last?.visual || /\?|\b(?:explain|show|illustrate|translate|correct|why|meaning|mean|gif|animation|visual)\b/i.test(student)) return;
  const text=student.trim();
  if (last.visual.title==="Break the ice") {
    const meeting=text.match(/^I (?:just |recently )?(?:met|spoke to|talked to|introduced myself to) (?:my|a|the|our) ((?:new )?(?:colleague|neighbou?r|co-?worker|classmate|teammate|manager|client|roommate|teacher|friend))\b(?: (?:at|in|on|from|this|last|earlier|today|yesterday)\b[^.!?]{0,55})?[.!]?$/i);
    if (meeting && !/\b(?:but|because|and|when|who|that)\b/i.test(text)) {
      const person=meeting[1]!.toLowerCase();
      const question="How did you break the ice with your "+person+"?";
      const visual: VisualLesson = /colleague/.test(person)
        ? {title:"Colleague",scene:"talk",meaning:"Someone you work with.",example:text}
        : {...last.visual,example:question};
      return {role:"ai",text:question,visual};
    }
  }
  if (last.visual.link) {
    const visual=reasonLesson(text);
    const pair=visual?.link;
    if (pair && pair.reason.split(/\s+/).length>1 && text.length<=165 && !/\b(?:instead of|I (?:don't|do not) understand)\b/i.test(text)) {
      const next = /^I (?:stayed|was) (?:at )?home$/i.test(pair.result) ? "What did you do at home?"
        : /^I (?:was|arrived) late\b/i.test(pair.result) ? "What did you say when you arrived?"
        : /\b(?:learning|practising|practicing|studying) English\b/i.test(pair.result) ? "Where do you use English the most?"
        : pair.initial ? "How would you say it with the reason at the end?" : "Can you put the reason first, starting with because?";
      return {role:"ai",text:"“"+pair.reason+"” gives the reason. "+next,visual};
    }
  }
  return undefined;
}

// Short requests to continue are valid turns. Keep the current lesson in focus.
export function quickLesson(student: string, language: string, history: ConversationTurn[]): ConversationTurn | undefined {
  const last = history.findLast(turn => turn.role === "ai");
  const direct=requestedCartoon(student,history);
  if(direct)return direct;
  const instant=instantWord(student,/\bin hindi\b/i.test(student)?"Hindi":/\bin english\b/i.test(student)?"English":language);
  if(instant)return instant;
  const followUp = followExample(student,last);
  if (followUp) return followUp;
  if (language !== "Hindi") return;
  const line = student.trim().replace(/[.,?!।॥…]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
  const asksReason = /^(?:(?:what does (?:the word )?because mean|(?:what is (?:the )?)?meaning of because|define because|explain because|show (?:me )?(?:an? )?(?:gif|picture|photo|animation|visual) (?:of|for) because)(?: in hindi)?|because का (?:मतलब|अर्थ)(?: क्या है| बताओ| बताइए)?)$/iu.test(line.replace(/["“”'‘’]/g,""));
  if (asksReason) {
    const recent = history.slice(-3).findLast(t=>t.role==="user" && !requestedVisual(t.text));
    const visual = addReason(recent?.text ?? "");
    return { role:"ai", text:"वजह बताने के लिए because लगाइए। " + visual.example, visual };
  }
  if (requestedVisual(student) && /\bbecause\b/i.test(line)) {
    const visual = resolveRequestedLesson(student,history);
    if (visual?.link) return { role:"ai", text:"यहाँ because के साथ वजह बताई गई है। " + visual.example, visual };
  }
  if ((requestedVisual(student) || /^(?:what does .+ mean|meaning of|define )|का मतलब/i.test(line)) && !/ (?:in|into) (?!hindi$)[a-z]+$/i.test(line)) {
    const visual = pictureRequest(student);
    if (visual && !/\b(?:break the ice|oblivious|miss the bus|downpour|instead of .+ say)\b/i.test(line))
      return {role:"ai", text:visual.title + "। " + visual.picture!.hindi + "। " + visual.example, visual};
  }
  const prompt = /^(?:(?:अरे|अरे यार|अब|तो|हाँ|हां|जी|आप|please|arey|arre|are|aray|arrey|haan|han|ji) )*(?:बोल|बोलो|बोलिए|बोलिये|बताओ|बताइए|सुनाओ|आगे बोलो|आगे बताओ|बोल ना|bolo|bol|bollo|batao|boliye|go ahead|continue)(?: (?:सर|मैम|मैडम|न|ना|भी|जी|sir|maam|madam|please))*$/iu.test(line);
  const yes = /^(?:जी|जी हाँ|जी हां|जी जी|हाँ जी|हां जी|हाँ|हां|हां हां|जी सर|जी मैम|ठीक है|ji|ji haan|jee|jee haan|haan ji|haan|han ji|हां सर)$/iu.test(line)
    || (!!last?.visual && /^(?:yeah|yes|yes please|sure|go on|okay|ok)$/iu.test(line));
  const replay = /^(?:मुझे |वो |वही |इसका |फिर से |एक बार और |दोबारा )*(?:जिफ़?|गिफ़?|जीआईएफ|जी आई एफ|एनिमेशन|एनीमेशन|चित्र|gif|animation)(?: (?:फिर से|दिखाओ|दिखाइए|चलाओ|दिखाना|प्लीज|दोबारा))*$/iu.test(line);
  if (replay && last?.visual) return { ...last, visual: { ...last.visual } };
  if (prompt || yes || replay) {
    const previous = last?.visual;
    const context = last?.text ?? "";
    if (previous?.link) {
      const { result, reason } = previous.link;
      if (!reason) return {role:"ai",text:"इस वाक्य में अपनी वजह जोड़िए। " + result + " because…", visual:previous};
      const cause = reason[0]!.toUpperCase()+reason.slice(1);
      const sentence = previous.link.initial
        ? result + " because " + reason + "."
        : "Because " + (cause.startsWith("I ") ? cause : cause[0]!.toLowerCase()+cause.slice(1)) + ", " + (/^I\b/.test(result) ? result : result[0]!.toLowerCase()+result.slice(1)) + ".";
      return { role:"ai", text:"इसी बात को इस तरह भी कह सकते हैं। " + sentence, visual:reasonLesson(sentence) ?? previous };
    }
    if (/\b(?:because|add(?:ing)? a reason|give a reason)\b|कारण बताइए/iu.test(context)) {
      const visual = reasonLesson(context) ?? addReason(history.slice(-4).findLast(t=>t.role==="user" && !requestedVisual(t.text))?.text ?? "");
      return {role:"ai",text:"वजह बताने के लिए because लगाइए। " + visual.example, visual};
    }
    if (previous?.example && !/^(?:अब आप बोलिए|अब इसे)/.test(last?.text ?? "") && !["Please go ahead", "Yes, please"].includes(previous.title)) {
      return { role: "ai", text: "अब आप बोलिए। " + previous.example, visual: { ...previous } };
    }
    if (prompt || /बोलो|बोल sir|go ahead|please speak/i.test(last?.text ?? "")) {
      if (previous?.title === "Please go ahead") return shortLesson("I’m listening", "आप बताना चाहते हैं कि आप सुन रहे हैं। कहिए।", "Yes, I’m listening.", "talk");
      return shortLesson("Please go ahead", "किसी से विनम्रता से बोलने को कहें।", "Please go ahead. I’m listening.", "talk");
    }
    if (yes && previous?.title === "Yes, please") return shortLesson("No, thank you", "मना करना हो तो कहिए।", "No, thank you.", "talk");
    if (yes && last && !/tea|coffee|चाय|would you like/i.test(last.text)) return;
    if (yes) return shortLesson("Yes, please", "कोई चाय के लिए पूछे तो हाँ ऐसे कहें।", "Yes, please. I’d love some tea.", "talk");
    if (replay) {
      const visual = last && visualForConversation(last.text, "show a visual");
      if (last && visual) return { ...last, visual };
    }
    return;
  }
  // A vocabulary question has its own named subject. Never translate the
  // previous chat line or prompt for a sentence when we know this word.
  if (/^(?:what does .+ mean|what is (?:the )?meaning of .+|meaning of .+|define .+)(?: in hindi)?$/iu.test(line)
    && !/\b(?:in|into) (?!hindi$)[a-z]+$/i.test(line)) {
    const entry = resolveRequestedLesson(student, []);
    const gloss = entry && (hindiScenes.find(([, title]) => title === entry.title)?.[2] ?? entry.word?.hindi);
    if (entry && gloss) {
      const meaning = gloss.replace(/\s*\/\s*/g, " या ").replace(/[।.]+$/, "");
      return { role: "ai", text: entry.title + " का मतलब है " + meaning + "। " + (entry.example ?? ""),
        visual: { ...entry, meaning } };
    }
  }
  if (!/[\u0900-\u097f]/u.test(line) || /(?:नहीं दिखा|मत दिखा|की जगह|के बजाय|मत बताओ)/u.test(line)) return;
  const ask = requestedVisual(line) || /मतलब|अर्थ|कैसे (?:बोल|कह)|समझा|समझाइ|अंग्रेज़?ी में|इंग्लिश में|उदाहरण/u.test(line);
  if (!ask) return;
  for (const [pattern, title, hindi] of hindiScenes) {
    const entry = lessons.find(item => item[2] === title);
    if (!entry || (!pattern.test(line) && !entry[0].test(line))) continue;
    const example = title === "Miss the bus" ? "I missed the bus." : title === "A downpour" ? "It’s pouring down." : entry[4];
    return shortLesson(title, hindi, example, entry[1]);
  }
  const word = line.match(/[a-z]+(?:'[a-z]+)?/gi)?.filter(w => !/^(?:gif|animation|please|visual)$/.test(w));
  const item = word?.length === 1 ? WORD_MAP.get(word[0]!) : undefined;
  if (item?.hindi) return { role: "ai", text: item.word + " का मतलब है " + item.hindi.replace(/\s*\/\s*/g, " या ") + "। " + item.example,
    visual: { title: item.word, word: item, meaning: item.meaning, example: item.example, scene: "definition" } };
  return;
}
