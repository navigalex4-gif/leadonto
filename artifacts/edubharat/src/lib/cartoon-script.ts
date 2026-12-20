import type { ConversationTurn, VisualLesson } from "./live-visuals";
import { clarification, findPicture } from "./conversation-focus";

export const actors = ["fox", "panda", "cat", "dog", "rabbit", "penguin", "bear", "frog", "person"] as const;
export const moods = [
  "delighted",
  "surprised",
  "angry",
  "confused",
  "sad",
  "nervous",
  "relieved",
  "proud",
  "curious",
  "tired",
  "embarrassed",
  "bored",
  "calm",
  "excited",
  "scared",
  "determined",
] as const;
export const stages = [
  "park",
  "city",
  "office",
  "kitchen",
  "school",
  "beach",
  "home",
  "mountains",
  "shop",
  "station",
  "cafe",
  "space",
  "rain",
  "snow",
  "night",
  "forest",
  "desert",
  "stadium",
  "airport",
  "library",
] as const;
export const actions = [
  "jump",
  "run",
  "chase",
  "drop",
  "catch",
  "throw",
  "give",
  "find",
  "hide",
  "balance",
  "juggle",
  "fall",
  "spill",
  "wait",
  "sleep",
  "read",
  "write",
  "work",
  "eat",
  "drink",
  "celebrate",
  "lift",
  "travel",
  "talk",
  "argue",
  "think",
  "react",
  "dance",
  "climb",
  "under",
  "grow",
  "fly",
  "play",
  "carry",
  "open",
  "swim",
  "sneeze",
  "meet",
  "leave",
  "choose",
  "draw",
  "listen",
  "cry",
  "blow",
  "bounce",
] as const;
export const objects = [
  "ball",
  "cup",
  "umbrella",
  "bag",
  "book",
  "pencil",
  "gift",
  "phone",
  "heart",
  "clock",
  "laptop",
  "money",
  "key",
  "ticket",
  "apple",
  "banana",
  "orange",
  "icecream",
  "meal",
  "sandwich",
  "cake",
  "pizza",
  "carrot",
  "fish",
  "flower",
  "tree",
  "kite",
  "balloon",
  "star",
  "moon",
  "sun",
  "shoe",
  "hat",
  "glasses",
  "flag",
  "trophy",
  "bus",
  "train",
  "car",
  "plane",
  "rocket",
  "boat",
  "bicycle",
  "cloud",
  "puddle",
  "table",
  "door",
  "box",
  "letter",
  "lightbulb",
  "guitar",
  "camera",
  "mic",
  "paper",
  "cricket",
  "mountain",
  "custom",
  "none",
] as const;

