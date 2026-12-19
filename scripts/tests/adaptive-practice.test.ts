// From scripts run node --import tsx --test tests/adaptive-practice.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { adaptTurn, coachingMove, incompleteEnding, practiceFocus, preferredJobs, readPractice, recordDrill, resolveAddress, spokenAddress, turnTiming, updatePractice, weakReply } from "../../artifacts/edubharat/src/lib/adaptive-practice";
import { teacherTurn, lessonForReply, resolveRequestedLesson, activityLesson } from "../../artifacts/edubharat/src/lib/live-visuals";
import { SpeechTurn, endpointTiming } from "../../artifacts/api-server/src/lib/speech-turn";

function storage() {
  const items = new Map<string, string>();
  return { items, getItem: (key: string) => items.get(key), setItem: (key: string, value: string) => items.set(key, value) };
}
const local = storage();
Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
Object.defineProperty(globalThis, "sessionStorage", { value: storage(), configurable: true });

test("basic phrases, ordinary questions and the reported fragment get no popup", () => {
  for (const text of ["My name is Ravi.", "Try saying “My name is Ravi.”", "I am from Delhi.", "Could you bring me some tea?",
    "What would you like to practise today?", "You have a deadline tomorrow.", "What is your name?",
    "Could you tell me a bit more about what you mean by Everything is bus. Everything is? What happened next?",
    "Hello means a friendly greeting. For example, hello to my colleague.", "My name is Ravi means a self-introduction. For example, I have an opportunity.", "I’m running late. Where are you?"]) {
    assert.equal(teacherTurn(text, true).visual, undefined, text);
  }
  assert(incompleteEnding("What happened next? Everything is bus. Everything is"));
  assert(!incompleteEnding("Everything is fine. Everything is ready."));
  assert(weakReply("Could you tell me a bit more about what you mean by Everything is bus?"));
  assert(weakReply("That’s interesting. What happened next?"));
  assert(!weakReply("What made the early bus worth catching?"));
});

test("each animation opens only in a live teaching context", () => {
  const cases = {
    "Commute": "bus", "Raining cats and dogs": "rain", "Perseverance": "summit",
    "Break the ice": "talk", "Burn the midnight oil": "night", "Postpone": "calendar",
    "At a crossroads": "fork", "In the same boat": "boat", "Bridge the gap": "bridge",
  };
  for (const [phrase, scene] of Object.entries(cases)) {
    const line = `“${phrase}” means something useful.`;
    assert.equal(lessonForReply(line)?.scene, scene, line);
    assert.equal(teacherTurn(line, false).visual, undefined);
    assert.equal(lessonForReply(phrase), undefined);
  }
  assert.equal(lessonForReply("We can break the ice with a joke.", "Explain break the ice.")?.scene, "talk");
  assert.equal(lessonForReply("Opportunity means a chance.")?.word?.hindi, "अवसर / मौका");
  assert.equal(lessonForReply("Notice the single word onto. It sounds like on to.")?.scene, "onto");
  assert.equal(lessonForReply("Overwhelmed means feeling you have too much to handle.")?.scene, "emotion");
  assert.equal(lessonForReply("Confident means sure of your abilities.")?.scene, "definition");
  assert.equal(lessonForReply("My name is Ravi means an introduction.") , undefined);
});

test("stated forms override a profile, never a name or a quoted example", () => {
  assert.equal(resolveAddress(readPractice(101), "Female"), "feminine");
  assert.equal(resolveAddress(readPractice(101)), "neutral");
  assert.equal(spokenAddress("I am a man."), "masculine");
  assert.equal(spokenAddress("I am a man.", true), undefined);
  assert.equal(spokenAddress("Use neutral language.", true), "neutral");
  assert.equal(spokenAddress("Please use she/her pronouns."), "feminine");
  assert.equal(spokenAddress("Use he, him."), "masculine");
  assert.equal(spokenAddress("Use neutral language."), "neutral");
  assert.equal(spokenAddress("मैं एक महिला हूँ।"), "feminine");
  assert.equal(spokenAddress("Main ladka hoon"), "masculine");
  assert.equal(spokenAddress("I’m Priya."), undefined);
  assert.equal(spokenAddress("My sister said I am a girl"), undefined);
  assert.equal(spokenAddress("I am not a male."), undefined);
  assert.equal(resolveAddress(updatePractice(101, { address: "neutral" }), "male"), "neutral");
});

