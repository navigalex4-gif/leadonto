import { test } from "node:test";
import assert from "node:assert/strict";
import { conversationOpening, explainLesson, feedbackInstruction, feedbackOptions, openingHints, recallInstruction } from "../../artifacts/edubharat/src/lib/live-coaching";
import { activityLesson, lessonForReply, recallExample, resolveRequestedLesson, sameVisual, type ConversationTurn } from "../../artifacts/edubharat/src/lib/live-visuals";

test("open naturally with a single question and a matching starting hint", () => {
  assert.equal(conversationOpening("Priya Ma'am", "Guest", 0), "Hi, I’m Priya. What should I call you?");
  for (const seed of [0, 1, 2]) {
    const line = conversationOpening("Rohit Sir", "Neha Sharma", seed);
    assert(line.startsWith("Hi Neha, I’m Rohit."));
    assert.equal(line.split("?").length, 2);
    assert(openingHints(line).length);
    assert(!/name|call you/.test(line));
  }
  assert.equal(conversationOpening("Priya", "", 1, "Hello! How can I help?"), "Hi, I’m Priya. How can I help?");
});

test("feedback and a later recall cue follow the learner's last request", () => {
  const instructions = feedbackOptions.map(option => feedbackInstruction(option.message));
  assert.match(instructions[0]!, /without giving away/);
  assert.match(instructions[1]!, /very easy words/);
  assert.match(instructions[2]!, /different everyday example/);
  assert.equal(feedbackInstruction("I didn't get the job."), "");
  const visual = resolveRequestedLesson("Explain break the ice.", [])!;
  const history: ConversationTurn[] = [
    { role: "ai", text: explainLesson(visual), visual },
    { role: "user", text: "I met a friend." },
    { role: "ai", text: "Where did you meet them?" },
    { role: "user", text: "At work." },
    { role: "ai", text: "What helped you relax?" },
  ];
  assert.match(recallInstruction(history, "A joke."), /Break the ice/);
  assert.equal(recallInstruction(history.slice(0, 3), "At work."), "");
  assert.equal(recallInstruction(history, "Can you switch topics?"), "");
  assert.equal(recallInstruction(history, "We used a joke to break the ice."), "");
  assert.equal(recallInstruction([...history, {role: "ai", text: "Anything else?"}], "Yes."), "");
});

test("explicit multi-word requests override older scenes and support helper languages", () => {
  const previous = resolveRequestedLesson("What's the meaning of oblivious?", [])!;
  const history: ConversationTurn[] = [{ role: "ai", text: explainLesson(previous), visual: previous }];
  assert.equal(resolveRequestedLesson("Can you show it as a GIF?", history), previous);
  assert.equal(resolveRequestedLesson("Show a GIF of a volcano", history), undefined);
  const current = resolveRequestedLesson("Show me an animation of break the ice.", history)!;
  assert.equal(current.scene, "talk");
  assert.equal(resolveRequestedLesson("Explain break the ice in Hindi.", history)?.scene, "talk");
  assert.equal(resolveRequestedLesson("What is the meaning of break the ice?", history)?.scene, "talk");
  assert.equal(explainLesson(current), "“Break the ice” means to help people feel comfortable when they first meet. I told a joke to break the ice.");
  assert.equal(recallExample(current), "I told a joke to ____.");
  assert.equal(recallExample({ ...current, title: "he" }), undefined);
  assert.match(explainLesson(resolveRequestedLesson("Explain past tense.", [])!), /^Describe/);
});

test("different scenarios can follow one another even when headings match", () => {
  const café = lessonForReply("Imagine you are ordering tea in a cafe.")!;
  const shop = lessonForReply("Picture this. You are buying a book at the shop.")!;
  assert(café.context && shop.context);
  assert.equal(café.title, shop.title);
  assert(!sameVisual(café, shop));
  assert(sameVisual(café, { ...café }));
  assert.equal(explainLesson(shop), shop.meaning);
  assert.equal(recallExample(activityLesson("Orders", "A cup of tea.")), undefined);
  assert.equal(lessonForReply("Try saying “My name is Meera.”"), undefined);
  assert(lessonForReply("Please pass the salt at dinner.", "Another example please.")?.context);
  assert.equal(lessonForReply("Meticulous means careful about details. For example, Dev is meticulous.")?.example, "Dev is meticulous.");
});

test("both halves of a comparison are practised together", () => {
  for (const request of ["Explain borrow versus lend", "Explain on time vs. in time"]) {
    const lesson = resolveRequestedLesson(request, [])!;
    assert.equal(lesson.scene, "definition");
    assert.equal(recallExample(lesson)?.split("____").length, 3);
  }
});
