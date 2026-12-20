import type { ConversationTurn, VisualLesson } from "./live-visuals";
import { reasonLesson } from "./conversation-focus";

const normal = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
const ack =
  /^(?:ok(?:ay)?|mh+m+|h+m+|acha+|accha+|theek hai|achha|yes|yeah|yep|oh|sure|ठीक है|अच्छा(?: ठीक है)?|जी हाँ|जी|हाँ|ठीक|अच्छा जी)$/iu;
const needHelp =
  /(?:क्या (?:बोलू|बताऊ|कहू)|kya (?:bolu|boloo|batau)|what (?:do|can|should) i say|i don.t know what to say|i m stuck|समझ नहीं आ)/iu;
export function flowControl(s: string) {
  const line = normal(s);
  if (/^(?:0{1,2}[:.]0{2}|[.?!…\s]+|\[(?:noise|silence|music)\])$/i.test(s.trim())) return "noise";
  if (
    /^(?:please |just |can you )?(?:hold(?: on)?|pause(?: (?:this |the )?(?:call|conversation|session))?|wait(?: a (?:minute|second|moment))?|one second|(?:एक मिनट |ज़रा |थोड़ा )?(?:रुको|रुकिए|ठहरो)|ruk jao|ruko|ek minute)(?: please| a moment| for a second)?$/iu.test(
      line,
    )
  )
    return "pause";
  if (
    /(?:^| )(?:आगे (?:बढ़ो|बढो|बढ़िए|चलो|बढ़ें)|a+ge (?:badho|bado|chalo)|विषय बदलो|अगला सवाल|stop repeating(?: yourself)?|you keep repeating|you are repeating|move on|go to the next (?:topic|question)|(?:change|switch) (?:the )?(?:topic|subject))(?: yaar| यार| हो गया| अब| please| now)*$/iu.test(
      line,
    ) &&
    !/\b(?:how do|what does|meaning|translate|when|should i|want to|can t|couldn t|don t|won t)\b/.test(line)
  )
    return "next";
  if (
    /^(?:please |let s )?(?:next(?: topic| question| lesson)?|skip(?: this| it)?|new topic|something else|दूसरा सवाल|बस हो गया)(?: please)?$/i.test(
      line,
    )
  )
    return "next";
  return;
}
const questions = [
  "What do you like to cook?",
  "Which city would you like to visit?",
  "How do you usually get to work or school?",
  "What do you enjoy doing after dinner?",
  "Who makes you laugh?",
  "What did you buy the last time you went shopping?",
  "What do you like about your neighbourhood?",
  "Which sport would you like to try?",
  "How do you spend a rainy day?",
  "Imagine we’re at a café. What would you like to order?",
  "What’s one thing you want to learn this year?",
  "How would you invite a friend to lunch?",
];
const asked = (question: string, h: ConversationTurn[]) =>
  h.slice(-24).some((x) => x.role === "ai" && normal(x.text).includes(normal(question)));
function nextQuestion(h: ConversationTurn[]) {
  const i = h.filter((x) => x.role === "ai").length % questions.length;
  return [...questions.slice(i), ...questions.slice(0, i)].find((q) => !asked(q, h)) ?? questions[i]!;
}
const modelLine = (h: ConversationTurn[]) => h.findLast((x) => x.role === "ai");
const meaningRequest =
  /(?:what (?:does|did) (?:that|this|it|this sentence|that sentence) mean|what is (?:its|the) meaning|translate (?:that|this|it)|इसका (?:क्या )?मतलब(?: क्या है)?|इसका अर्थ क्या है|iska (?:kya )?matlab(?: kya hai)?)(?: in hindi| please)?[.?!। ]*$/iu;
