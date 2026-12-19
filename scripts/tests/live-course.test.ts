import test from "node:test";
import assert from "node:assert/strict";
import {
  coachingTurn,
  spokenPractice,
  flowControl,
  freshPrompt,
  meaningSource,
  genericDrill,
} from "../../artifacts/edubharat/src/lib/live-course";
import { createPlan } from "../../artifacts/edubharat/src/lib/cartoon-script";
import type { ConversationTurn } from "../../artifacts/edubharat/src/lib/live-visuals";

test("the breakfast answer completes the task, then details lead to a different question", () => {
  const h: ConversationTurn[] = [
    { role: "ai", text: "Sure, try this This morning I ate breakfast. Give it a go." },
  ];
  const a = coachingTurn("This morning, I had breakfast.", "Hindi", h)!;
  assert.match(a.text, /what did you (?:have|eat)/i);
  assert.doesNotMatch(a.text, /bus|because|try this|give it a go/i);
  const plan = createPlan(a.visual!, a.visual!.example);
  assert.deepEqual([plan.action, plan.prop, plan.place], ["eat", "meal", "kitchen"]);
  const b = coachingTurn("Poha and tea.", "Hindi", [...h, a])!;
  assert.match(b.text, /poha and tea/i);
  assert.doesNotMatch(b.text, /what did you (?:have|eat)/i);
  assert.equal(createPlan(b.visual!, b.visual!.example).prop, "meal");
});
test("the transcript's commands outrank a drill, without swallowing ordinary sentences", () => {
  for (const q of ["Hold.", "hold on please", "एक मिनट रुकिए", "pause the call"])
    assert.equal(flowControl(q), "pause", q);
  for (const q of [
    "I was miss. अरे आगे बढ़ो यार, हो गया.",
    "aage badho",
    "Next topic please",
    "stop repeating yourself",
  ])
    assert.equal(flowControl(q), "next", q);
  for (const q of ["I hold a book.", "The next day I went home.", "What does hold mean?", "I can't wait!"])
    assert.equal(flowControl(q), undefined);
  assert.equal(flowControl("00:00"), "noise");
  const h: ConversationTurn[] = [
    { role: "ai", text: "Use because to give a reason. For example, I was late because I missed the bus." },
  ];
  const replies = new Set<string>();
  for (const q of ["आगे बढ़ो", "Okay.", "Acha", "Mhmm.", "next", "yes", "क्या बोलूं?", "Oh."]) {
    const next = coachingTurn(q, "Hindi", h)!;
    assert(next, q);
    assert.doesNotMatch(next.text, /I missed the bus|^Try adding|this morning/i);
    assert(!replies.has(next.text));
    replies.add(next.text);
    h.push({ role: "user", text: q }, next);
  }
});
test("a new topic wins over old instructions, including short Hindi and Hinglish replies", () => {
  const h: ConversationTurn[] = [{ role: "ai", text: "What’s your reason? Start with I was late because" }];
  for (const [u, w] of [
    ["computer system", "computer"],
    ["typing", "typing"],
    ["I am very glad to join the meeting.", "meeting"],
    ["play basketball", "basketball"],
    ["mera naam Priya hai aur mujhe cooking karna pasand hai.", "cook"],
    ["मुझे भारत जाना है।", "India"],
    ["I miss the boss. What is boss?", "boss"],
    ["एक तरफा प्यार", "unrequited"],
    ["यूनिवर्सिटी", "university"],
    ["एक और मौका चाहिए।", "chance"],
  ] as const) {
    const r = coachingTurn(u, "Hindi", h)!;
    assert(r, u);
    assert(r.text.toLowerCase().includes(w.toLowerCase()), u);
    assert(!/missed the bus|try adding|this morning/i.test(r.text));
  }
});
test("an explicit meaning request beats older references and prior responses", () => {
  const q = "I was late because I missed the bus. What does it mean?";
  const h: ConversationTurn[] = [{ role: "ai", text: "What did you eat?" }];
  assert.equal(meaningSource(q, h), "I was late because I missed the bus.");
  assert.match(coachingTurn(q, "Hindi", h)!.text, /बस छूट/);
  assert.equal(meaningSource("What does this mean?", h), "What did you eat?");
  assert.equal(meaningSource("It was amazing.", h), undefined);
  assert(
    genericDrill(
      "Use because to give a reason. For example, I was late because I missed the bus.",
      "I enjoy coding.",
    ),
  );
  assert(!genericDrill("I was late because I missed the bus.", "What does because mean?"));
});
test("generic coaching is replaced even when a provider is down", () => {
  const h: ConversationTurn[] = [];
  for (let i = 0; i < 8; i++) {
    const x = freshPrompt("okay", h);
    assert(!h.some((v) => v.text === x));
    h.push({ role: "ai", text: x });
  }
  assert.match(freshPrompt("pottery", h), /pottery/i);
});

test("keep a relevant question instead of voicing or illustrating a missing word", () => {
  const line = "I enjoy growing vegetables on my balcony.";
  const question = "What kind of vegetables do you grow?";
  assert.equal(spokenPractice(question + " Try saying, I grow ____ on my balcony. Fill in the blank.",line),question);
  assert.equal(spokenPractice("Try saying, I grow ____ on my balcony.", line),"");
  assert.equal(spokenPractice("I ___ apples.", "Give me a fill in the blank quiz."), "I blank apples.");
  assert.equal(spokenPractice("I drew a blank.",line),"I drew a blank.");
  const first = freshPrompt(line, []);
  assert.match(first, /growing vegetables on your balcony/);
  assert.notEqual(first, freshPrompt(line, [{role:"ai",text:first}]));
});

test("a successful sentence advances, while genuine corrections and pronunciation requests remain intact", () => {
  const line = "I spilled coffee on my lap.";
  const echo = "Sorry about that! You can say, I spilled coffee on my lap. Try repeating it.";
  assert.equal(spokenPractice(echo,line),"");
  assert.match(freshPrompt(line,[]), /what did you do next/i);
  assert.equal(spokenPractice(echo,"I spill coffee on my lap yesterday."),echo);
  assert.equal(spokenPractice(echo,"Help me pronounce this sentence."),echo);
  const turn = {title:"My sentence",meaning:"",example:line,scene:"definition" as const};
  assert.equal(createPlan(turn,line).place,"kitchen");
  assert.equal(createPlan({...turn,example:"I spilled coffee at the beach."},"I spilled coffee at the beach.").place,"beach");
});
