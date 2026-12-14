import { WORD_MAP, type WordPowerEntry } from "./word-power";

export type Scene = "over" | "under" | "between" | "into" | "across" | "later" | "clock"
  | "journey" | "rain" | "progress" | "request" | "place" | "past" | "future" | "daily"
  | "talk" | "sunrise" | "vocabulary";

export type VisualLesson = {
  title: string;
  meaning: string;
  example?: string;
  scene: Scene;
  word?: WordPowerEntry;
};

export type ConversationTurn = {
  role: "user" | "ai";
  text: string;
  visual?: VisualLesson;
};

type Pattern = [RegExp, Scene, string, string, string];

// Match whole expressions before individual words. The artwork depicts the short example.
const expressions: Pattern[] = [
  [/\b(?:put (?:it |the meeting )?off|postpon(?:e|es|ing|ed))\b/i, "later", "Postpone", "Move something to a later time.", "We postponed the meeting from Monday to Friday."],
  [/\b(?:raining cats and dogs|pouring rain|heavy rain)\b/i, "rain", "Heavy rain", "A lot of rain falls in a short time.", "It’s raining cats and dogs. Take an umbrella!"],
  [/\bbreak the ice\b/i, "talk", "Break the ice", "Help people feel relaxed when they first meet.", "I told a joke to break the ice."],
  [/\b(?:on time|punctual)\b/i, "clock", "On time", "At the planned time, without being late.", "Class starts at nine. I arrive at nine."],
  [/\bwhat would you like to practi[cs]e\b/i, "request", "I’d like to…", "Use this to say what you want to practise.", "I’d like to practise ordering tea."],
  [/\b(?:would you like to|i would like to|i'd like to)\b/i, "request", "I’d like to…", "A polite way to say what you want to do.", "I’d like to order a cup of tea."],
  [/\b(?:could you|would you please)\b(?! (?:repeat|say (?:it|that|this)|try again|speak up|tell me more))/i, "request", "Could you…?", "Ask someone for help politely.", "Could you bring me some tea?"],
  [/\b(?:where are you from|where do you live|i am from|i'm from)\b/i, "place", "Where…?", "Give the name of a place.", "I’m from Jaipur."],
  [/\b(?:what is your name|what's your name|my name is|introduce yourself)\b/i, "talk", "My name is…", "Tell someone what to call you.", "My name is Ravi."],
  [/\b(?:look forward to|looking forward to)\b/i, "future", "Look forward to", "Feel happy about something coming up.", "I’m looking forward to the trip."],
  [/\b(?:used to|use to)\s+(?:go|work|play|live|walk|study|read|travel)\b/i, "past", "Used to", "A past habit or situation that has changed.", "I used to walk to school."],
  [/\b(?:free time|favourite hobby|favorite hobby|my hobby|hobbies)\b/i, "vocabulary", "I enjoy…", "Use a verb ending in “-ing” after “enjoy”.", "I enjoy reading in my free time."],
  [/\b(?:shopping|looking to buy|how much does (?:it|this) cost)\b/i, "vocabulary", "How much…?", "Ask about the price of something.", "How much does this bag cost?"],
  [/\b(?:past tense|yesterday|what did you|where did you|last week)\b/i, "past", "Talking about the past", "Use a past verb for a finished action.", "I walked to school yesterday."],
  [/\b(?:future tense|tomorrow|next week|what will you)\b/i, "future", "Talking about the future", "Use “will” with the basic verb.", "I will call you tomorrow."],
  [/\b(?:every day|daily routine|each day|every morning)\b/i, "daily", "Every day", "Something happens again each day.", "I read for ten minutes every day."],
  [/\b(?:wake up|woke up|breakfast|early morning)\b/i, "sunrise", "Morning routine", "Things you usually do at the start of the day.", "I wake up at six and have breakfast at seven."],
  [/\b(?:commute|commuting|travel to work)\b/i, "journey", "Commute", "Travel regularly between home and work.", "I commute by bus."],
  [/\b(?:rain|rains|raining|rainy|umbrella)\b/i, "rain", "Rainy", "When rain falls from the clouds.", "On rainy days I carry an umbrella."],
  [/\b(?:what time|when do you|when does)\b/i, "clock", "What time…?", "Answer with “at” and a time.", "My class starts at nine."],
  [/\b(?:interesting|fascinating)\b/i, "vocabulary", "Interesting", "Something that makes you want to know more.", "This book is interesting. I want to keep reading."],
  [/\bboring\b/i, "vocabulary", "Boring", "Something that does not hold your attention.", "The story was boring. I stopped reading."],
];

const positions: Pattern[] = [
  [/\bover\b/i, "over", "Over", "Moving above something to the other side.", "The ball bounced over the box."],
  [/\bunder\b/i, "under", "Under", "In a lower position than something else.", "The ball rolled under the table."],
  [/\bbetween\b/i, "between", "Between", "In the space separating two things.", "The ball is between two boxes."],
  [/\binto\b/i, "into", "Into", "From outside to inside.", "The ball fell into the box."],
  [/\bacross\b/i, "across", "Across", "From one side to the other.", "The ball rolled across the bridge."],
];

function matchingLesson(patterns: Pattern[], text: string): VisualLesson | undefined {
  const match = patterns.find(([pattern]) => pattern.test(text));
  if (!match) return;
  const [, scene, title, meaning, example] = match;
  return { scene, title, meaning, example };
}

const wordScenes: Record<string, Scene> = {
  improve: "progress", progress: "progress", achieve: "progress", succeed: "progress",
  postpone: "later", punctual: "clock", journey: "journey", destination: "place",
  daily: "daily", conversation: "talk", introduce: "talk", greet: "talk",
};

function vocabulary(word: WordPowerEntry): VisualLesson {
  return { title: word.word, word, scene: wordScenes[word.word] ?? "vocabulary",
    meaning: word.meaning, example: word.example };
}

const quotedDefinition = /["“‘]([^"”’\n]{1,80})["”’] (?:means|refers to) (.{2,130}?)(?:[.!?;।]|$)/i;
const definition = /(?:^|[.!?]\s+)(?:the (?:word|phrase) )?["“‘']?([a-z][a-z'-]*(?: [a-z][a-z'-]*){0,4})["”’']? (?:means|is the English word for|refers to) (.{2,130}?)(?:[.!?;।]|$)/i;

export function lessonForReply(reply: string): VisualLesson | undefined {
  const text = reply.replace(/’/g, "'").replace(/\s+/g, " ").trim();
  const defined = reply.match(quotedDefinition) ?? text.match(definition);
  if (defined && !/^(?:it|this|that|which|this word|that word)$/i.test(defined[1]!)) {
    const title = defined[1]!.trim();
    const word = WORD_MAP.get(title.toLowerCase());
    const meaning = defined[2]!.trim();
    const position = /\b(?:position|above|below|beneath|space|side|inside|outside|lower|higher|middle|underneath|in the air)\b/i.test(meaning)
      ? matchingLesson(positions, title) : undefined;
    const known = position ?? matchingLesson(expressions, title) ?? (word && vocabulary(word));
    const example = text.match(/(?:for example|you (?:can|could) say)[,:]?\s*["“‘']?([^"”’!?।.]{4,100}[.!?।]?)/i)?.[1];
    return { title, meaning, scene: known?.scene ?? "vocabulary", word, example: example ?? known?.example };
  }
  // Avoid reading idiomatic uses such as "under pressure" as spatial instructions.
  if (!/\b(?:under pressure|over time|over the phone|look into|turn into)\b/i.test(text)
    && /\b(?:balls?|box(?:es)?|bridge|table|fence|cats?|dogs?|chair|wall|road|river|shelf)\b/i.test(text)) {
    const position = matchingLesson(positions, text);
    if (position) return position;
  }
  const correction = text.match(/\b(?:try saying|you (?:can|could) say|a better way to say (?:it|that) is|instead, say)[,:]?\s*["“]([^"”]{4,110})["”]/i);
  if (correction) {
    const example = correction[1]!;
    const pattern = matchingLesson(expressions, example);
    return { title: pattern?.title ?? "Try saying this", meaning: pattern?.meaning ?? "Practise this sentence aloud.", example,
      scene: pattern?.scene ?? "talk" };
  }
  const expression = matchingLesson(expressions, text);
  if (expression) return expression;
  const tokens = text.toLowerCase().match(/[a-z]+/g) ?? [];
  for (const token of tokens) {
    const word = WORD_MAP.get(token);
    if (word) return vocabulary(word);
  }
  return undefined;
}

export function teacherTurn(text: string, live: boolean): ConversationTurn {
  return { role: "ai", text, visual: live ? lessonForReply(text) : undefined };
}