type ElementOf<T extends readonly string[]> = T[number];
export type Actor = ElementOf<typeof actors>;
export type Mood = ElementOf<typeof moods>;
export type Action = ElementOf<typeof actions>;
export type Stage = ElementOf<typeof stages>;
export type Prop = ElementOf<typeof objects>;
// Each stamp is a bounded set of filled shapes in a 100 x 100 artboard.
// 0 = ellipse, 1 = rounded rectangle, 2 = polygon, 3 = wheel, 4 = ring. No model-generated markup.
export type Stamp = number[][];
export type CartoonPlan = {
  actor: Actor;
  place: Stage;
  action: Action;
  prop: Prop;
  mood: Mood;
  end: Mood;
  cue: string;
  payoff: string;
  stamp?: Stamp;
  drawTarget?: string;
  seed: number;
  ai?: boolean;
  exact: boolean;
  second?: Prop;
  other?: Actor;
  phrase: string;
  focus: string;
  night?: boolean;
  rain?: boolean;
};
export type Illustrated = VisualLesson;
type Rules<T extends string> = [T, RegExp][];
const moodWords: Rules<Mood> = [
  ["embarrassed", /embarrass\w*|blush\w*|awkward|ashamed|humiliated|शर्मिंदा/],
  ["nervous", /anxious|nervous\w*|worried|uneasy|stress\w*|anxiety|tense|ghabra\w*|घबरा\w*/],
  ["angry", /furious|annoyed|mad|angry|irritated|frustrated|anger|गुस्सा/],
  ["confused", /confus\w*|puzzled|perplexed|bewildered|uncertain|baffled|उलझन/],
  ["relieved", /relief|relieved|at ease|राहत/],
  ["proud", /proud|pride|confident|confidenc\w*|गर्व/],
  ["excited", /excite\w*|thrilled|ecstatic|overjoyed|eager|उत्साहित/],
  ["surprised", /surpris\w*|shocked|amazed|astonished|unexpected|हैरान/],
  ["tired", /tired|sleepy|exhaust\w*|worn out|fatigued|थकान/],
  ["scared", /scared|afraid|terrifi\w+|fear\w*|frightened|panic\w*|डर/],
  ["bored", /bored\w*|boring|tedious|impatient/],
  ["curious", /curious|curiosity|wonder\w*|intrigu\w+/],
  ["sad", /sad\w*|unhappy|disappointed|disappoint\w*|heartbroken|lonely|upset|gloomy|cry\w*|उदास/],
  ["calm", /peaceful|calm\w*|relax\w*|tranquil|serene|शांत/],
  ["determined", /determin\w*|persev\w*|diligent\w*|resilien\w*|persist\w*/],
  ["delighted", /delight\w*|cheerful|glad|happy|happiness|joyful|joy|grateful|laugh(?:s|ed|ing|ter)?|giggl(?:e|es|ed|ing)|chuckl(?:e|es|ed|ing)|हँसी|हंसना|खुश/],
];
const verbs: Rules<Action> = [
  ["juggle", /juggl\w*/],
  ["balance", /balanc\w*/],
  ["spill", /spill\w*|spilt|knock\w* over/],
  ["fall", /trip(?:s|ped|ping)? over|slip(?:s|ped|ping)?|fall(?:s|en|ing)?|fell|stumbled?|tumbled?|clumsy/],
  ["jump", /jump\w*|hop(?:s|ped|ping)?|leap\w*|leapt|vault\w*|skip\w*|कूद\w*/],
  ["chase", /chas\w*|ran after|run\w* after|pursu\w*|rush\w* to catch/],
  ["bounce", /bounc\w*|roll(?:ing|s|ed)?/],
  ["under", /under|underneath|beneath/],
  ["hide", /hid|hiding|hide\w*|hidden|conceal\w*/],
  ["drop", /drop(?:s|ped|ping)?|let go of/],
  ["throw", /throw\w*|threw|toss\w*|fling\w*/],
  ["catch", /catch\w*|caught/],
  ["give", /gave|giv\w*|receiv\w*|lend\w*|lent|borrow\w*|offer\w*|shar(?:e|es|ed|ing)|gifted|handed|return\w*/],
  ["find", /search\w*|find\w*|found|look\w* for|los(?:e|t|ing)|misplaced?|forgot\w*|forget\w*/],
  ["sleep", /sleep\w*|slept|nap(?:s|ping|ped)?|rest\w*|snor\w*/],
  ["sneeze", /sneez\w*|under the weather|sick|unwell|cold and cough/],
  ["blow", /blew|blow\w*|windy|gust\w*/],
  ["wait", /wait\w*|patien\w*|impatient\w*|postpon\w*|procrastinat\w*|delay\w*|deadline|running late/],
  [
    "celebrate",
    /celebrat\w*|win(?:s|ning)?|won|victor\w*|succeed\w*|achieve\w*|success\w*|passed (?:the|my) (?:exam|test)|got the job/,
  ],
  ["grow", /grow\w*|grew|plant\w*|bloom\w*|sprout\w*/],
  ["climb", /climb\w*|hike\w*|hiking|summit|uphill\w*/],
  ["fly", /fly\w*|flew|orbit\w*|soar\w*|take off|took off/],
  ["swim", /swim\w*|swam|dive\w*|splash\w*/],
  [
    "travel",
    /drove|drive\w*|driving|travel\w*|commut\w*|ride\w*|riding|rode|sail\w*|cycled?|cycling|board(?:ed|ing)/,
  ],
  ["dance", /danc\w*|twirl\w*|groov\w*/],
  ["cry", /cry\w*|cried|weep\w*|sob\w*/],
  ["listen", /listen\w*|hear\w*|heard|overhear\w*/],
  ["argue", /argu\w*|quarrel\w*|disagree\w*/],
  ["meet", /meet(?:s|ing)?|met|greet\w*|welcom\w*|introduc\w*|break the ice|broke the ice/],
  ["leave", /left|leav\w*|goodbye|farewell|missed (?:my|the|a)/],
  ["run", /ran|runs?|running|jog\w*|sprint\w*|rush\w*|race\w*|walk\w*|hurr\w*|दौड़\w*/],
  ["carry", /carr\w*|brought|bring\w*|hold\w*|held|bought|buy\w*|took|steal\w*|stole\w*/],
  ["lift", /lift\w*|rais\w*|pick\w* up|heavy/],
  ["eat", /eat\w*|ate|hungry|snack\w*|bite\w*|bit|tast\w*|delicious|cook\w*|bak\w*/],
  ["drink", /drink\w*|drank|sip\w*|thirsty/],
  ["read", /read\w*|studi\w*|study\w*|learn\w*|revis\w*/],
  ["write", /write\w*|wrote|writ\w*|note\w*|homework|spell\w*/],
  ["draw", /paint\w*|drew|draw\w*|sketch\w*/],
  ["work", /fix(?:es|ed|ing)?|repair\w*|mend\w*|work(?:ed|ing|s)?|typ\w*|email\w*|cod(?:e|ing)|busy/],
  ["open", /open\w*|unlock\w*/],
  ["play", /play\w*|kicked|batting|practi[cs]\w*/],
  ["choose", /choos\w*|chose|compar\w*|decid\w*|dilemma|either|prefer\w*/],
  [
    "talk",
    /talk\w*|speak\w*|spoke|ask\w*|discuss\w*|explain\w* to|request\w*|convers\w*|tell\w*|told|said|call\w*|speech/,
  ],
  ["think", /think\w*|thought|dream\w*|imagin\w*|ponder\w*|remember\w*|understood|realiz\w*|idea\w*/],
];
const objectWords: Rules<Prop> = [
  ["custom", /violins?|fiddles?/],
  ["icecream", /ice[ -]?creams?|gelato/],
  ["cricket", /cricket|wicket\w*|bat/],
  ["ball", /balls?|basketball|football|soccer|tennis|volleyball/],
  ["banana", /bananas?|banana peel/],
  ["apple", /apples?/],
  ["carrot", /carrots?/],
  ["orange", /oranges?|tangerines?/],
  [
    "meal",
    /breakfast|lunch|dinner|poha|parathas?|dosa\w*|idlis?|chapatis?|roti\w*|upma|rice|cereal|puri|oats|eggs?/,
  ],
  ["sandwich", /sandwich\w*|burger\w*|toast/],
  ["cake", /cakes?|birthday|cupcakes?/],
  ["pizza", /pizza\w*/],
  ["cup", /coffee|tea|chai|latte|cup\w*|mug\w*|water|juice|milk|glass of/],
  ["fish", /fish\w*/],
  ["balloon", /balloons?/],
  ["book", /books?|novels?|dictionar\w*|storybooks?|textbooks?/],
  ["paper", /exam\w*|test|reports?|homework|documents?|sheets?|paper\w*|cv|resume/],
  ["pencil", /pencils?|pens?|crayons?/],
  ["laptop", /laptops?|computers?|keyboard\w*|screens?/],
  ["phone", /phone\w*|mobile\w*|selfie\w*/],
  ["umbrella", /umbrella\w*|छाता/],
  ["clock", /clocks?|watch|time|hour\w*|minute\w*|timer|alarm/],
  ["ticket", /tickets?|pass/],
  ["money", /money|cash|rupees?|coins?|savings?|salary|expensive|cost\w*|wallet\w*/],
  ["letter", /letters?|mail|envelope\w*|invitation\w*/],
  ["bag", /bags?|suitcase\w*|luggage|backpacks?|handbags?/],
  ["key", /keys?/],
  ["gift", /gifts?|presents?|surprise box/],
  ["bus", /bus(?:es)?|बस/],
  ["train", /trains?|metro|रेल/],
  ["car", /cars?|taxi\w*|cabs?|traffic/],
  ["plane", /flights?|airplanes?|planes?|aeroplanes?/],
  ["boat", /boats?|ships?|sailing/],
  ["bicycle", /bicycles?|bikes?|cycle\w*|cycling/],
  ["rocket", /rockets?|spaceships?/],
  ["kite", /kites?/],
  ["star", /stars?/],
  ["moon", /moon\w*/],
  ["sun", /sun|sunshine/],
  ["cloud", /cloud\w*/],
  ["puddle", /puddles?|pools?/],
  ["tree", /trees?|sapling\w*|plants?/],
  ["flower", /flowers?|rose\w*|sunflower\w*|tulips?/],
  ["mountain", /mountains?|hill\w*|summit/],
  ["flag", /flags?/],
  ["trophy", /troph\w*|award\w*|prize\w*|medal\w*/],
  ["guitar", /guitars?/],
  ["mic", /mic|microphone\w*|speech|presentation/],
  ["camera", /cameras?|photograph\w*|photos?/],
  ["shoe", /shoe\w*|sneakers?|boots?/],
  ["hat", /hats?|caps?/],
  ["glasses", /glasses|spectacles|sunglasses/],
  ["heart", /heart\w*|love\w*|kindness/],
  ["lightbulb", /lightbulbs?|lamp|idea\w*|solution\w*/],
  ["door", /doors?|gate\w*/],
  ["table", /tables?|desk\w*/],
  ["box", /box(?:es)?|packages?|parcels?/],
];
const placeWords: Rules<Stage> = [
  ["school", /school|classroom|in class|college|campus|university|teacher/],
  ["kitchen", /kitchen|cook\w*|baking/],
  ["cafe", /caf[eé]|restaurant|coffee shop|barista/],
  ["office", /office|at work|workplace|colleague\w*|company|manager|team meeting|interview\w*/],
  ["beach", /beach|sea|ocean|shore|coast|lake|river|island/],
  ["library", /library|bookshop/],
  ["shop", /shop\w*|store|market|mall|grocery|supermarket/],
  ["airport", /airport|flight/],
  ["station", /station|platform|bus stop|railway/],
  ["park", /park|garden|playground|picnic/],
  ["mountains", /hills?|mountains?|summit/],
  ["space", /outer space|space|planet\w*|astronaut\w*|rocket\w*/],
  ["snow", /snow\w*|winter|ice rink/],
  ["desert", /desert|sand dunes/],
  ["forest", /wood\w*|forest|jungle/],
  ["stadium", /stadium|cricket|football|match|soccer|basketball/],
  ["city", /city|street\w*|road\w*|town|traffic/],
  ["home", /home|room|bedroom|house|sofa|bed/],
  ["rain", /rain\w*|downpour|pouring|बारिश/],
  ["night", /night\w*|midnight|evening|dark/],
];
const species: Rules<Actor> = [
  ["fox", /fox(?:es)?/],
  ["panda", /pandas?/],
  ["rabbit", /rabbits?|bunn(?:y|ies)|hare/],
  ["dog", /dogs?|pupp(?:y|ies)|pups?/],
  ["cat", /cats?|kittens?|kitty/],
  ["penguin", /penguin\w*/],
  ["bear", /bears?|teddy/],
  ["frog", /frogs?/],
  ["person", /man|woman|boys?|girls?|teacher|child|person|student/],
];
function matches<T extends string>(rules: Rules<T>, text: string) {
  const hits: { id: T; word: string; index: number }[] = [];
  for (const [id, pattern] of rules) {
    const m = new RegExp("(?:^|[^a-z])(" + pattern.source + ")(?=$|[^a-z])", "iu").exec(text);
    if (!m) continue;
    const index = m.index + m[0].length - m[1]!.length;
    const preceding = text.slice(0, index);
    if (
      /(?:\b(?:not|without|no longer|never|didn.t|don.t|wasn.t|isn.t|couldn.t|doesn.t|not feeling)\s+(?:a |really |very |so |the )?|बिना )$/i.test(
        preceding,
      )
    )
      continue;
    hits.push({ id, word: m[1]!, index });
  }
  return hits.sort((a, b) => a.index - b.index);
}
export function hashLine(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
}
const defaults: Partial<Record<Action, Prop>> = {
  read: "book",
  write: "pencil",
  draw: "pencil",
  work: "laptop",
  wait: "clock",
  think: "lightbulb",
  climb: "mountain",
  grow: "flower",
  drink: "cup",
  sneeze: "none",
  dance: "none",
  under: "table",
  choose: "none",
};
const places: Partial<Record<Action, Stage>> = {
  work: "office",
  read: "library",
  climb: "mountains",
  swim: "beach",
  sleep: "home",
  eat: "kitchen",
  drink: "cafe",
  spill: "kitchen",
  grow: "park",
  dance: "stadium",
  chase: "city",
  travel: "city",
  fly: "park",
  write: "school",
  run: "park",
  leave: "station",
};
const adverse = new Set<Action>(["fall", "spill", "drop", "sneeze", "argue", "cry"]);
const avoid =
  /^(?:yes|yeah|no|thanks?|thank you|fine|please|go ahead|good morning|hello|ok(?:ay)?|sorry|hi|hey|tell me more|continue|good|ready|nothing|all right|जी|हाँ|हां)[.,!?। ]*$/iu;
