import {
  coachingTurn,
  flowControl,
  freshPrompt,
  meaningSource,
} from "./live-course";
import {
  quickLesson,
  requestedVisual,
  type ConversationTurn,
} from "./live-visuals";
import { definitionFocus } from "./cartoon-script";

const continuation =
  /^(?:okay?|ok|yes|yeah|sure|mh+m+|h+m+|yep|theek hai|accha+|achha|ठीक|go ahead|continue|oh|acha+|ji|haan|bolo|जी|हाँ|हां|ठीक है|चलिए|अच्छा|बोल(?:ो|िए)?|बताओ|क्या (?:बोल|कह|बता).*|what (?:can|should|do) i say|i don.t know what to say|kya bolu.*)[.?!। ]*$/iu;

// Only commands and requested teaching material may bypass the conversational model.
// Recognising a word in a learner's answer is not a request to start a drill.
export function immediateTurn(
  input: string,
  language: string,
  h: ConversationTurn[],
  rolePlay = false,
) {
  if (flowControl(input) === "next") return coachingTurn(input, language, h);
  if (continuation.test(input.trim())) return;
  const material =
    requestedVisual(input) ||
    definitionFocus(input) ||
    meaningSource(input, h) ||
    /(?:\b(?:what is|define|explain|what does|meaning of|another example|one more example|translate)\b|मतलब|अर्थ|कैसे (?:बोल|कह)|समझा|समझाइ|अंग्रेज़ी में)/iu.test(
      input,
    );
  if (!material) return;
  const lesson = quickLesson(input, language, h);
  if (lesson) return lesson;
  if (!rolePlay && !requestedVisual(input))
    return coachingTurn(input, language, h);
  return undefined;
}

