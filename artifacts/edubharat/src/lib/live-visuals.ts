import { WORD_MAP, type WordPowerEntry } from "./word-power";

export type Scene = "bus" | "rain" | "summit" | "talk" | "night" | "calendar" | "fork" | "boat" | "bridge" | "onto" | "emotion" | "oblivious" | "definition";
export type VisualLesson = {
  title: string;
  meaning: string;
  example: string;
  scene: Scene;
  word?: WordPowerEntry;
};
export type ConversationTurn = { role: "user" | "ai"; text: string; visual?: VisualLesson };

type Lesson = [RegExp, Scene, string, string, string];
// A scene illustrates the actual sense of the phrase, never a random noun from the example.
const lessons: Lesson[] = [
  [/\boblivious\b/i, "oblivious", "Oblivious", "Not noticing or being aware of what is happening around you.", "Wearing headphones, she was oblivious to her ringing phone."],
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
  [/\b(?:break|broke|breaking|broken) the ice\b/i, "talk", "Break the ice", "Help people feel comfortable when they first meet.", "I asked about the music to break the ice."],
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

const vocabulary: Record<string, Scene> = {
  presentation: "talk", colleague: "talk", responsibility: "talk", opportunity: "fork",
  destination: "bus", punctual: "calendar", schedule: "calendar", promotion: "summit",
  motivated: "summit", challenge: "summit", professional: "talk", reliable: "bus",
};

export function activityLesson(title: string, content: string): VisualLesson {
  const text = content.replace(/\s+/g," ").trim().slice(0,1600);
  return { title: title.trim().slice(0,100) || "Learning in context", meaning: text, example: "", scene:"definition" };
}

export function lessonForReply(reply: string, student = ""): VisualLesson | undefined {
  const text = reply.replace(/’/g, "'").replace(/\s+/g, " ").trim();
  if (!text || /\b(?:i (?:missed|didn't catch) (?:that|the end)|what you mean by|say (?:that|it) (?:again|once more)|finish (?:just )?(?:your|the) (?:thought|last part))\b/i.test(text)) return;
  const definition = text.match(/(?:^|[.!?]\s+)(?:the (?:word|phrase|idiom) )?["“‘']?([a-z][a-z'-]*(?: [a-z][a-z'-]*){0,7})["”']?\s+(?:means|refers to|is (?:an idiom|a phrase) (?:for|meaning))\s+/i);
  const named = text.match(/\b(?:the (?:single )?(?:word|phrase|idiom)|(?:word|phrase|idiom) to practise is)\s+["“‘']?([a-z][a-z'-]*(?: [a-z][a-z'-]*){0,4})["”']?(?=[.,!?;:]|\s+(?:means|sounds|is|in Hindi|in English|again)\b|$)/i);
  const quoted = text.match(/\b(?:try saying|use the phrase|repeat after me|practise the phrase|practice the phrase)\s*[:,-]?\s*["“]([^"”]{2,80})["”]/i);
  const target = (definition?.[1] || named?.[1] || quoted?.[1])?.trim().toLowerCase();
  if (target && isBasicVisualTarget(target)) return;
  const teaching = /\b(?:means|refers to|idiom|phrasal verb|try saying|you (?:can|could) say|instead of|for example|more natural way|a better way|use the phrase|past tense|simple past|irregular verb|neither|either|role.play|imagine|notice the (?:single )?word|the (?:word|phrase)|repeat after me|practise the phrase|practice the phrase)\b/i.test(text);
  const requested = /\b(?:meaning|mean|explain|define|show me|what is|how (?:do|can) i say)\b|मतलब|अर्थ/i.test(student);
  const contextual = /\b(?:imagine (?:you|we|a|that)|suppose (?:you|we|that)|let's (?:role.play|pretend|act out|tell a story)|you are at|here is a situation|role.play|picture yourself|in this scenario|for instance|instead of .{4,80}(?:say|use)|compare .{4,90}(?:with|and)|story:|in a real situation)\b/i.test(text);
  if (!teaching && !requested && !contextual) return;
  // A simple self-introduction or an unrelated example must not open a card.
  if (!target && /^(?:hi|hello|good morning|my name is|i'm from|what is your name)\b/i.test(text)) return;
  for (const [pattern, scene, title, meaning, example] of lessons) {
    if (!pattern.test(target || text) && !(requested && pattern.test(student) && pattern.test(text))) continue;
    if (!target && !teaching && !pattern.test(student)) continue;
    if (title === "Miss the bus" && /\b(?:chance|opportunity)\b/i.test(text)) continue;
    const word = WORD_MAP.get(title.toLowerCase());
    return { title, scene, meaning, example, word };
  }
  const meaningfulContext = contextual || (requestedVisual(student) && /\b(?:for example|for instance|imagine|means|refers to|picture|consider|suppose|first|then)\b/i.test(text));
  if (!target) return meaningfulContext && text.length >= 65 ? activityLesson("Learning in context", text) : undefined;
  const word = WORD_MAP.get(target);
  const categoryScenes: Record<WordPowerEntry["category"], Scene> = { success: "summit", work: "talk", emotion: "emotion", mind: "fork", social: "talk", travel: "bus", time: "calendar", quality: "talk" };
  const scene = vocabulary[target] ?? (word ? categoryScenes[word.category] : undefined);
  if (word && scene) return { title: word.word, meaning: word.meaning, example: word.example, scene, word };
  // Open vocabulary: animate the teacher's real definition and example even
  // when no curated illustration exists. Never attach an unrelated GIF.
  if (definition && target.length >= 4 && target.split(" ").length <= 5 && !isBasicVisualTarget(target)) {
    const after = text.slice((definition.index ?? 0) + definition[0].length);
    const meaning = after.split(/(?<=[.!?])\s+|\bfor example\b|\be\.g\./i)[0]?.trim().replace(/[.!?]+$/, "");
    const example = after.match(/\b(?:for example|e\.g\.)[,:]?\s+([^.!?]+[.!?]?)/i)?.[1]?.trim() ?? "";
    if (meaning && meaning.length >= 8 && meaning.length <= 250) {
      return { title: target.charAt(0).toUpperCase() + target.slice(1), meaning, example, scene: "definition" };
    }
  }
  return meaningfulContext && text.length >= 65 ? activityLesson("Learning in context", text) : undefined;
}

export function requestedVisual(text: string): boolean {
  return /\b(?:gifs?|animations?|animated (?:scene|example|visual)|visual explanation|show (?:me )?(?:a |an )?(?:picture|scene|illustration))\b|एनिमेशन|चित्र|जीआईएफ/i.test(text);
}

export function resolveRequestedLesson(student: string, history: ConversationTurn[]): VisualLesson | undefined {
  const meaningRequest = /\b(?:meaning of|what (?:does|is)|define|explain)\s+["']?([a-z][a-z'-]{3,})\b/i.exec(student);
  const explicit = requestedVisual(student);
  if (!explicit && !meaningRequest) return;
  // A named word in the latest question wins over older conversation context.
  const named = meaningRequest?.[1];
  if (named && !/^(?:this|that|with|what|your|these|those|does|mean|using|please)$/i.test(named)) {
    const match = lessons.find(([pattern]) => pattern.test(named));
    if (match && !isBasicVisualTarget(named)) {
      const [, scene, title, meaning, example] = match;
      return { title, meaning, example, scene, word: WORD_MAP.get(title.toLowerCase()) };
    }
    // Do not return an unrelated older visual for a new word.
    if (!explicit || !/\b(?:this|that|it)\b/i.test(student)) return;
  }
  if (!explicit) return;
  for (const turn of [...history].reverse().slice(0, 6)) {
    if (turn.role !== "ai") continue;
    const visual = turn.visual ?? lessonForReply(turn.text, "explain");
    if (visual) return visual;
  }
}

export function teacherTurn(text: string, live: boolean, student = ""): ConversationTurn {
  return { role: "ai", text, visual: live ? lessonForReply(text, student) : undefined };
}
