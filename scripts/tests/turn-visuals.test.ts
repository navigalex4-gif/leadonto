import { test } from "node:test";
import assert from "node:assert/strict";
import { visualForConversation, resolveRequestedLesson, requestedVisual, quickLesson, teacherTurn } from "../../artifacts/edubharat/src/lib/live-visuals";
import { reasonLesson, pictureRequest, focusLesson } from "../../artifacts/edubharat/src/lib/conversation-focus";

const prompt = "Try adding a reason to your last line. Start the second part with because.";
test("reported coaching prompt preserves the learner's own line", () => {
  const visual = visualForConversation(prompt, "I was late for work.");
  assert.equal(visual?.title, "Because");
  assert.equal(visual?.link?.result, "I was late for work");
  assert.match(visual!.example, /I was late for work because I missed the bus/);
  assert.equal(visual?.link?.sample, true);
  assert.equal(visual?.scene, "bus");
  assert(!visual?.example.includes("last line"));
  assert.equal(visualForConversation(prompt, "I am learning English.")?.picture?.id, "interview");
  assert.equal(visualForConversation(prompt, "I like playing cricket.")?.link?.result, "I like playing cricket");
  assert(!visualForConversation(prompt, "I like playing cricket.")?.example.includes("bus"));
});

test("a stated reason takes precedence over suggestions, including initial because", () => {
  const first = reasonLesson("I stayed home because it was raining.");
  assert.equal(first?.scene,"rain");
  assert.equal(first?.link?.reason,"it was raining");
  assert.equal(first?.link?.sample,false);
  const switched = reasonLesson("Because the traffic was heavy, I arrived late.");
  assert.equal(switched?.picture?.id, "traffic");
  assert.equal(switched?.link?.reason, "the traffic was heavy");
  assert.equal(switched?.link?.result, "I arrived late");
  assert.equal(switched?.example, "Because the traffic was heavy, I arrived late.");
  assert.equal(visualForConversation("Try saying, I left early because I had a meeting.", "I left early.")?.link?.reason, "I had a meeting");
  assert.equal(visualForConversation("Try saying, I was late because I missed the bus.", "yes")?.link?.result, "I was late");
  assert.equal(reasonLesson("I stayed home because of the rain."),undefined);
});

test("emotions, multiple languages and negative cues select the intended face", () => {
  assert.equal(visualForConversation("What made you feel that way?", "I felt nervous before my interview.")?.picture?.id, "nervous");
  assert.equal(visualForConversation("You could say, I felt relieved after the exam.", "जी")?.picture?.id, "relieved");
  assert.equal(pictureRequest("Show me a picture of a confused person.")?.picture?.id,"confused");
  assert.equal(pictureRequest("मुझे गुस्सा का चित्र दिखाओ")?.picture?.id,"angry");
  assert.equal(pictureRequest("Show me happy, not sad.")?.picture?.id,"happy");
  assert.equal(pictureRequest("Show me an angry customer instead of a nervous candidate.")?.picture?.id,"angry");
  assert.equal(pictureRequest("I was not excited about it."),undefined);
  assert.equal(visualForConversation("That’s clear.", "I’m not angry anymore."), undefined);
  assert.equal(quickLesson("What does nervous mean?", "Hindi", [])?.visual?.picture?.id,"nervous");
});
test("requests for pictures, GIFs and role plays work without a planner", () => {
  for(const question of ["Show me a photo of a job interview","Can I see a picture of a busy market?", "एक फोटो दिखाओ"]) assert(requestedVisual(question));
  assert.equal(resolveRequestedLesson("Show me a photo of a job interview.",[])?.picture?.id,"interview");
  assert.equal(resolveRequestedLesson("Show me an animation of the ball rolling under the table.",[])?.example,"The ball is rolling under the table.");
  assert.equal(visualForConversation("Imagine you’re asking for directions on the street.", "Let’s role-play.")?.picture?.id,"directions");
  assert.equal(visualForConversation("Try saying, Could I have a coffee, please?", "I'm in a café")?.picture?.id,"cafe");
  assert.equal(visualForConversation("Try saying, I bought tomatoes at the market yesterday.", "")?.picture?.id,"market");
  assert.equal(visualForConversation("The word diligent means careful and hardworking.", "Explain diligent")?.title,"Diligent");
});
test("prefer what the tutor corrected and prevent unrelated or repeated pictures",()=>{
  const correct=visualForConversation("Instead of 'he go', say 'he goes'.", "he go");
  assert.equal(correct?.contrast?.say,"he goes");
  assert.equal(visualForConversation("Please say that again.", "nervous"),undefined);
  assert.equal(visualForConversation("Hi, how are you?", "Hi"),undefined);
  assert.equal(visualForConversation("Could you finish that thought?", "I was sad"),undefined);
  assert.equal(visualForConversation("What did you do next?", "Okay"),undefined);
  assert.equal(focusLesson("Try adding one more detail.", "okay"), undefined);
  assert.equal(visualForConversation("Oblivious means unaware. For example, she missed her phone ringing.","Tell me what oblivious means.")?.scene,"oblivious");
  assert.equal(visualForConversation("Break the ice means making others comfortable. For example, I told a joke at the interview.", "Explain break the ice")?.title,"Break the ice");
});
test("explicit replay follows the most recent visual and never reuses it for a new subject",()=>{
  const visual = visualForConversation(prompt,"I was late.")!;
  const history = [{...teacherTurn(prompt,false),visual}];
  assert.equal(resolveRequestedLesson("Show me that picture again.",history)?.title,"Because");
  assert.equal(resolveRequestedLesson("Show me a picture of an unfamiliar object.",history),undefined);
  assert.equal(resolveRequestedLesson("Show me a picture of a train station.",history)?.picture?.id,"station");
});