const simple =
  /^(?:i(?: am|'m|’m) (?:fine|a student|from\b)|my name is\b|i live in\b|what is your name\b|how are you\b)/i;
const help =
  /^(?:show|draw|make|generate)\b|\b(?:illustrate|animate|explain|meaning|translate|gif|picture|cartoon|illustration|visual|photo|image|diagram|animation|what does|what is|how do|can you|tell me|please|could you)\b|दिखा|बताओ|समझा|अर्थ|मतलब/iu;
const wordRequest =
  /\b(?:what does|(?:the )?meaning of|define|explain|(?:cartoon|animation|gif|photo|picture|image|visual) (?:for|of|about|showing))\s+(?:the (?:word|phrase|sentence|idiom) )?["“‘']?(.+?)(?:["”’']? mean\b.*|["”’']? (?:in hindi|with (?:an? )?(?:gif|animation|cartoon))\b.*|[?.!।]*)$/iu;
const generic =
  /^(?:Your sentence|Learning in context|Build the sentence|Your example|In conversation|See it|Your turn)$/i;
function targetFrom(text: string) {
  const term = wordRequest
    .exec(text)?.[1]
    ?.replace(/[.!?,“”"‘’]+$/u, "")
    .trim();
  return term &&
    !/^(?:that|this|it|the same|that one|again|me|me again|this sentence|the last one|me a story)$/i.test(term)
    ? term
    : "";
}
function exampleLine(reply: string) {
  const exact = reply.match(
    /(?:you (?:can|could) say|try saying|say this|for example|try this|repeat after me|बोलिए|जैसे|उदाहरण|कहिए)[\s,:।“"']+([^”"\n।]{4,154}?[.!?](?=\s|$)|[^”"\n।]{4,154})/iu,
  )?.[1];
  return exact?.trim().replace(/[”"]+$/, "") ?? "";
}
const statement =
  /^(?:(?:the|a|an|i|you|we|he|she|they|my|our|their|his|her|it|yesterday|today|last|when|while|at|in|on|someone|two|three|once|every)\b|[A-Z][a-z]+ (?:is|was|has|had|went|felt)\b)/i;
const cleanStatement = (s: string) =>
  !help.test(s) &&
  !avoid.test(s) &&
  !simple.test(s) &&
  s.length > 6 &&
  s.length <= 190 &&
  !/^\s*(?:can|could|will|would|tell|is|do|why|have|what|try|let.s|please)\b/i.test(s) &&
  !s.trim().endsWith("?");
function signals(line: string) {
  return !!(
    matches(verbs, line).length ||
    matches(objectWords, line).length ||
    matches(moodWords, line).length ||
    matches(species, line).length ||
    matches(placeWords, line).length
  );
}
export function illustrationFor(
  turn: ConversationTurn,
  student: string,
  history: ConversationTurn[],
  force = false,
): Illustrated | undefined {
  const reply = turn.text.trim();
  const old = turn.visual;
  // Use the taught phrase, never the question that follows it. Keep personal
  // details out of visual prompts and generated media.
  if (!force && !help.test(student) && !clarification(reply) &&
      /(?:\b(?:i(?: am|['’]m) a student|mai[n]? (?:ek )?student h(?:u|oo)|mein (?:ek )?student h(?:u|oo))|मैं (?:एक )?(?:छात्र|विद्यार्थी|स्टूडेंट))/iu.test(student) &&
      /(?:\bstudent\b|\bstudy(?:ing)?\b|subject|course|पढ़|छात्र)/iu.test(reply) &&
      !/\b(?:because|instead of|means|not|never|but|yesterday|felt|nervous|excited|worried)\b/i.test(student)) {
    const example="I’m a student.";
    return {title:"Introducing yourself",scene:"definition",example,subject:example,meaning:"",cartoon:true};
  }
  if (
    !reply ||
    clarification(reply) ||
    (!old && !force && (!student || avoid.test(student) || simple.test(student)))
  )
    return old;
  const asked = targetFrom(student);
  const explicit =
    /\b(?:gif|cartoon|image|animation|animated|photo|picture|illustrate|visuali[sz]e|animate)\b|चित्र|जिफ|एनिमेशन|तस्वीर|कार्टून/iu.test(
      student,
    );
  const recast = exampleLine(reply);
  const actual = student.trim();
  const statementLine =
    cleanStatement(actual) &&
    statement.test(actual) &&
    (!/\b(?:not|never|no longer|isn.t|wasn.t|didn.t|don.t|couldn.t)\b/i.test(actual) ||
      /couldn.t find|didn.t find/i.test(actual))
      ? actual
      : "";
  const local = statementLine && signals(statementLine);
  // A non-visual paraphrase (e.g. "cracked me up") must not erase a
  // drawable action or emotion that the learner just expressed.
  const example = local && !explicit && !asked && !old?.contrast && !old?.link &&
    (!old || old.context) && !signals(recast) ? "" : recast;
  const detail = example || (local ? statementLine : "") || (cleanStatement(reply) && signals(reply) ? reply : "");
  if (!old && !force && !explicit && !asked && !detail) return;
  if (!old && !force && !asked && !detail && !statementLine) return;
  const target = asked && asked.length < 42 && asked.split(/\s+/).length < 5 ? asked : "";
  const custom = !!old?.context && !old.contrast && !/Where is the ball/i.test(old.title);
  let line =
    old?.link || old?.contrast || (old?.cartoon && old.subject)
      ? old.example
      : example ||
        (asked && asked.split(/\s+/).length >= 5 && asked) ||
        detail ||
        statementLine ||
        old?.example ||
        asked ||
        reply;
  if (old && !custom && !old.picture && !old.link) line = old.example || example || asked || "";
  if (old?.picture && !example && !local) line = old.example;
  if (statementLine && local && !example && (!old || custom || old.picture) && !old?.link) line = statementLine;
  if (!old && !force && /^(?:try (?:adding|to)|add a |give (?:a|me)|can you|think of a|what |please )/i.test(line))
    return;
  // A place keyword is weaker than an action the learner just described.
  // "I spilled coffee" must never acquire a lesson on ordering at a café.
  const described =
    local &&
    !explicit &&
    !asked &&
    old?.picture?.sheet === "places" &&
    !old.link &&
    !old.contrast &&
    (findPicture(statementLine)?.picture.id !== old.picture.id ||
      matches(verbs, statementLine).some((x) => !["talk", "meet", "listen", "argue"].includes(x.id)));
  if (described) line = statementLine;
  const item: Illustrated = described
    ? { title: "Your sentence", example: line, meaning: "", context: true, scene: "definition", cartoon: true }
    : old
      ? { ...old }
      : {
          title: target ? target[0]!.toUpperCase() + target.slice(1) : "Your sentence",
          scene: "definition",
          context: !target,
          meaning: target && reply !== line ? reply : "",
          example: line,
        };
  if (
    explicit &&
    asked &&
    !item.link &&
    !item.picture &&
    !item.cartoon &&
    asked.split(/\s+/).length >= 4 &&
    !/^Where is the ball/i.test(item.title)
  )
    line = asked;
  if (custom || !old) item.example = line;
  // If only a native-language gloss was available, never use it as the
  // English example. Retain the term and its gloss for the recall exercise.
  const missingTerm = !old?.cartoon && !item.link && !item.picture && !item.contrast && definitionFocus(student);
  if (
    missingTerm &&
    /[\u0900-\u0DFF\u0600-\u06FF]/u.test(reply) &&
    (!/[a-z]{2}/i.test(line) || line.toLowerCase() === missingTerm) &&
    !example
  ) {
    item.title = missingTerm[0]!.toUpperCase() + missingTerm.slice(1);
    item.context = false;
    item.meaning = reply;
    item.cartoon = true;
    item.example = line = item.title;
  }
  if (item.picture && local && !item.link && !example && line.toLowerCase().includes(item.title.toLowerCase()))
    item.example = line;
  const n = history.filter((t) => t.role === "ai" && t.visual).length;
  const repeated = history.some(
    (t) => t.visual?.title === item.title && item.title !== "Where is the ball?" && t.role === "ai",
  );
  const requestedCartoon = /\b(?:cartoons?|comic|funny|another (?:gif|animation|picture))\b|कार्टून/iu.test(
    student,
  );
  const format = /\bgifs?\b|जिफ/iu.test(student)
    ? "gif"
    : /\b(?:photo|picture|image|pic)s?\b|चित्र|तस्वीर/iu.test(student)
      ? "picture"
      : "motion";
  const rich =
    !!local &&
    (matches(verbs, statementLine).length > 0 ||
      matches(species, statementLine).length > 0 ||
      matches(objectWords, statementLine).length > 0);
  const generate =
    !!item.cartoon ||
    requestedCartoon ||
    !old ||
    custom ||
    (!item.link &&
      !item.contrast &&
      ((repeated && !/again|replay|repeat|फिर|दोबारा/i.test(student)) || (!explicit && rich && !!item.picture))) ||
    (explicit && format === "gif" && item.picture?.sheet === "places");
  item.take = n;
  item.subject = (item.link ? item.example : line || item.meaning || reply).slice(0, 220);
  if (generate && !force && !explicit && !asked && !item.link && !item.picture && !item.contrast &&
      generic.test(item.title) && (!signals(item.subject) || (item.subject.endsWith("?") && !example))) return;
  if (generate) item.cartoon = true;
  if (explicit) item.format = format;
  return item;
}

function objectAfter(text: string, hit?: { id: Action; word: string; index: number }) {
  if (
    !hit ||
    ![
      "juggle",
      "balance",
      "give",
      "play",
      "ride",
      "travel",
      "carry",
      "lift",
      "catch",
      "throw",
      "drop",
      "fly",
      "chase",
      "eat",
      "drink",
      "hide",
      "find",
      "open",
      "read",
      "draw",
      "bounce",
      "work",
      "jump",
    ].includes(hit.id)
  )
    return;
  if (hit.id === "work" && !/^(?:fix|repair|mend)/i.test(hit.word)) return;
  const tail = text
    .slice(hit.index + hit.word.length)
    .trim()
    .replace(/^(?:over |on |with |after |up |across |for )/i, "")
    .replace(/^(?:a|an|the|some|my|your|his|her|their|our|one|two|three|four|five|\d+) /i, "")
    .split(
      /(?:\s+\b(?:at|in|on|around|through|with|to|from|near|and|when|because|during|while|under|into|above|by|beside|but|so|for|across|before|over|outside|behind|past)\b|[!?,.;])/i,
    )[0]
    ?.trim()
    .toLowerCase();
  if (
    !tail ||
    tail.length > 42 ||
    tail.length < 2 ||
    !/^[a-z][a-z-]*(?: [a-z][a-z-]*){0,3}$/.test(tail) ||
    /^(?:he|she|it|me|you|them|this|that|myself|him|us|her|out|up|down|away|high|again|quickly|well|late|today|now|together|yesterday|fun|english|hindi|hard|home|there|inside|outside|better|something|nothing|ready|right|left)\b/.test(
      tail,
    ) ||
    matches(objectWords, tail).length ||
    matches(species, tail).length ||
    matches(placeWords, tail).length ||
    matches(moodWords, tail).length
  )
    return;
  return tail;
}
export function createPlan(lesson: Illustrated, line: string, variation = 0): CartoonPlan {
  const focus = generic.test(lesson.title) ? "" : lesson.title;
  const phrase = (lesson.subject || line || lesson.example || lesson.meaning || lesson.title).trim().slice(0, 225);
  const text = [phrase, focus].filter(Boolean).join(" ");
  const seed = hashLine([text, lesson.take ?? 0, variation].join("|"));
  const animal = matches(species, phrase),
    feelings = matches(moodWords, text),
    verbsIn = matches(verbs, phrase),
    things = matches(objectWords, phrase);
  const place = matches(placeWords, text)[0]?.id;
  const rain = /\b(?:rain(?:ed|y|ing)?|downpour|pouring)\b|बारिश/i.test(text);
  const night = /\b(?:night|midnight|evening|dark|moon)\b/i.test(text);
  const urgent = verbsIn.find((x) =>
    [
      "juggle",
      "spill",
      "fall",
      "drop",
      "catch",
      "jump",
      "give",
      "chase",
      "balance",
      "dance",
      "play",
      "climb",
      "swim",
      "fly",
      "sneeze",
    ].includes(x.id),
  );
  const task = verbsIn.find((v) => v.id === "work" && /^(?:fix|repair|mend)/i.test(v.word));
  const actionWord = urgent ?? task ?? verbsIn[0];
  const abstract =
    !!focus &&
    !lesson.picture &&
    !lesson.link &&
    !matches(moodWords, focus).length &&
    !matches(objectWords, focus).length;
  const bad = /\b(?:not|never|without|didn.t|isn.t|wasn.t|can.t|couldn.t|don.t|won.t|no longer)\b/i.test(phrase);
  let action: Action =
    actionWord?.id ?? (feelings.length ? "react" : rain ? "carry" : things.length ? "lift" : "think");
  if (/(?:missed|miss) (?:a |the |my )?(?:bus|train|flight)/i.test(text)) action = "leave";
  if (/(?:looking for|can.t find|couldn.t find|lost|misplaced|forgot) (?:my |a |the )?/i.test(phrase))
    action = "find";
  if (/(?:raining|rainy|rain|pouring)/i.test(phrase) && /stayed (?:at )?home/i.test(phrase)) action = "react";
  if (/\b(?:procrastinat\w*|postpon\w*)\b/i.test(focus)) action = "wait";
  if (!actionWord && /proud|win|joy|delighted|ecstatic|excited|thrill/i.test(text)) action = "celebrate";
  if (!actionWord && /sadness|heartbroken|wept|cried/i.test(text)) action = "cry";
  if (feelings.length && !urgent && feelings[0]!.index < (actionWord?.index ?? 1e4)) action = "react";
  const actor = animal[0]?.id ?? actors[seed % actors.length]!;
  const isNamed = !!animal.length,
    other = animal[1]?.id;
  const propWord = things.find((o) => o.index >= (actionWord?.index ?? 0)) ?? things[0];
  let prop: Prop = propWord?.id ?? (rain && action !== "react" ? "umbrella" : (defaults[action] ?? "none"));
  if (
    /^(?:bus|train|car|plane|bicycle|boat)$/.test(prop) &&
    /\b(?:takes?|took|rides?|rode|boards?|boarded|riding|taking)\b/i.test(phrase) &&
    !urgent
  )
    action = "travel";
  if (
    !bad &&
    /\b(?:had|ate|eating|having|have|eats?)\b/i.test(phrase) &&
    things.some((o) => o.id === "meal") &&
    !urgent &&
    !task
  ) {
    action = "eat";
    if (!propWord || prop === "cup" || prop === "meal") prop = "meal";
  }
  if (action === "spill" && prop !== "cup") prop = "cup";
  if (action === "wait" && !things.length) prop = "clock";
  const second = things.find((o) => o.id !== prop)?.id;
  const start: Mood =
    feelings[0]?.id ??
    (action === "cry"
      ? "sad"
      : action === "sleep"
        ? "tired"
        : action === "argue"
          ? "angry"
          : action === "wait"
            ? "bored"
            : action === "leave"
              ? "surprised"
              : ["find", "chase", "climb", "run", "lift", "balance", "catch"].includes(action)
                ? "determined"
                : "curious");
  const end: Mood =
    feelings[1]?.id ??
    (feelings[0]
      ? start
      : adverse.has(action)
        ? "surprised"
        : action === "wait"
          ? "bored"
          : action === "leave"
            ? "sad"
            : action === "sleep"
              ? "calm"
              : action === "celebrate"
                ? "proud"
                : action === "find" && !/found/i.test(phrase)
                  ? "confused"
                  : "delighted");
  let stage =
    place ??
    places[action] ??
    (rain
      ? "rain"
      : night
        ? "night"
        : (["park", "home", "city", "forest", "mountains"] as const)[(seed >>> 9) % 5]!);
  if (!place && action === "travel" && /^(?:bus|train|car|bicycle)$/.test(prop))
    stage = prop === "train" ? "station" : "city";
  if (!place && /\b(?:exam|homework|classmates?|test)\b/i.test(text)) stage = "school";
  if (!place && /\b(?:speech|colleague|presentation|laptop|report|office)\b/i.test(text)) stage = "office";
  if (!place && /\b(?:keys?|sofa|bed|after work)\b/i.test(text)) stage = "home";
  if (/on the moon|outer space/i.test(text)) stage = "space";
  if (/stayed (?:at )?home/i.test(text)) stage = "home";
  const drawTarget = !bad && !lesson.link ? objectAfter(phrase, actionWord) : undefined;
  const exact =
    !drawTarget &&
    !bad &&
    !abstract &&
    (!!actionWord || !!feelings.length || !!rain || !!propWord || isNamed) &&
    !(
      !propWord &&
      /^(?:drop|juggle|balance|give|throw|catch|lift|carry|find|hide|eat|play|open|meet|chase|travel|react)$/.test(
        action,
      ) &&
      !feelings.length
    );
  // Compose a recognisable instrument locally as well as supporting
  // free-form remote shapes. A bow is animated independently of the body.
  const cycle = drawTarget && /\bunicycles?\b/i.test(drawTarget) && action === "travel";
  if (cycle) prop = "custom";
  const stamp: Stamp | undefined = cycle
    ? [
        [3, 0, 50, 67, 30, 30],
        [1, 6, 46, 9, 8, 59],
        [1, 10, 29, 6, 42, 9],
        [0, 4, 50, 67, 6, 6],
      ]
    : prop === "custom"
      ? [
          [0, 10, 50, 73, 27, 24],
          [0, 3, 50, 45, 21, 17],
          [1, 3, 35, 45, 30, 38],
          [1, 0, 45, 9, 10, 52],
          [0, 10, 50, 8, 8, 6],
          [1, 4, 39, 65, 22, 4],
          [2, 0, 44, 74, 56, 74, 52, 95, 48, 95],
          [1, 1, 49, 11, 2, 66],
          [0, 0, 31, 66, 2, 7],
          [0, 0, 69, 66, 2, 7],
        ]
      : undefined;
  if (!bad && /\b(?:make|making|earn|earning|earned) (?:some |extra |more )?money\b/i.test(phrase) &&
      !urgent && !things.some(hit=>hit.id!=="money"))
    return { seed, actor, action:"work", prop:"laptop", second:"money", place:place??"office",
      mood:"determined", end:"proud", cue:"Do the work.", payoff:"Get paid.", phrase, focus, exact:true };
  if (!bad && /^i(?: am|['’]m) a student[.!]?$/i.test(phrase))
    return { seed, actor:"person", action:"read", prop:"book", place:"school", mood:"curious",
      end:"delighted", cue:"", payoff:"", phrase, focus, exact:true };
  if (!bad && /\b(?:join(?:ed|ing)?|attend(?:ed|ing)?) (?:a |the |this |our )?meeting\b/i.test(phrase))
    return {
      seed,
      actor,
      action: "meet",
      prop: "none",
      place: "office",
      mood: start,
      end: "delighted",
      cue: "The meeting starts.",
      payoff: "Glad to join you!",
      phrase,
      focus,
      exact: true,
    };
  if (!bad && /\bmiss (?:my|the) boss\b/i.test(phrase))
    return {
      seed,
      actor,
      action: "react",
      prop: "none",
      place: "office",
      mood: "sad",
      end: "sad",
      cue: "I miss my boss.",
      payoff: "I wish they were here.",
      phrase,
      focus,
      exact: true,
    };
  if (
    !bad &&
    /\b(?:go|travel|fly|going|travelling|traveling|flying) to (?:[a-z]+ )?[a-z]+\b/i.test(phrase) &&
    !/\b(?:work|home|school|shop|bed|sleep|office|college)\b/i.test(phrase) &&
    !things.length &&
    /\b(?:travel|fly|india|airport|abroad|flight)\b/i.test(phrase)
  )
    return {
      seed,
      actor,
      action: "travel",
      prop: "plane",
      place: "airport",
      mood: "excited",
      end: "delighted",
      cue: "",
      payoff: "",
      phrase,
      focus,
      exact: true,
    };
  if (!bad && /\b(?:like|love|enjoy) cooking\b/i.test(phrase))
    return {
      seed,
      actor,
      action: "work",
      prop: "meal",
      place: "kitchen",
      mood: "curious",
      end: "proud",
      cue: "Cooking",
      payoff: "Ready to serve!",
      phrase,
      focus,
      exact: true,
    };
  if (action === "eat" && prop === "meal" && !bad)
    return {
      seed,
      actor,
      action,
      prop,
      place: place ?? "kitchen",
      mood: "delighted",
      end: "proud",
      phrase,
      focus,
      cue: /breakfast/i.test(phrase) ? "Breakfast time!" : "Time to eat!",
      payoff: /\bhad\b/i.test(phrase) ? "Had means ate here." : "One bite at a time.",
      exact: true,
    };
  const pivot = lesson.link?.reason || "";
  const cue = pivot ? lesson.link!.result : "";
  const payoff = pivot ? "because " + pivot : "";
  if (action === "travel" && prop === "bus" && second === "money" && /\bsave money\b/i.test(phrase))
    return {
      seed,
      actor,
      action,
      prop,
      second,
      place: stage,
      mood: "determined",
      end: "proud",
      cue: "The bus costs less.",
      payoff: "Now I can save the difference.",
      phrase,
      focus,
      exact: true,
    };
  if (action === "listen" && /\bempathy\b/i.test(focus) && /\bsad\b/i.test(phrase))
    return {
      seed,
      actor,
      action,
      prop: "heart",
      place: place ?? "home",
      mood: "sad",
      end: "calm",
      cue: "That sounds hard.",
      payoff: "I’m here. I’m listening.",
      phrase,
      focus,
      exact: true,
    };
  if (action === "work" && /\b(?:fix(?:es|ed|ing)?|repair\w*|mend\w*)\b/i.test(phrase) && !bad) {
    const lamp = prop === "lightbulb";
    const patch = prop === "kite" && /\b(?:torn|tear|tape|wrapper|patch|ticket|paper)\b/i.test(phrase);
    return {
      seed,
      actor,
      action,
      prop,
      second,
      drawTarget,
      place: place ?? "home",
      mood: "determined",
      end: "proud",
      cue: patch ? "There’s a tear in the kite!" : lamp ? "The light is out." : "It’s broken.",
      payoff: patch
        ? /\bticket\b/i.test(phrase)
          ? "An old ticket makes a patch!"
          : "Patched up and flying again!"
        : lamp
          ? "The light is back on!"
          : "It works again!",
      phrase,
      focus,
      exact: !drawTarget,
    };
  }
  const lucky = /^serendipity$/i.test(focus) && /\bcoin\b/i.test(phrase) && /\bkeys\b/i.test(phrase);
  if (lucky)
    return {
      seed,
      actor,
      action: "find",
      prop: "money",
      second: "key",
      place: "home",
      mood: "curious",
      end: "delighted",
      cue: "Where are my keys?",
      payoff: "A gold coin! What a lucky find!",
      phrase,
      focus,
      exact: false,
    };
  return {
    seed,
    drawTarget,
    stamp,
    actor,
    other,
    prop,
    second,
    place: stage,
    action,
    mood: start,
    end,
    phrase,
    focus,
    cue,
    payoff,
    exact,
    night,
    rain,
  };
}
const plain = (v: unknown) => typeof v === "string" && v.length <= 74 && !/[<>\\{}]|https?:|www\.|@/i.test(v);
export function refinedPlan(raw: unknown, local: CartoonPlan): CartoonPlan | undefined {
  if (!raw || typeof raw !== "object") return;
  const input = raw as Record<string, unknown>;
  const asset = input.objectOnly === true;
  if (asset && (!local.drawTarget || input.anchor !== local.drawTarget || input.prop !== "custom")) return;
  const v: Record<string, unknown> = asset
    ? { ...local, prop: "custom", stamp: input.stamp, anchor: input.anchor }
    : input;
  if (
    !actors.includes(v.actor as Actor) ||
    !moods.includes(v.mood as Mood) ||
    !moods.includes(v.end as Mood) ||
    !objects.includes(v.prop as Prop) ||
    !stages.includes(v.place as Stage) ||
    !actions.includes(v.action as Action) ||
    !plain(v.cue) ||
    !plain(v.payoff) ||
    !plain(v.anchor) ||
    !(v.anchor as string).trim() ||
    !(local.focus + " " + local.phrase).toLowerCase().includes((v.anchor as string).trim().toLowerCase())
  )
    return;
  // A substring like "me" or "the" is not evidence for a scene.
  const anchor = (v.anchor as string).trim().toLowerCase();
  if (!asset && (anchor.length < 3 || /^(?:who|how|can|was|the|for|and|you|your|that|this|what|they|from|with|about|she|his|her|its|makes?)$/i.test(anchor))) return;
  let stamp: Stamp | undefined;
  if (v.prop === "custom") {
    const art = v.stamp;
    if (
      !Array.isArray(art) ||
      art.length < 2 ||
      art.length > 15 ||
      !art.every(
        (piece) =>
          Array.isArray(piece) &&
          piece.length % 2 === 0 &&
          piece.length >= 6 &&
          piece.length <= 18 &&
          piece.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) &&
          piece[1] < 12 &&
          (piece[0] === 2 ? piece.length >= 8 : piece[0] <= 4 && piece.length === 6),
      )
    )
      return;
    stamp = art;
  }
  if (asset && stamp) {
    // Keep a generated wheel circular and attached to the rider even if a
    // coarse draft places the saddle or the pedals outside the frame.
    if (local.action === "travel" && /\bunicycles?\b/i.test(local.drawTarget ?? "") && local.stamp) {
      const wheel = stamp.find((s) => s[0] === 3 || s[0] === 0);
      const frame = stamp.find((s) => s[0] === 1);
      const seat = stamp.find((s) => s[0] === 1 && s[4]! > s[5]!);
      const radius = Math.min(31, Math.max(25, wheel?.[4] ?? 29));
      const y = 97 - radius;
      stamp = [
        [3, wheel?.[1] ?? 0, 50, y, radius, radius],
        [1, frame?.[1] ?? 6, 46, 9, 8, y - 9],
        [1, seat?.[1] ?? 10, 29, 6, 42, 9],
        [0, 4, 50, y, 6, 6],
      ];
    }
    return { ...local, prop: "custom", stamp, ai: true };
  }
  const main = matches(species, local.phrase)[0]?.id;
  const specific = matches(objectWords, local.phrase)[0];
  // A generated definition can be abstract, but its example still names a
  // specific object and action. Never replace a repair with a balancing gag.
  const explicitAction =
    !!specific &&
    matches(verbs, local.phrase).some((hit) => hit.id === local.action) &&
    !/\b(?:never|not|didn.t|couldn.t|don.t|without)\b/i.test(local.phrase);
  const keep = local.exact || explicitAction || !!(local.cue && local.payoff);
  // Preserve grounded scenes on remix. A different action/prop must not
  // smuggle in a different place, facial expression or punchline either.
  if (keep && (v.action !== local.action || v.prop !== local.prop)) return local;
  if (!keep && v.prop !== local.prop && v.prop !== "none" && v.prop !== "custom" &&
      !matches(objectWords,local.focus+" "+local.phrase).some(hit=>hit.id===v.prop)) return;
  if (!keep && v.action !== local.action && matches(verbs,local.phrase).length) return;
  if (local.stamp && v.prop !== "custom") return;
  const action = keep ? local.action : (v.action as Action);
  const sameAction = action === v.action && (!keep || v.prop === local.prop);
  return {
    ...local,
    ai: true,
    actor: main ?? (v.actor as Actor),
    action,
    place: matches(placeWords, local.phrase)[0]?.id ?? (keep && local.cue ? local.place : (v.place as Stage)),
    mood: matches(moodWords, local.phrase)[0]?.id ?? (v.mood as Mood),
    end: keep ? local.end : (v.end as Mood),
    prop: keep ? local.prop : (v.prop as Prop),
    stamp: local.prop !== "custom" && keep && specific ? undefined : (stamp ?? local.stamp),
    cue: local.cue || (sameAction ? (v.cue as string) : ""),
    payoff: local.payoff || (sameAction ? (v.payoff as string) : ""),
  };
}

export function recallCard(plan: CartoonPlan) {
  const line = plan.phrase.trim();
  const literal = plan.focus && line.toLowerCase().indexOf(plan.focus.toLowerCase());
  const hits = [...matches(moodWords, line), ...matches(verbs, line), ...matches(objectWords, line)];
  const causal = /\bbecause\b/i.exec(line);
  const word = hits.find((h) => h.word.length >= 3);
  const first = Array.from(line.matchAll(/[a-zA-Z]{5,}/g)).find(
    (m) =>
      !/^(?:could|should|would|those|these|there|where|their|please|example|about|while|which|something|someone)$/i.test(
        m[0],
      ),
  );
  const found = causal
    ? { word: causal[0], index: causal.index }
    : typeof literal === "number" && literal >= 0 && plan.focus.length < 40
      ? { word: line.slice(literal, literal + plan.focus.length), index: literal }
      : (word ?? (first ? { word: first[0], index: first.index } : undefined));
  if (!found || line.length <= found.word.length + 3) return;
  const blank = line.slice(0, found.index) + "____" + line.slice(found.index + found.word.length);
  return { question: blank, answer: found.word };
}

// Direct picture requests with an explicit subject and action require no model
// round trip. Vocabulary questions still use the teacher's definition.
export function requestedCartoon(student: string, history: ConversationTurn[]): ConversationTurn | undefined {
  const clean = student.trim().replace(/[?.!।]+$/, "");
  if (
    /^(?:show |give |make |play |draw )?(?:me )?(?:another |a new |a different |one more |a funny |a )?(?:cartoon|comic|animation|gif|picture)(?: of (?:that|it|this)| again| please)?$/i.test(
      clean,
    ) &&
    /another|new|more|different|funny|cartoon|comic/i.test(clean)
  ) {
    const previous = history.at(-1);
    if (previous?.role === "ai" && previous.visual) {
      const visual = {
        ...previous.visual,
        cartoon: true,
        subject: previous.visual.subject || previous.visual.example || previous.visual.meaning,
      };
      return { role: "ai", text: visual.example || previous.text, visual };
    }
  }
  const match =
    clean.match(
      /^(?:(?:can you |could you |please )*(?:draw|show|give|make|play|generate|create|send)(?: me)? )?(?:an? |the )?(?:funny |animated )?(?:cartoon|comic|gif|animation|picture|image) (?:of|about|for|showing) (.+)$/iu,
    ) ?? clean.match(/^(?:please )?(?:animate|illustrate) (.+)$/iu);
  if (!match) return;
  const phrase = match[1]!.replace(/^["“]|[”"]$/g, "").trim();
  if (
    phrase.length > 170 ||
    phrase.length < 6 ||
    /^(?:a |the )?(?:small |red |little )?ball .*(?:under|on|over|onto|beside) (?:a|the) table$/i.test(phrase) ||
    /\b(?:break the ice|oblivious|burn the midnight oil|the word|meaning of|because|instead of|rather than|[an] (?:nervous|angry|sad|happy|excited|confused) person|not |never )\b/i.test(
      phrase,
    )
  )
    return;
  const explicitSubject = matches(species, phrase)[0];
  const action = matches(verbs, phrase)[0];
  if (
    !action ||
    !explicitSubject ||
    explicitSubject.index > action.index ||
    action.index > 45 ||
    !/^((?:a|an|the|my|our|her|two|his) )?[a-z -]+$/i.test(phrase.slice(0, action.index))
  )
    return;
  const many = /^(?:two|three|some)\b/i.test(phrase) || /s$/i.test(explicitSubject.word);
  let line = phrase.slice(0, action.index);
  if (/ing$/i.test(action.word) && !/\b(?:is|are|was|were|keeps?|been|started|while|after|before)\s*$/i.test(line))
    line += many ? "are " : "is ";
  line += phrase.slice(action.index);
  line = line[0]!.toUpperCase() + line.slice(1) + ".";
  return {
    role: "ai",
    text: line,
    visual: {
      title: "Your sentence",
      meaning: "",
      scene: "definition",
      context: true,
      cartoon: true,
      subject: line,
      example: line,
    },
  };
}

// Only explicit, short targets use the dictionary. "What does that mean?"
// must continue to point to the teacher's last sentence.
export function definitionFocus(input: string) {
  const q = input
    .normalize("NFC")
    .trim()
    .replace(/[?.!।]+$/gu, "")
    .replace(/[“”"‘’]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:please |could you |can you )+/i, "")
    .replace(
      /\s+(?:in (?:hindi|english|bengali|tamil|telugu|kannada|malayalam|marathi|punjabi|gujarati|odia|assamese|urdu)|(?:using|with) (?:a |an )?(?:picture|gif|cartoon|animation))$/i,
      "",
    );
  const word = (
    q.match(/^(?:क्या\s+)?([a-z][a-z'-]*(?: [a-z][a-z'-]*){0,2})\s+(?:है |का )?(?:मतलब|अर्थ)(?: क्या है)?$/iu)?.[1] ??
    q.match(/^what does (.+?) mean$/i)?.[1] ??
    q.match(/^(?:(?:what is (?:the )?)?meaning of|define|explain) (.+)$/i)?.[1] ??
    q.match(/^(.+?) का (?:मतलब|अर्थ)(?: क्या है| बताओ| बताइए)?$/u)?.[1] ??
    q.match(
      /^(?:show (?:me )?)?(?:(?:an?|the) )?(?:gif|picture|animation|cartoon) (?:of|for|about) (?:the word )?([a-z'-]+)$/i,
    )?.[1] ??
    ""
  )
    .replace(/^(?:the )?(?:word|phrase|idiom) /i, "")
    .trim()
    .toLowerCase();
  return /^[a-z][a-z'-]*(?: [a-z][a-z'-]*){0,3}$/.test(word) &&
    word.length >= 2 &&
    word.length <= 52 &&
    !/^(?:that|this|it|those|the last|your|my|me|again|please|how|why|what|which|a gif|in hindi|in english|the meaning|the sentence|the word|the example|a picture|a cartoon)\b/i.test(
      word,
    )
    ? word
    : "";
}

export function wordScene(term: string, meaning: string, example: string): ConversationTurn {
  const title = term[0]!.toUpperCase() + term.slice(1);
  const gloss = meaning.trim().replace(/[.!।]+$/u, "");
  const stop = /[\u0900-\u097F]/u.test(gloss) ? "।" : ".";
  return {
    role: "ai",
    text: title + ". " + gloss + stop + " " + example,
    visual: {
      title,
      scene: "definition",
      cartoon: true,
      subject: example,
      meaning: gloss + stop,
      example,
    },
  };
}
export function instantWord(student: string, language: string) {
  if (language !== "English" && language !== "Hindi") return;
  const term = definitionFocus(student);
  if (!term) return;
  const hindi = language === "Hindi";
  switch (term) {
    case "bike":
      return wordScene(term, hindi ? "Bike का मतलब साइकिल या मोटरसाइकिल हो सकता है" :
        "A bike can be a bicycle or a motorcycle", "I ride my bicycle to school.");
    case "serendipity":
      return wordScene(
        term,
        hindi ? "संयोग से कोई अच्छी चीज़ मिल जाना" : "Finding something good by chance",
        "I found a gold coin while looking for my keys. Pure serendipity!",
      );
    case "nostalgia":
      return wordScene(
        term,
        hindi
          ? "बीते हुए अच्छे दिनों की याद में खुशी और थोड़ी उदासी"
          : "A warm, slightly sad feeling about the past",
        "My old school photo filled me with nostalgia.",
      );
    case "frugal":
      return wordScene(
        term,
        hindi ? "सोच-समझकर पैसे खर्च करने वाला" : "Careful with money and avoiding waste",
        "My frugal friend takes the bus to save money.",
      );
    case "empathy":
      return wordScene(
        term,
        hindi ? "किसी और की भावनाओं को समझना और महसूस करना" : "Understanding and sharing someone else's feelings",
        "She showed empathy by listening to her sad friend.",
      );
    case "clumsy":
      return wordScene(
        term,
        hindi ? "जिससे चीज़ें अक्सर गिर जाती हैं" : "Often dropping things or bumping into them",
        "I felt clumsy when I spilled my tea.",
      );
    case "generous":
      return wordScene(
        term,
        hindi ? "खुशी से दूसरों को देने वाला" : "Happy to give or share",
        "My generous friend shared her pizza with me.",
      );
  }
  return;
}
// A last resort when the dictionary is unavailable. A concrete situation
// illustrates the shared sense, while each word keeps its own definition.
function wordFallback(term: string, language: string) {
  if (language !== "English" && language !== "Hindi") return;
  const repairs: Record<string, [string, string]> = {
    resourceful: ["Good at solving problems with what you have", "जो मौजूदा साधनों से समस्या का हल निकाल ले"],
    inventive: ["Good at coming up with new ideas", "नए तरीके सोचने वाला"],
    clever: ["Quick to think of a good solution", "अच्छा हल जल्दी सोच लेने वाला"],
    ingenious: ["Especially clever at finding unusual solutions", "अनोखा और समझदारी भरा हल निकालने वाला"],
    creative: ["Able to imagine and make new things", "नए विचारों से कुछ बनाने वाला"],
  };
  if (!Object.hasOwn(repairs, term)) return;
  const sense = repairs[term]!;
  return wordScene(
    term,
    sense[language === "Hindi" ? 1 : 0],
    "My " + term + " friend fixed a torn kite with an old bus ticket.",
  );
}
export async function illustratedWord(base: string, term: string, language: string, timeout: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const result = await fetch(base + "/api/ai/illustrated-word", {
      method: "POST",
      credentials: "include",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ term, language }),
    });
    if (result.status !== 200) return wordFallback(term, language);
    const data = await result.json();
    if (
      data?.term === term &&
      typeof data.example === "string" &&
      data.example.toLowerCase().includes(term) &&
      typeof data.meaning === "string" &&
      data.meaning.trim() &&
      data.example.length <= 160 &&
      data.meaning.length <= 180
    )
      return wordScene(term, data.meaning, data.example);
  } catch {
    /* The ordinary teacher and language routes remain available. */
  } finally {
    clearTimeout(timer);
  }
  return wordFallback(term, language);
}