test("rehearsal, beginner and extra time reach the provider with bounded pauses", () => {
  const normal = readPractice(25);
  const standard = turnTiming(false, "What is your favourite dish?", normal);
  const repeat = turnTiming(false, "Repeat after me. I enjoyed it.", normal);
  assert.equal(standard.hintMs, 45000);
  assert.equal(repeat.hintMs, 75000);
  assert.equal(turnTiming(true, "", normal).hintMs, 65000);
  const extra = turnTiming(false, "", { ...normal, extraTime: true });
  assert.equal(extra.hintMs, 90000);
  assert(standard.pauseMs < repeat.pauseMs && repeat.pauseMs < extra.pauseMs);
  for (const ms of [standard.pauseMs, repeat.pauseMs, extra.pauseMs]) {
    assert.equal(endpointTiming(ms).endpointing, String(ms));
    assert(Number(endpointTiming(ms).utterance_end_ms) > ms);
  }
  assert.equal(endpointTiming(50000).endpointing, "2200");
  assert.equal(endpointTiming(-1).endpointing, "600");
  assert.equal(endpointTiming("abcd").endpointing, "1000");
});

test("multiple clauses, revised interims, empty final boundaries and disconnections", () => {
  const chunk = (text: string, final = false) => ({ is_final: final, channel: { alternatives: [{ transcript: text }] } });
  const turn = new SpeechTurn();
  turn.receive(chunk("I waited", true));
  turn.receive(chunk("for an"));
  assert.equal(turn.receive(chunk("for a bus", true))?.text, "I waited for a bus");
  assert.equal(turn.receive(chunk("in the rain."))?.text, "I waited for a bus in the rain.");
  assert.deepEqual(turn.receive({ speech_final: true }), { type: "final", text: "I waited for a bus in the rain.", speechFinal: true });
  assert.equal(turn.receive({ type: "UtteranceEnd" }), undefined);
  assert.equal(turn.finish(), undefined);
  const second = new SpeechTurn();
  second.receive(chunk("My next answer"));
  assert.equal(second.finish()?.text, "My next answer");
  assert.equal(new SpeechTurn().finish(), undefined);
});

test("repeated mistakes change coaching and correct use retires the prompt", () => {
  adaptTurn(7, "Yesterday I go to work by bus", "coach");
  const p = adaptTurn(7, "Yesterday I buy a ticket", "coach");
  assert.match(coachingMove(p, 3), /past-tense/);
  assert.doesNotMatch(coachingMove(adaptTurn(7, "Yesterday I bought a ticket", "coach"), 4), /past-tense/);
  assert.equal(readPractice(8).past, 0);
  assert.equal(readPractice(undefined).past, 0);
  assert.equal([...local.items.values()].some(s => s.includes("ticket")), false);
});

test("checks influence later interviews and strong examples increase challenge without changing scores", () => {
  adaptTurn(8, "I usually work with a team", "check");
  assert.equal(practiceFocus(adaptTurn(8, "I also give presentations", "interview")), "example");
  for (let i = 0; i < 8; i++) adaptTurn(8, "I saved 12 hours by automating reports", "interview");
  assert.equal(practiceFocus(readPractice(8)), "tradeoff");
  recordDrill(8, 4, false);
  recordDrill(8, 4, false);
  assert.deepEqual(readPractice(8).review, [4]);
  recordDrill(8, 4, true);
  assert.deepEqual(readPractice(8).review, []);
  updatePractice(8, { learn: false });
  adaptTurn(8, "I improved revenue by 20%", "interview");
  assert.equal(practiceFocus(readPractice(8)), "standard");
  assert.equal(readPractice(8).turns, 0);
});

test("saved roles break ties without removing or editing jobs", () => {
  const roles = [{ title: "Sales executive" }, { title: "Credit analyst" }, { title: "Operations executive" }];
  assert.deepEqual(preferredJobs(roles, [{ title: "Credit manager" }]), [roles[1], roles[0], roles[2]]);
  assert.deepEqual(preferredJobs(roles, []), roles);
});


test("oblivious GIF and open-ended definitions render; explicit visual requests reopen the prior lesson", () => {
  const line = "Oblivious means not noticing what is happening around you. For example, she missed the ringing phone.";
  assert.equal(lessonForReply(line)?.scene, "oblivious");
  assert.equal(resolveRequestedLesson("Can you explain this with a GIF or an animation?", [{role:"ai",text:line}])?.scene, "oblivious");
  assert.equal(resolveRequestedLesson("Can you tell me the meaning of oblivious?", [])?.scene, "oblivious");
  assert.equal(lessonForReply("Meticulous means very careful about small details. For example, she checked every number.")?.scene, "definition");
  assert.equal(lessonForReply("My name is Ravi."), undefined);
});