export function meaningSource(student: string, h: ConversationTurn[]) {
  const m = meaningRequest.exec(student);
  if (!m) return;
  const exact = student
    .slice(0, m.index)
    .trim()
    .replace(/^["“]|["”]$/g, "");
  if (exact && !/^(?:please|sir|ma.am|so|and|ok|okay)[., ]*$/i.test(exact)) return exact;
  for (const t of h.slice(-12).reverse()) {
    if (t.role !== "ai") continue;
    const phrase = t.visual?.example || t.text;
    const lines = phrase.match(/[a-z][a-z ’'“”,\-]{4,}[.?!]?/gi);
    const relevant = lines
      ?.map((x) => x.trim())
      .filter(
        (x) =>
          !meaningRequest.test(x) &&
          !/(?:say (?:that|it) again|repeat|didn.t catch|give it a go|try it|example from your day)/i.test(x),
      );
    if (relevant?.length) return relevant.at(-1);
  }
  return;
}
// Blank spaces are silent when read aloud. Keep a useful spoken question
// if the model tacks a worksheet onto it. Explicit quizzes still work.
export function spokenPractice(reply: string, student: string): string {
  const placeholder = /(?:[\[<{](?:your |a |an )?(?:name|job|occupation|profession|city|hobby|answer|topic|place|subject|reason|activity)[\]}>]|\bmy name is your name\b|\bi(?: am|.m) (?:an? )?your (?:job|profession|occupation)\b|मेरा नाम आपका नाम|मैं पेशा हूँ)/iu;
  if(placeholder.test(reply)) return "";
  const gap = /(?:_{2,}|\[\s*(?:blank|word)?\s*\]|(?:^|\s)_{1}(?=\s|[.!?])|\bfill[ -](?:in[ -])?(?:the[ -])?(?:blanks?|gaps?)\b|खाली जगह भर)/iu;
  const said = normal(student);
  const echo = said.split(" ").length >= 4 && !student.includes("?") &&
    !/\b(?:help|pronounce|repeat|rehearse|practise|practice|correct|translate)\b/i.test(student) &&
    normal(reply).includes(said) &&
    /\b(?:try (?:saying|repeating)|repeat (?:it|that|after me)|say it again|you (?:can|could) say|give it a go)\b/i.test(reply);
  if (!gap.test(reply) && !echo) return reply;
  if (/\b(?:quiz|gap|blanks?|fill in|missing word|cloze)\b|खाली जगह|रिक्त स्थान/iu.test(student))
    return reply.replace(/_+|\[\s*(?:blank|word)?\s*\]/gi, " blank ").replace(/ +/g, " ").trim();
  const sentences: string[] = reply.match(/[^.!?।]+[.!?।]+/gu) ?? [];
  return sentences.find(s => s.includes("?") && !gap.test(s) &&
    !/\b(?:repeat|try again|can you finish|can you complete)\b/i.test(s))?.trim() ?? "";
}

export function genericDrill(response: string, input: string) {
  if (/\bbecause\b|missed (?:my|the) bus|बस छूट|क्योंकि/i.test(input)) return false;
  return /(?:I was late because I missed the bus|give me one example from your day|start with [“”"]?this morning|try adding a reason|use because to give a reason|start the second part with|पिछले उदाहरण को एक बार|सवाल छोटा करके)/i.test(
    response,
  );
}
export function freshPrompt(student: string, h: ConversationTurn[]) {
  const line = student.trim().replace(/[.?!।]+$/u, "");
  if (flowControl(line) === "next") return nextQuestion(h);
  if (!line || ack.test(normal(line)) || needHelp.test(line)) {
    const prior=h.findLast(t=>t.role==="user" && !ack.test(normal(t.text)) && !needHelp.test(t.text) && !flowControl(t.text));
    if (!prior) return nextQuestion(h);
    return "Which part of “"+prior.text.slice(0,70)+"” would you like to practise?";
  }
  if (/^(?:hi|hey|hello|good morning)$/i.test(line)) return "Hi! How are you doing?";
  if (/^(?:a|an|the) \S+$/i.test(line)) return "I heard “"+line+"”. How does that fit into what you meant?";
  const work=/^i (?:work|study|speciali[sz]e) (?:in |at )?(.{2,48})$/i.exec(line)?.[1];
  if (work) return "What does a typical day in "+work+" look like?";
  const topic = line.match(
    /^(?:(?:i (?:love|like|enjoy|play|study|work in|live in|am learning)|my hobby is) )?([a-z][a-z'-]*(?: [a-z'-]+){0,3})$/i,
  )?.[1];
  const choices: string[] = [];
  const hobby = /^I (?:like|enjoy|love) ([a-z][a-z'-]+ing(?: [a-z][a-z'-]+){0,8})$/i.exec(line)?.[1];
  if (hobby && !/\b(?:because|so|and|but|when|that|myself|me|i|we)\b/i.test(hobby)) {
    const action = hobby.replace(/\bmy\b/gi, "your").replace(/\bour\b/gi, "your");
    choices.push("What do you enjoy most about " + action + "?", "How did you get into " + action + "?");
  }
  if (
    topic &&
    !/^(?:i|my|this|the|he|she|we|they|it|is|how|what|why|can|do|please|a|to|mujhe|mera|you|could|will|was|that)\b/i.test(
      topic,
    )
  )
    choices.push("How did you get into " + topic + "?", "What would you like to say about " + topic + "?");
  if (/^I (?:accidentally )?(?:spilled|spilt|fell|tripped|slipped|dropped|lost|broke|missed|forgot|hurt)\b/i.test(line))
    choices.push("Oh no! What did you do next?", "Was anyone there to help?");
  if (/^I (?:felt|feel|am feeling)\b/i.test(line)) choices.push("What made you feel that way?");
  if (/^I (?:went|saw|played|met|had|watched|made|did|ate|visited|got)\b/i.test(line))
    choices.push("What happened next?", "Who was with you?");
  if (
    line.length < 85 &&
    !student.includes("?") &&
    /^I (?:can|want to|would like to|plan to|hope to)\b/i.test(line)
  )
    choices.push("What would be your first step?", "How could a friend help you do that?");
  const fragment = line.split(/[,।.!?]/).filter(Boolean).at(-1)?.trim().slice(0,64) || line.slice(0,64);
  choices.push("What did you mean by “"+fragment+"”?", "Could you give me an example of “"+fragment+"”?");
  return choices.find((q) => !asked(q, h)) ?? "Let’s stay with “"+fragment+"”. Which part would you like help saying in English?";
}
function teacher(
  text: string,
  title?: string,
  example?: string,
  meaning = "",
  scene: VisualLesson["scene"] = "definition",
): ConversationTurn {
  return {
    role: "ai",
    text,
    ...(title && example
      ? { visual: { title, meaning, example, scene, subject: example, cartoon: scene === "definition" } }
      : {}),
  };
}
const mini: Record<string, [string, string, string, string]> = {
  "computer system": [
    "A computer system includes the parts and programs that work together.",
    "कंप्यूटर के पुर्ज़े और प्रोग्राम जो मिलकर काम करते हैं।",
    "I use a computer at work.",
    "What do you use your computer for?",
  ],
  typing: [
    "Typing means writing with a keyboard.",
    "कीबोर्ड पर लिखना।",
    "I’m typing a message.",
    "Who are you writing to?",
  ],
  boss: [
    "Your boss is the person who manages your work.",
    "काम पर आपके प्रबंधक को boss कहते हैं।",
    "I spoke to my boss today.",
    "What would you like to say to your boss?",
  ],
  university: [
    "A university is a place where you can study for a degree.",
    "विश्वविद्यालय में आप डिग्री की पढ़ाई करते हैं।",
    "I study at a university.",
    "What would you like to study?",
  ],
  "unrequited love": [
    "You love someone, but they don’t feel the same way.",
    "एकतरफ़ा प्यार में दूसरा व्यक्ति वैसा महसूस नहीं करता।",
    "The film is about unrequited love.",
    "Do you know a song about that?",
  ],
  bell: [
    "A bell makes a ringing sound.",
    "घंटी को अंग्रेज़ी में bell कहते हैं।",
    "I heard the doorbell.",
    "Who was at the door?",
  ],
  zero: [
    "Zero means nothing when counting.",
    "शून्य को अंग्रेज़ी में zero कहते हैं।",
    "Our team scored zero points.",
    "How many points did the other team score?",
  ],
};
const translations: Record<string, string> = {
  "i was late because i missed the bus": "मेरी बस छूट गई, इसलिए मुझे देर हो गई।",
  "i missed the bus": "मेरी बस छूट गई।",
  "what about yours": "और आपका दिन कैसा रहा?",
  "how s your day going": "आपका दिन कैसा चल रहा है?",
  "what did you have for breakfast": "आपने नाश्ते में क्या खाया?",
  "what did you eat": "आपने क्या खाया?",
  "this morning i had breakfast": "मैंने आज सुबह नाश्ता किया।",
  "this morning i ate breakfast": "मैंने आज सुबह नाश्ता किया।",
  "what does this mean": "इसका मतलब क्या है?",
  "what do you like to cook": "आपको क्या बनाना पसंद है?",
};
export function coachingTurn(
  student: string,
  language: string,
  h: ConversationTurn[],
): ConversationTurn | undefined {
  const raw = student.trim().replace(/[.!?।]+$/u, ""),
    line = normal(raw),
    last = modelLine(h);
  const hi = language === "Hindi";
  const cue = last?.text ?? "";
  const seen = (q: string) => asked(q, h);
  const advance = (q: string) => (seen(q) ? freshPrompt(student, h) : q);
  if (flowControl(student) === "next")
    return teacher(
      (hi && /आगे|aage/i.test(raw) ? "ठीक है, अब नया सवाल। " : "Let’s change topics. ") + nextQuestion(h),
    );
  const ref = meaningSource(student, h);
  if (hi && ref && Object.hasOwn(translations, normal(ref))) {
    const gloss = translations[normal(ref)]!;
    const pair = reasonLesson(ref);
    if (pair?.link)
      return { role: "ai", text: gloss + " Here, “because” connects the delay to its cause.", visual: pair };
    return teacher(gloss, "Meaning", ref, gloss);
  }
  if (meaningRequest.test(student) && !ref && hi)
    return teacher(
      "किसी बात का अर्थ पूछने के लिए आप कह सकते हैं, “What does this mean?”",
      "Asking for meaning",
      "What does this mean?",
      "इसका मतलब क्या है?",
      "talk",
    );
  if (
    /^(?:one more chance|let me try again|can i try again|एक और मौका चाहिए|ek aur mauka chahiye|एक बार और मौका दो)$/i.test(
      line,
    )
  )
    return teacher("Of course. Another chance is yours. Take your time.");
  if (/^(?:it s good|good|fine|i m good) what about(?: you)?$/i.test(line))
    return teacher(
      "I’m doing well, thanks for asking. What made your day good?",
      "Returning a question",
      "I’m good, thanks. How about you?",
      "",
      "talk",
    );
  if (
    /^(?:what (?:is|does) (?:the word )?boss(?: mean)?|(?:i miss(?:ed)? (?:the|my) boss )?what is (?:a )?boss|boss का मतलब क्या है)$/i.test(
      line,
    )
  ) {
    return teacher(
      (hi ? mini.boss![1] : mini.boss![0]) + " “I miss my boss” means I wish they were here.",
      "Boss",
      "I miss my boss.",
      hi ? mini.boss![1] : mini.boss![0],
      "talk",
    );
  }
  if (
    /^(?:this morning |today |today morning )?i (?:have |just )?(?:had|ate|finished|made) (?:my )?breakfast(?: this morning| today)?$/i.test(
      line,
    )
  ) {
    const q = advance("What did you have for breakfast?");
    return teacher(
      (seen("What did you have for breakfast?") ? "" : "“I had breakfast” sounds natural. ") + q,
      "Breakfast",
      raw + ".",
      hi ? "नाश्ता करना।" : "Your first meal of the day.",
    );
  }
  if (
    /what did you (?:have|eat)(?: for breakfast)?\?/i.test(cue) &&
    !/[?]/.test(student) &&
    /^(?:(?:i (?:had|ate)|just) )?(?:some |a |an |two )?(?:poha|eggs?|toast|paratha\w*|upma|sandwich\w*|milk|fruit|oats|tea|chai|idli\w*|dosa\w*|rice|banana\w*|bread|coffee|cereal|puri|chapati\w*|yogh?urt|apples?)\b/i.test(
      line,
    ) &&
    line.length < 64
  ) {
    const food = raw.replace(/^(?:I (?:had|ate)|just)\s+/i, "").toLowerCase();
    const example = "I had " + food + " for breakfast.";
    return teacher("You could say, “" + example + "” " + advance("Who made it?"), "Breakfast", example);
  }
  if (/^(?:i am|i m) (?:very )?(?:glad|happy|pleased) to (?:join|be (?:at|in)) (?:this|the) meeting$/i.test(line))
    return teacher(
      "That’s a warm opening. " + advance("What would you like to discuss in the meeting?"),
      "Joining a meeting",
      "I’m glad to join the meeting.",
      "",
      "talk",
    );
  if (/^(?:(?:i|i like to|i like|i love|i want to) )?play(?:ing|ed)? basketball$/i.test(line)) {
    const ex = /played/i.test(line)
      ? "I played basketball."
      : /want to/.test(line)
        ? "I want to play basketball."
        : /like|love/.test(line)
          ? "I like playing basketball."
          : "I play basketball.";
    return teacher("“" + ex + "” " + advance("Who do you play with?"), "Basketball", ex);
  }
  if (/^(?:i m|i am) happy with (?:this|my|the) score$/i.test(line))
    return teacher(advance("What was the score?"), "Happy with the result", raw + ".", "", "emotion");
  if (/^(?:मुझे भारत जाना है|mujhe (?:bharat|india) jana hai)$/iu.test(line))
    return teacher(
      "In English, “I want to go to India.” " + advance("Which city in India would you visit first?"),
      "Travel plans",
      "I want to go to India.",
      "मुझे भारत जाना है।",
    );
  if (line === "india") return teacher(advance("Which part of India would you like to talk about?"));
  if (/^(?:mera naam hai|मेरा नाम है|my name is)$/iu.test(line))
    return teacher(
      "Start with “My name is” and add your name. What’s your name?",
      "Introducing yourself",
      "My name is …",
      "",
      "talk",
    );
  const intro =
    /^(?:mera naam (?:hai )?([a-z]{2,24})(?: hai)? (?:aur )?(?:mujhe )?|मेरा नाम ([\u0900-\u097F]+) है और मुझे )(.{2,35}?) (?:karna |करना )?pasand hai$/i.exec(
      line,
    );
  if (intro && /^[a-z ]+$/i.test(intro[3]!)) {
    const given = intro[1] ?? intro[2]!;
    const name = given[0]!.toUpperCase() + given.slice(1);
    const activity = intro[3]!;
    const ex = "My name is " + name + ", and I like " + activity + ".";
    const q = activity === "cooking" ? "What do you like to cook?" : "When do you make time for " + activity + "?";
    return teacher("In English, “" + ex + "” " + advance(q), "Introducing yourself", ex, "", "talk");
  }
  if (/^(?:mujhe|मुझे)$/iu.test(line))
    return teacher(
      hi
        ? "मुझे के बाद अपनी बात जोड़िए। जैसे, “I want to learn.” What do you want to do?"
        : "What do you want to do?",
    );
  const term =
    (
      {
        यूनिवर्सिटी: "university",
        "एक तरफा प्यार": "unrequited love",
        "एकतरफा प्यार": "unrequited love",
        ghanti: "bell",
        घंटी: "bell",
        शून्य: "zero",
      } as Record<string, string>
    )[line] ?? line;
  if (typeof term === "string" && Object.hasOwn(mini, term)) {
    const [en, meaning, ex, q] = mini[term]!;
    const gloss = hi ? meaning : en;
    return teacher(
      (seen(ex) ? "" : gloss + " “" + ex + "” ") + advance(q),
      term[0]!.toUpperCase() + term.slice(1),
      ex,
      gloss,
    );
  }
  if (needHelp.test(line) || /^(?:i m confused|what should i say now|aur ek baat boli thi)$/iu.test(line)) {
    const sample = last?.visual?.example;
    if (
      sample &&
      !last?.visual?.link &&
      sample.length < 100 &&
      !seen("Change one detail") &&
      !seen("एक बात बदलकर")
    )
      return teacher(
        (hi ? "एक बात बदलकर बोलिए। " : "Change one detail in this example. ") +
          sample +
          " " +
          advance("How would you say it about yourself?"),
      );
    return teacher(freshPrompt("okay",h));
  }
  if (
    ack.test(line) &&
    last &&
    !/please go ahead|i.m listening|^would you like|^do you (?:like|want|have)|^can you|^shall we|बोलो|go ahead/i.test(
      cue,
    )
  ) {
    if (/this morning.*action/i.test(cue) && !seen("What did you do after waking up?"))
      return teacher(
        "For example, “I had breakfast.” What did you do after waking up?",
        "Breakfast",
        "I had breakfast.",
      );
    if (/what do you like to cook/i.test(cue) && !seen("tea or rice"))
      return teacher("Which is easier for you to make, tea or rice?");
    return teacher(freshPrompt("okay",h));
  }
  return;
}

// Only explicit requests start billable media generation. A follow-up
// refers to the last example, never to an unrelated earlier illustration.
export function mediaRequest(
  text: string,
  h: ConversationTurn[],
): { kind: "video" | "picture"; request: string; reply?: ConversationTurn } | undefined {
  const clean = text.trim().replace(/[.?!।]+$/u, "");
  const m =
    /^(?:(?:please|can you|could you|i want to|i want|i need) )?(?:(?:show|make|create|generate|draw|give|play|send|see)(?: me)? )?(?:an? |the )?(?:short |funny |animated |muse )?(video|clip|picture|photo|image|pic)(?: (?:of|for|showing|about) (.+)| (please|again))?$/i.exec(
      clean,
    );
  const hindi = /^(?:मुझे |इसका |इसकी )?(वीडियो|चित्र|तस्वीर|फोटो)(?: बना दो| दिखाओ| दिखाइए| बनाओ)$/u.exec(clean);
  if (!m && !hindi) return;
  const kind = /^(?:video|clip|वीडियो)$/i.test(m?.[1] ?? hindi?.[1] ?? "") ? "video" : "picture";
  const focus = m?.[2]?.trim();
  if (!focus || /^(?:it|that|this|the same|this example|your example|that sentence)$/i.test(focus)) {
    const last = modelLine(h);
    if (!last?.visual) return;
    return {
      kind,
      request: "Show the previous visual",
      reply: { role: "ai", text: last.visual.example || last.text, visual: { ...last.visual } },
    };
  }
  return { kind, request: "Show me a " + (kind === "video" ? "cartoon" : "picture") + " of " + focus + "." };
}
