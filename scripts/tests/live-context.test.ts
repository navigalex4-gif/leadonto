import test from "node:test";
import assert from "node:assert/strict";
import {
  createPlan,
  illustrationFor,
  refinedPlan,
  definitionFocus,
} from "../../artifacts/edubharat/src/lib/cartoon-script";
import {
  teacherTurn,
  type ConversationTurn,
} from "../../artifacts/edubharat/src/lib/live-visuals";
import {
  freshPrompt,
  spokenPractice,
} from "../../artifacts/edubharat/src/lib/live-course";
import {
  immediateTurn,
  recoverTurn,
  ignoresIntroduction,
  relevantRecast,
} from "../../artifacts/edubharat/src/lib/turn-context";

const intro = "Mera naam Meera hai. Main Pune me rehti hu. Main ek student hu.";
const wrong = "छोटा सा जवाब भी चलेगा। Who makes you laugh?";
const history: ConversationTurn[] = [
  { role: "user", text: "I want to learn how to make money." },
  { role: "ai", text: "What would be your first step?" },
];
function visual(input: string, reply: string) {
  return illustrationFor(teacherTurn(reply, true, input), input, history);
}
test("a teacher question after a Hindi prefix does not become a learner example", () => {
  assert.equal(visual(intro, wrong), undefined);
  assert.equal(
    visual("hello", "ठीक है। What did you eat for lunch?"),
    undefined,
  );
  assert.equal(
    visual("I spilled my coffee.", "अरे! Did you take the bus?")?.subject,
    "I spilled my coffee.",
  );
});
test("a genuine laugh has no sports props, even if a planner quotes the correct word", () => {
  const line = "My sister made me laugh.";
  assert.match(recoverTurn(line, "English", history), /your sister.*laugh/i);
  assert.match(
    recoverTurn("My classmate made us smile.", "English", history),
    /your classmate.*smile/i,
  );
  const lesson = visual(line, "What did she say?")!;
  assert.ok(lesson);
  const p = createPlan(lesson, line);
  assert.deepEqual([p.action, p.mood, p.prop], ["react", "delighted", "none"]);
  const bad = {
    ...p,
    anchor: "laugh",
    prop: "ball",
    action: "play",
    place: "park",
    cue: "Catch!",
    payoff: "Goal!",
  };
  const result = refinedPlan(bad, p) ?? p;
  assert.deepEqual([result.action, result.prop], ["react", "none"]);
  assert.doesNotMatch(result.cue + result.payoff, /catch|goal/i);
  assert.equal(refinedPlan({ ...bad, anchor: "me" }, p), undefined);
});
test("a completed introduction keeps the name, city and occupation on an outage", () => {
  for (const h of [history, Array(8).fill(history).flat(), []]) {
    const r = recoverTurn(intro, "Hindi", h);
    assert.match(r, /Meera/);
    assert.match(r, /Pune/);
    assert.match(r, /student/i);
    assert.match(r, /study|subject|course|studying/i);
    assert.doesNotMatch(r, /laugh|cook|shopping|your name/i);
    assert.ok(ignoresIntroduction(intro, wrong));
    assert.ok(
      !ignoresIntroduction(
        intro,
        "Nice to meet you, Meera. What are you studying?",
      ),
    );
    const lesson = visual(intro, r)!;
    assert.ok(lesson);
    assert.match(lesson.example, /student/i);
    assert.equal(createPlan(lesson, lesson.example).place, "school");
  }
  const other = recoverTurn(
    "My name is Adil. I live in Kochi. I am an engineer.",
    "English",
    history,
  );
  assert.match(other, /Adil/);
  assert.match(other, /engineer/i);
  assert.doesNotMatch(other, /Meera|study|student/);
});
test("no prewritten dialogue preempts the model for ordinary answers or requests for help", () => {
  for (const s of [
    intro,
    "hello",
    "हाँ",
    "बोल.",
    "क्या बोलू बताओ?",
    "A board",
    "I had breakfast this morning.",
    "I like playing basketball.",
  ])
    assert.equal(immediateTurn(s, "Hindi", history), undefined, s);
  assert.ok(immediateTurn("next topic", "Hindi", history));
  assert.ok(
    immediateTurn("Show me a GIF of a cat juggling apples.", "Hindi", history)
      ?.visual,
  );
});
test("short answers stay on the current topic and unfinished speech gets repaired", () => {
  assert.doesNotMatch(
    freshPrompt("hello", history),
    /interests you|shopping|cook|after dinner/i,
  );
  assert.match(recoverTurn("kaam", "Hindi", history), /work/i);
  assert.match(recoverTurn("A board", "English", history), /board/i);
  assert.match(
    recoverTurn("क्या बोलू बताओ?", "Hindi", history),
    /money|earn|कमाना|पैस/i,
  );
  assert.match(
    recoverTurn("You're not talking about", "English", history),
    /about/i,
  );
  assert.match(
    recoverTurn("I work in logistics.", "English", []),
    /logistics/i,
  );
});
test("explicit vocabulary outranks the previous tutor question and unfilled prompts never reach speech", () => {
  assert.equal(definitionFocus("क्या bike है मतलब?"), "bike");
  assert.equal(definitionFocus("क्या reliable है मतलब?"), "reliable");
  assert.equal(definitionFocus("इसका क्या मतलब है?"), "");
  assert.match(
    immediateTurn("क्या bike है मतलब?", "Hindi", history)!.text,
    /bike/i,
  );
  for (const s of [
    "Try saying My name is your name and I am a your job.",
    "My name is [your name].",
    "I am a <profession>.",
  ])
    assert.equal(spokenPractice(s, "Hello"), "");
  assert.equal(
    spokenPractice("What is your name?", "Hello"),
    "What is your name?",
  );
});

test("use a relevant English recast and match the goal instead of the word learn", () => {
  assert.ok(relevantRecast(intro, "Meera, what are you studying in Pune?"));
  assert.ok(!relevantRecast(intro, "Hi Meera! What do you like to cook?"));
  const line = "I want to learn how to make money.";
  const v = visual(line, "Are you looking for a job?")!;
  const p = createPlan(v, line);
  assert.deepEqual([p.action, p.second], ["work", "money"]);
  const first = recoverTurn("Okay", "Hindi", history);
  assert.notEqual(
    recoverTurn("Okay", "Hindi", [...history, { role: "ai", text: first }]),
    first,
  );
});

test("a nonvisual recast preserves the learner's original action or feeling", () => {
  const input="My sister made me laugh.";
  const v=visual(input,"I bet she’s funny. You could say, “My sister cracked me up.” What did she do?");
  assert.equal(v?.subject,input);
  assert.equal(createPlan(v!,input).action,"react");
});