test("Hindi reason questions and replays retain the original example",()=>{
  const h=[{role:"user" as const, text:"I stayed home."},teacherTurn("Tell me why.",true)];
  for(const q of ["What does because mean?","because का मतलब क्या है?", "Explain ‘because’ in Hindi."]) {
    const a=quickLesson(q,"Hindi",h)!;
    assert.equal(a.visual?.link?.result,"I stayed home");
    assert.equal(a.visual?.link?.reason,"it was raining");
    const b=quickLesson("जी हाँ","Hindi",[...h,a])!;
    assert.match(b.text,/Because it was raining, I stayed home/);
    assert.equal(b.visual?.link?.initial,true);
  }
  const v=quickLesson("Show a GIF of I stayed home because it was raining.", "Hindi", [])?.visual;
  assert.equal(v?.link?.sample,false);
  assert.equal(v?.scene,"rain");
});
test("keep the specific word and the actual example instead of a nearby emotion or instruction",()=>{
  assert.equal(visualForConversation("Try adding one more detail.","okay"),undefined);
  assert.equal(pictureRequest("What does heartbroken mean?")?.title,"Heartbroken");
  assert.equal(visualForConversation("You sound excited.", "I am excited about moving to Delhi.")?.example,"I am excited about moving to Delhi.");
  assert.equal(visualForConversation("Try saying, Could I have a latte, please?", "I'm in a café")?.example,"Could I have a latte, please?");
});

test("meeting someone after an idiom lesson stays on the learner's situation",()=>{
  const last=quickLesson("What does break the ice mean?", "Hindi", [])!;
  for(const who of ["colleague","new classmate","new manager","neighbour"]) {
    const example="I met a "+who+" at work today.";
    const turn=quickLesson(example,"Hindi",[last]);
    assert.equal(turn?.text,"How did you break the ice with your "+who+"?");
    if(who==="colleague") assert.equal(turn.visual?.example,example);
    assert(!quickLesson(example,"English",[]));
  }
  assert.equal(quickLesson("I met a new colleague and I feel nervous.", "Hindi", [last]),undefined);
  assert.equal(visualForConversation("How did you meet?", "I met my colleague yesterday.")?.example,"I met my colleague yesterday.");
  assert.equal(quickLesson("What does colleague mean?", "Hindi", [])?.visual?.title, "Colleague");
});

test("an actual reason advances a practice exercise without inventing an outcome",()=>{
  const last=quickLesson("Explain because","Hindi",[])!;
  const turn=quickLesson("I stayed home because it was raining.","Hindi",[last]);
  assert.match(turn!.text,/What did you do at home/);
  assert.equal(turn?.visual?.link?.reason,"it was raining");
  assert.equal(turn?.visual?.link?.sample,false);
  assert.equal(turn?.visual?.scene,"rain");
  assert.equal(quickLesson("I do not understand because.","Hindi",[last]),undefined);
  assert.equal(quickLesson("I went home because I was tired. Can you correct it?", "Hindi", [last]),undefined);
});