test("contextual storyboards cover role play and activities without basic greeting popups", () => {
  assert.equal(lessonForReply("Imagine you are at a restaurant and the waiter brings the wrong order. How would you politely explain the problem?")?.scene, "talk");
  assert.equal(lessonForReply("Imagine you are organising a community event. Compare the available venues and discuss why one is suitable.")?.scene, "definition");
  assert.equal(activityLesson("Workplace practice","You need to explain a project delay to your manager.").scene,"definition");
  assert.equal(lessonForReply("My name is Ravi."),undefined);
});

test("match a learner's subject even when the teacher paraphrases it", () => {
  assert.equal(lessonForReply("It means taking great care over details.", "What does meticulous mean?")?.title, "Meticulous");
  assert.equal(lessonForReply("A chance to do something.", "What does opportunity mean?")?.scene, "definition");
  assert.equal(lessonForReply("Reliable means someone you can trust.")?.scene, "definition");
  assert.equal(lessonForReply("It means a small amount.", "What does bit mean?")?.title, "Bit");
});
test("animate the actual example, including short visual requests", () => {
  assert.equal(lessonForReply("The ball rolls under the table.", "Show me an animation")?.example, "The ball rolls under the table.");
  assert.equal(lessonForReply("Try saying “I went to the market yesterday.”")?.example, "I went to the market yesterday.");
  assert.equal(lessonForReply("Instead of 'he go', say 'he goes'.")?.contrast?.say, "he goes");
  assert.equal(lessonForReply("Imagine you are at a cafe. You order tea.")?.context, true);
});
test("avoid attaching an incidental topic to a new or negated request", () => {
  assert.equal(resolveRequestedLesson("Show an animation of reliable, not commute", [])?.title, undefined);
  assert.equal(lessonForReply("For example, I met a deadline.", "Explain diligent")?.title, "Diligent");
});
test("live motion requests work with conversational wording", () => {
  const request = "Show an animation of the ball rolling under the table.";
  assert.equal(resolveRequestedLesson(request, [])?.example, "The ball is rolling under the table.");
  assert.equal(lessonForReply("Picture this, a small ball rolling under the table.", request)?.title, "Where is the ball?");
});

import { quickLesson, visualForConversation } from "../../artifacts/edubharat/src/lib/live-visuals";

test("Hindi conversational cues continue a reason exercise instead of repeating a clarification", () => {
  const history = [teacherTurn("Try adding a reason to your last line. Start the next part with because.", true)];
  const first = quickLesson("अरे बोल sir", "Hindi", history);
  assert(first?.visual);
  assert.match(first.text, /because/i);
  assert.match(first.text, /[अ-ह]/u);
  const next = quickLesson("जी.", "Hindi", [...history, first]);
  assert(next?.visual);
  assert.notEqual(next.text, first.text);
  assert.match(next.text, /because/i);
  assert.notEqual(next.visual.example, first.visual.example);
  assert(!quickLesson("जी, मेरा नाम रवि है", "Hindi", history));
  assert(!quickLesson("जीवन का मतलब क्या है?", "Hindi", history));
  assert(!quickLesson("What does the word yes mean?", "English", []));
});

test("Hindi GIF, mixed-script, and ordinary bilingual examples choose the requested sense", () => {
  assert.equal(quickLesson("break the ice का मतलब बताओ", "Hindi", [])?.visual?.title, "Break the ice");
  assert.equal(quickLesson("बस छूट गई, अंग्रेजी में कैसे बोलें?", "Hindi", [])?.visual?.scene, "bus");
  const weather = quickLesson("तेज़ बारिश का GIF दिखाओ", "Hindi", []);
  assert.equal(weather?.visual?.scene, "rain");
  assert.equal(quickLesson("फिर से जिफ दिखाओ", "Hindi", [weather!])?.visual?.scene, "rain");
  assert.equal(visualForConversation("उदाहरण के लिए बोलिए, I missed the bus.", "ऐसे कैसे कहेंगे?")?.scene, "bus");
  assert.equal(visualForConversation("इसे ऐसे कहें। I finished my homework before dinner.", "जी")?.example, "I finished my homework before dinner.");
  assert.equal(visualForConversation("Could you say that again?", "hmm"), undefined);
  assert.equal(visualForConversation("Hi, how are you?", "Hi"), undefined);
});

import { spokenVisualRequest } from "../../artifacts/edubharat/src/lib/live-visuals";

test("live ASR confusions are resolved only inside visual requests", () => {
  assert.equal(resolveRequestedLesson("Show me a gift on Break the Eyes.", [])?.title, "Break the ice");
  assert.equal(spokenVisualRequest("I bought a gift for my friend"), "I bought a gift for my friend");
  assert.equal(quickLesson("जी.", "Hindi", [])?.visual?.title, "Yes, please");
  assert.equal(quickLesson("अरे बोलो सर", "Hindi", [])?.visual?.title, "Please go ahead");
  assert.equal(quickLesson("अरे बोल sir", "Hindi", [])?.visual?.scene, "talk");
});