function introduction(input: string) {
  const name =
    /(?:^|[.!।,]\s*)(?:mera (?:naam|nam) (?:hai )?|my name is |मेरा नाम )([\p{L}\p{M}'-]{2,30})(?=\s|[.,!।]|$)/iu.exec(
      input,
    )?.[1];
  if (!name || /^(?:hai|है|your|my|a|an)$/i.test(name)) return;
  const city =
    /(?:\b(?:i live in|i.m from|mai[n]?|mein)\s+|मैं )([\p{L}\p{M}'-]+(?: [\p{L}\p{M}'-]+)?)\s+(?:me(?:in)? reh|में रह)/iu.exec(
      input,
    )?.[1] ??
    /\bi (?:live in|am from) ([a-z'-]+(?: [a-z'-]+)?)(?=[.!।,]| and |$)/i.exec(
      input,
    )?.[1];
  const job =
    /(?:\b(?:i(?: am|['’]m) an?|mai[n]? ek|mein ek)\s+|मैं एक )([\p{L}\p{M}'-]+(?: [\p{L}\p{M}'-]+)?)(?=\s+(?:hu+n?|hoon|हूँ|हूं|in|from|and)\b|[.!।,]|$)/iu.exec(
      input,
    )?.[1];
  const student =
    /(?:\bstudent\b|विद्यार्थी|छात्र|स्टूडेंट)/iu.test(input) &&
    !/\b(?:not|never) (?:a )?student\b/i.test(input);
  return {
    name: name[0]!.toUpperCase() + name.slice(1),
    city,
    job: student ? "student" : job,
    student,
  };
}

export function ignoresIntroduction(input: string, answer: string) {
  const facts = introduction(input);
  if (!facts || input.includes("?")) return false;
  const { name, city, job, student } = facts;
  const lower = answer.toLowerCase();
  if (
    /\b(?:what(?: is|.s) your name|tell me your name)\b|आपका नाम क्या/iu.test(
      answer,
    )
  )
    return true;
  return (
    ![name, city, job].some((s) => s && lower.includes(s.toLowerCase())) &&
    !(
      student &&
      /study|subject|college|course|पढ़|विषय|छात्र|कॉलेज/iu.test(answer)
    )
  );
}

// A relevant English recast of a romanised introduction is usable even when
// the model omitted the short helper-language lead-in.
export function relevantRecast(input: string, answer: string) {
  const facts = introduction(input);
  return (
    !!facts &&
    !input.includes("?") &&
    /^[\x20-\x7E\s‘’“”–—]+$/u.test(answer) &&
    answer.toLowerCase().includes(facts.name.toLowerCase()) &&
    (!facts.student ||
      /\b(?:student|study|studying|course|subject|college)\b/i.test(answer)) &&
    !ignoresIntroduction(input, answer)
  );
}

function introReply(
  facts: NonNullable<ReturnType<typeof introduction>>,
  hi: boolean,
  h: ConversationTurn[],
) {
  const { name, city, job, student } = facts;
  const repeat = h.some((t) => t.role === "ai" && t.text.includes(name));
  const line =
    job && /^[a-z '-]+$/i.test(job)
      ? "I’m " +
        (/^[aeiou]/i.test(job) ? "an " : "a ") +
        job +
        (city ? " in " + city : "") +
        "."
      : city
        ? "I live in " + city + "."
        : "My name is " + name + ".";
  const ask = student
    ? repeat
      ? "Which class do you enjoy most?"
      : "What are you studying?"
    : job
      ? "What do you do on a typical day as " +
        (/^[aeiou]/i.test(job) ? "an " : "a ") +
        job +
        "?"
      : city
        ? "What do you like about " + city + "?"
        : "Where do you live?";
  return (
    (repeat
      ? name + ", "
      : hi
        ? "आपसे मिलकर अच्छा लगा, " + name + "। "
        : "Nice to meet you, " + name + ". ") +
    (repeat ? "" : (hi ? "इसे ऐसे कह सकते हैं। " : "") + "“" + line + "” ") +
    ask
  );
}

// This path is for failed, empty or invalid model responses only. Keep short
// continuations bound to the last substantive learner turn, never a turn index.
function recoverOnce(
  input: string,
  language: string,
  history: ConversationTurn[],
): string {
  const raw = input
    .trim()
    .replace(/[.!?।]+$/u, "")
    .trim();
  const hi = language === "Hindi";
  const facts = introduction(input);
  if (facts && !input.includes("?")) return introReply(facts, hi, history);
  const cue = history.findLast((t) => t.role === "ai")?.text ?? "";
  const continuing = continuation.test(raw);
  const previous = history
    .slice(-12)
    .findLast(
      (t) =>
        t.role === "user" && !continuation.test(t.text) && !flowControl(t.text),
    )?.text;
  const topic = continuing ? previous || cue : raw;
  if (continuing && /^(?:kaam|काम)[.?!। ]*$/iu.test(previous ?? ""))
    return hi
      ? "अपना काम बताने के लिए कह सकते हैं, “I work in sales.” आप क्या काम करते हैं?"
      : "For example, “I work in sales.” What kind of work do you do?";
  if (continuing && previous) {
    const intro = introduction(previous);
    if (intro?.student)
      return (
        (hi ? "अपने विषय का नाम जोड़िए। " : "") +
        "For example, “I study science.” Which subject would you put in that sentence?"
      );
  }
  // The learner already expressed a clear feeling. Ask about its cause
  // or consequence rather than asking for the definition of their sentence.
  const reaction =
    /^(?:my |our )([a-z'-]+) (?:made|makes) (?:me|us) (laugh|giggle|smile|cry)(?: .*)?$/i.exec(
      raw,
    );
  if (reaction) {
    const person = raw
      .replace(/ (?:made|makes) .*/i, "")
      .replace(/^my /i, "your ")
      .replace(/^our /i, "your ");
    if (reaction[2]?.toLowerCase() === "cry")
      return "What happened between you and " + person + "?";
    return (
      "What did " +
      person +
      " do that made you " +
      reaction[2]!.toLowerCase() +
      "?"
    );
  }
  if (/^(?:i|we) (?:laughed|giggled|smiled)(?: .*)?$/i.test(raw))
    return "What was so funny?";
  if (/^(?:kaam|काम)$/iu.test(raw))
    return (
      (hi ? "काम को अंग्रेज़ी में work कहते हैं। " : "Kaam means work. ") +
      "Do you mean your job or a task you need to finish?"
    );
  if (/^(?:आएगा|aayega)$/iu.test(raw))
    return (
      (hi ? "आएगा यानी will come। " : "Aayega means will come. ") +
      "For example, “He’ll come tomorrow.”"
    );
  if (/^(?:hi|hello|hey|नमस्ते)$/iu.test(raw))
    return (
      (hi ? "नमस्ते। " : "Hi! ") +
      (previous ? "Where would you like to pick up?" : "How’s your day going?")
    );
  if (
    /(?:तुम बताओ|आप बताओ|आप कैसे|how are you|how about you|what about you)/iu.test(
      raw,
    )
  )
    return hi
      ? "मैं ठीक हूँ, शुक्रिया। अंग्रेज़ी में आप पूछ सकते हैं, “How about you?”"
      : "I’m doing well, thanks for asking. How’s your day been?";
  if (
    /\b(?:not talking about|talking about|wanted to say|i was going to|i want to|because|but|and)$/i.test(
      raw,
    )
  )
    return "I caught “" + raw.slice(-55) + "…” What comes next?";
  if (
    /\b(?:make|earn|making|earning) (?:some |more )?money\b|पैसे कमाना/i.test(
      topic,
    )
  )
    return continuing
      ? (hi ? "कमाई की बात ऐसे शुरू कर सकते हैं। " : "") +
          "“I’d like to earn money by tutoring.” What skill could you use instead?"
      : "Are you looking for a job or hoping to earn money on your own?";
  if (/\b(?:job|career)\b.*\b(?:growth|grow|seekh|learn)/i.test(raw))
    return (
      (hi ? "नौकरी में आगे बढ़ने की बात ऐसे कह सकते हैं। " : "") +
      "“I’m looking for a job where I can learn and grow.” Which skill matters most to you?"
    );
  if (
    continuing &&
    /\b(?:what.*(?:study|subject)|college|studying)\b/i.test(cue)
  )
    return "For example, “I’m studying history.” Which subject do you study?";
  if (continuing && !previous && cue)
    return "Which part of “" + cue.slice(-90) + "” would you like help with?";
  if (continuing && !previous)
    return hi
      ? "आज किस बारे में बात करें?"
      : "What would you like to talk about?";
  if (!continuing) {
    const lesson = coachingTurn(input, language, history);
    if (
      lesson &&
      !/छोटा सा जवाब भी चलेगा|change one detail|एक बात बदलकर/i.test(lesson.text)
    )
      return lesson.text;
  }
  return freshPrompt(topic || raw, history);
}

export function recoverTurn(
  input: string,
  language: string,
  history: ConversationTurn[],
): string {
  const reply = recoverOnce(input, language, history);
  const recent = history.slice(-10).filter((t) => t.role === "ai");
  if (!recent.some((t) => t.text === reply)) return reply;
  // A repeated acknowledgement is often a request for a smaller step.
  const source = continuation.test(input)
    ? history.findLast(
        (t) =>
          t.role === "user" &&
          !continuation.test(t.text) &&
          !flowControl(t.text),
      )?.text
    : input;
  if (!source)
    return language === "Hindi"
      ? "किस शब्द में मदद चाहिए?"
      : "Which word can I help you with?";
  return freshPrompt(source, history);
}
