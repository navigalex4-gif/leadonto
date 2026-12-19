import { bound, readPractice, updatePractice, type Practice, type Address } from "./practice-memory";
export { readPractice, updatePractice, type Practice, type Address };
type Account = number | undefined;

export function resolveAddress(prefs: Practice, gender = ""): Address {
  if (prefs.address === "voice") return "neutral";
  if (prefs.address !== "profile") return prefs.address;
  if (/^(?:male|man|m)$/i.test(gender.trim())) return "masculine";
  if (/^(?:female|woman|f)$/i.test(gender.trim())) return "feminine";
  return "neutral";
}

// Recognise a direct voice/text preference. A quoted example or role-play character is not a setting.
export function spokenAddress(text: string, practiceExample = false): Address | undefined {
  const s = text.toLowerCase().replace(/’/g, "'").trim().replace(/[.!।]+$/, "").trim();
  const command = s.match(/^(?:please[, ]+)?(?:use |my pronouns are |i use |address me (?:as |with ))(she(?:[, /]+her)?|he(?:[, /]+him)?|they(?:[, /]+them)?|feminine|masculine|neutral|gender[- ]neutral)(?: pronouns| forms| language)?(?: for me)?$/);
  if (command) return /^(she|feminine)/.test(command[1]!) ? "feminine" : /^(he|masculine)/.test(command[1]!) ? "masculine" : "neutral";
  if (practiceExample) return undefined;
  if (/^(?:(?:i am|i'm) (?:a )?(?:female|woman|girl)|मैं (?:एक )?(?:महिला|लड़की|लड़की) ह[ूु][ँं]?|main (?:ek )?(?:ladki|mahila) hoo?n)$/.test(s)) return "feminine";
  if (/^(?:(?:i am|i'm) (?:a )?(?:male|man|boy)|मैं (?:एक )?(?:पुरुष|लड़का|लड़का) ह[ूु][ँं]?|main (?:ek )?(?:ladka|purush) hoo?n)$/.test(s)) return "masculine";
  return undefined;
}

export function addressInstruction(form: Address) {
  return (form === "neutral" ? "Use neutral sentence structures for the learner." :
    `Use ${form} agreement when addressing the learner and in first-person examples the learner will repeat. In English use “you” and, only when needed, ${form === "feminine" ? "she/her" : "he/him"} for the learner.`)
    + " Keep the coach’s own grammar separate. Never infer interests, ability, or social roles from this preference.";
}

export function rehearsal(text: string) {
  return /\b(?:repeat (?:after me|it|this|the|that|these)|say (?:it|this|that|the sentence)|try (?:it|again|saying|this)|your turn|finish (?:this|the) (?:sentence|line)|read (?:it|this|aloud)|practi[cs]e (?:this|saying|the)|now you|say aloud)\b|दोहराइए|दोहराएं|बोलिए|बोलें/i.test(text);
}

export function turnTiming(beginner: boolean, task: string, p: Practice) {
  const exercise = rehearsal(task);
  const learning = exercise || beginner || p.fluency <= -2;
  const longTask = task.trim().split(/\s+/).length >= 24;
  return { pauseMs: p.extraTime ? 1800 : exercise ? 900 : longTask ? 800 : learning ? 680 : 600,
    hintMs: p.extraTime || longTask ? 90000 : exercise ? 75000 : learning ? 65000 : 45000 };
}

export function incompleteEnding(text: string) {
  // ASR sometimes returns the repeated start of an unfinished sentence as a new clause.
  const clauses = text.toLowerCase().split(/[.!?।]+/).map(c => c.trim()).filter(Boolean);
  const tail = clauses.at(-1);
  return Boolean(tail && clauses.length > 1 && /\b(?:is|am|are|was|were|the|a|an|to|my|our|because|and|but)$/.test(tail)
    && clauses.at(-2)?.startsWith(tail + " "));
}

export function weakReply(text: string) {
  return /^(?:(?:great|nice|good|excellent|awesome)(?: job| work| effort| question| answer)?|(?:that['’]s |very |how )?(?:interesting|nice|great|wonderful)|i see|okay|thanks for sharing)?[ ,.!]*(?:what happened next|tell me more(?: about (?:it|that|yourself))?|can you (?:elaborate|tell me more)|what else)?[.!? ]*$/i.test(text.trim())
    || /\b(?:could|can) you (?:please )?(?:tell me (?:a bit )?more about |clarify )what you mean by\b/i.test(text);
}

export function adaptTurn(id: Account, text: string, kind: "coach" | "interview" | "check", needsHelp = false) {
  const p = readPractice(id);
  if (!p.learn || !text.trim()) return p;
  const words = text.trim().split(/\s+/).length;
  const developed = /\b(?:because|so that|for example|as a result|which meant|instead|although)\b|क्योंकि|इसलिए/i.test(text);
  const evidence = /\d+\s*(?:%|percent|days?|hours?|people|customers?|students?)|\b(?:saved|reduced|increased|improved|resolved|delivered|resulted|achieved)\b/i.test(text);
  // Single words and short replies can be complete answers in a live lesson.
  // Only real difficulty warrants extra help. Let comfortable new answers
  // retire a previous prompt for help even without a connector like "because".
  const recovering = kind === "coach" && p.fluency < 0 && words >= 5 && !needsHelp;
  const shift = needsHelp ? -1 : recovering || (words >= 10 && developed) ? 1
    : kind !== "coach" && words < 4 && !/[?]$/.test(text) ? -1 : 0;
  // Track only repeated, high-confidence patterns. Correct use retires a practice goal.
  const pastChange = /\byesterday[ ,]+i (?:go|come|do|see|meet|buy|take|eat|visit|work|play)\b/i.test(text) ? 1
    : /\byesterday[ ,]+i (?:went|came|did|saw|met|bought|took|ate|visited|worked|played)\b/i.test(text) ? -1 : 0;
  const agreementChange = /^(?:he|she) (?:go|do|have|work|want|like|live)\b/i.test(text.trim()) ? 1
    : /\b(?:he|she) (?:goes|does|has|works|wants|likes|lives)\b/i.test(text) ? -1 : 0;
  return updatePractice(id, {
    past: Math.max(0, bound(p.past + pastChange)), agreement: Math.max(0, bound(p.agreement + agreementChange)),
    turns: (p.turns + 1) % 120, fluency: bound(p.fluency + shift),
    evidence: kind === "coach" ? p.evidence : bound(p.evidence + (needsHelp ? -1 : evidence ? 1 : -1)) });
}

export function practiceFocus(p: Practice) {
  if (p.fluency <= -2) return "scaffold";
  if (p.evidence <= -2) return "example";
  if (p.evidence >= 2) return "tradeoff";
  return "standard";
}

// Try another technique periodically and avoid consecutive identical moves.
// The reward measures completed exercises and explicit learner feedback.
export function pickMove(p: Practice, index: number, previous?: number) {
  const start = (index + p.turns) % 4;
  const order = [0, 1, 2, 3].map(i => (start + i) % 4).filter(i => i !== previous);
  if (p.learn && p.turns % 4 !== 0) order.sort((a, b) => p.moves[b]! - p.moves[a]!);
  return order[0]!;
}

export function rateMove(id: Account, move: number | undefined, answer: string, task: string) {
  const p = readPractice(id);
  if (!p.learn || move === undefined || move < 0 || move > 3) return p;
  const negative = /\b(?:boring|more simply|simpler|too (?:hard|easy|difficult)|not helpful|change (?:the )?topic|something else|i (?:do not|don['’]?t) (?:get|understand)|skip)\b/i.test(answer);
  const positive = /\b(?:that helped|that helps|much clearer|more like this|i get it now|let['’]?s try another)\b/i.test(answer);
  const exercise = task.match(/(?:say|repeat|try saying|repeat after me)[ ,:.]*["“]([^"”]+)["”]/i)?.[1];
  const normalize = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const completed = Boolean(exercise && normalize(answer) === normalize(exercise));
  const developed = !answer.includes("?") && answer.trim().split(/\s+/).length >= 7
    && /\b(?:because|for example|instead|although|so that)\b/i.test(answer);
  const reward = negative ? -2 : positive || completed ? 2 : developed ? 1 : 0;
  if (!reward) return p;
  return updatePractice(id, { moves: p.moves.map((score, i) => i === move ? bound(score + reward) : score) });
}

export function coachingMove(p: Practice, index: number, selected = pickMove(p, index)) {
  const moves = [
    "Act as the listener in their situation and let them choose what to say next.",
    "Use one specific detail from their reply to build a realistic small surprise.",
    "If the wording needs work, offer one natural version. Continue the conversation using their idea.",
    "Respond like a curious friend to one detail and invite a reason or contrast.",
  ];
  const focus = p.fluency <= -2 ? "Use simple words. Accept a short answer and ask one easy follow-up about it. Give a complete example only if they need help."
    : p.evidence <= -2 ? "Invite one specific example or outcome from their life."
    : p.fluency >= 2 ? "Stretch them with a new audience or a more nuanced alternative." : "";
  const revisit = p.past >= 2 ? "When it fits, practise a past-tense verb in a story about yesterday."
    : p.agreement >= 2 ? "When relevant, model one third-person singular verb and invite one example." : "";
  return `${revisit} When it fits an ordinary practice turn: ${moves[selected]} ${focus}
Answer direct questions first. Accept a successful attempt and build on what they said. If they struggle, model the correction once and move forward. Never require another attempt. Never judge pronunciation from text. Do not stack questions or use filler praise, generic follow-ups or invented details. Let them stop or change topic freely.`;
}

export function recordDrill(id: Account, index: number, passed: boolean) {
  const p = readPractice(id);
  if (!p.learn) return;
  const review = p.review.filter(i => i !== index);
  if (!passed) review.push(index);
  updatePractice(id, { review: review.slice(-6), fluency: bound(p.fluency + (passed ? 1 : -1)) });
}

// Preserve explicit sorts and all filters. Only use saved role keywords to break relevance ties.
export function preferredJobs<T extends { title: string }>(jobs: T[], saved: { title: string }[]) {
  const tokens = (title: string) => new Set((title || "").toLowerCase().match(/[a-z]{3,}/g)
    ?.filter(t => !/^(the|and|for|with|hiring|urgent|job|jobs|opening|senior|junior|manager|executive|trainee|intern|remote|full|time)$/.test(t)));
  const weights = new Map<string, number>();
  for (const item of saved.slice(0, 30)) for (const token of tokens(item.title)) weights.set(token, (weights.get(token) ?? 0) + 1);
  const score = (title: string) => [...tokens(title)].reduce((s, t) => s + (weights.get(t) ?? 0), 0);
  return jobs.map(job => ({ job, rank: score(job.title) })).sort((a, b) => b.rank - a.rank).map(({ job }) => job);
}
