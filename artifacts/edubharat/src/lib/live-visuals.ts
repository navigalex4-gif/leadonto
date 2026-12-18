import { WORD_MAP, type WordPowerEntry } from "./word-power";

export type Scene = "bus" | "rain" | "summit" | "talk" | "night" | "calendar" | "fork" | "boat" | "bridge" | "onto" | "emotion" | "oblivious" | "definition";
export type VisualLesson = {
  title: string;
  meaning: string;
  example: string;
  scene: Scene;
  word?: WordPowerEntry;
  context?: boolean;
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

export function requestedVisual(text: string): boolean {
  return /\b(?:gifs?|animations?|animate|animated (?:scene|example|visual|story)|visuali[sz]e|visually|visual (?:explanation|example)|show (?:me )?(?:a |an )?(?:picture|scene|visual|illustration))\b|एनिमेशन|चित्र|जीआईएफ/i.test(text);
}

export function resolveRequestedLesson(student: string, history: ConversationTurn[]): VisualLesson | undefined {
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
  const match = lessons.find(([pattern]) => {
    const hit = pattern.exec(subject);
    return hit && (hit[0].length === subject.length || (explicit && !/\b(?:instead of|rather than|not)\b/i.test(subject)));
  });
  if (match) {
    const [, scene, title, meaning, example] = match;
    return enrichLesson({ title, meaning, example, scene, word: WORD_MAP.get(title.toLowerCase()) }, question);
  }
  const entry = WORD_MAP.get(subject.toLowerCase());
  if (entry && !isBasicVisualTarget(subject)) return lessonForReply(entry.word + " means " + entry.meaning);
  if (!explicit) return;

  const remaining = question.toLowerCase()
    .replace(/\b(?:can|could|would|you|please|i|me|my|a|an|the|and|or|with|using|in|as|of|for|to|want|like|see|have|give|use|that|it|this|one|last|previous|same|word|phrase|expression|sentence|example|again|explain|show|play|replay|send|gifs?|animations?|animated|animate|visuals?|visually|visuali[sz]e|picture|scene|illustration|explanation)\b/g, "")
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
  return { role: "ai", text, visual: live ? lessonForReply(text, student) : undefined };
}