test("voice prompts recognise mixed-script requests and keep literal gifts intact", () => {
  for (const words of ["Show me a gift on break that ice.", "Show me a GIF of break the eyes.", "Show me a jiff of break the ice."]) {
    assert.equal(resolveRequestedLesson(words, [])?.title, "Break the ice", words);
  }
  assert.equal(spokenVisualRequest("Show me a gift for my father."), "Show me a gift for my father.");
  assert.equal(spokenVisualRequest("We tried to break that ice."), "We tried to break that ice.");
  assert.equal(quickLesson("हाँ, जी।", "Hindi", [])?.visual?.title, "Yes, please");
  const invite = quickLesson("Arre bolo sir", "Hindi", []);
  assert.equal(invite?.visual?.title,"Please go ahead");
  assert.equal(quickLesson("Yeah.", "Hindi", [invite!])?.visual?.title, "I’m listening");
  assert.equal(quickLesson("Yeah, I went to Mumbai", "Hindi", [invite!]), undefined);
});

test("preparing a transcript never submits a pause, an old session or a superseded recording", async () => {
  const { PendingSpeech } = await import("../../artifacts/edubharat/src/lib/pending-speech");
  const pending = new PendingSpeech();
  let staleSignal: AbortSignal | undefined;
  pending.prepare(10, async (signal) => { staleSignal = signal; return "partial"; });
  pending.cancel();
  assert(staleSignal?.aborted);
  assert.equal(await pending.take(10), "");
  pending.prepare(15, async () => "old");
  assert.equal(await pending.take(22), "");
  pending.prepare(35, async () => "complete");
  assert.equal(await pending.take(35), "complete");
  assert.equal(await pending.take(35), "");
  pending.prepare(38, async () => { throw new Error("try full recording"); });
  assert.equal(await pending.take(38), "");
  let release: (text: string) => void = () => {};
  pending.prepare(60, async () => new Promise<string>(resolve => { release = resolve; }));
  const delayed = pending.take(60);
  pending.cancel();
  release("late");
  assert.equal(await delayed, "");
});

test("stale or visibly cut off captions never supersede a complete spoken request", async () => {
  const { completeCaption } = await import("../../artifacts/edubharat/src/lib/pending-speech");
  assert.equal(completeCaption("Show me a gif of break...", 1500, 1000), "");
  assert.equal(completeCaption("Show me a gif of break", 900, 1000), "");
  assert.equal(completeCaption("Show me a gif of break the ice.", 1500, 1000), "Show me a gif of break the ice.");
  assert.equal(completeCaption("जी।", 1500, 1000), "जी।");
});

test("known English meanings with a Hindi helper use the same sense for voice and motion", () => {
  const answer = quickLesson("What does oblivious mean?", "Hindi", []);
  assert.equal(answer?.visual?.scene, "oblivious");
  assert.match(answer!.text, /आसपास/);
  assert.match(answer!.text, /oblivious/i);
  assert(answer!.text.includes(answer!.visual!.example));
  assert.equal(quickLesson("What does break the ice mean?", "Hindi", [])?.visual?.scene, "talk");
  assert.equal(quickLesson("What does oblivious mean in Marathi?", "Hindi", []), undefined);
  assert.equal(quickLesson("Translate what I said before", "Hindi", []), undefined);
});

test("a slow partial recording releases the complete recording within the remaining time", async () => {
  const { PendingSpeech } = await import("../../artifacts/edubharat/src/lib/pending-speech");
  const pending = new PendingSpeech();
  let aborted = false;
  const started = Date.now();
  pending.prepare(180, signal => new Promise(resolve => {
    signal.addEventListener("abort", () => { aborted = true; resolve("never use this"); });
  }));
  assert.equal(await pending.take(180, 25), "");
  assert(aborted);
  assert(Date.now() - started < 800);
  assert.equal(pending.active, false);
});

test("short coaching answers do not trigger remedial drills and progress retires previous help", () => {
  for (const reply of ["Yes.", "Poha and tea.", "Typing.", "By train.", "जी"]) {
    assert.equal(adaptTurn(854,reply,"coach").fluency,0);
  }
  updatePractice(854,{fluency:-2});
  assert.doesNotMatch(coachingMove(readPractice(854),2), /blank|retry/i);
  assert.equal(adaptTurn(854,"I enjoy growing vegetables on my balcony.","coach").fluency,-1);
  assert.equal(adaptTurn(854,"It is my favourite hobby.","coach").fluency,0);
  assert.equal(adaptTurn(854,"I don't understand.","coach",true).fluency,-1);
});
