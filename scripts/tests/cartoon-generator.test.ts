import test from "node:test";
import assert from "node:assert/strict";
import {
  actors,
  stages,
  actions,
  objects,
  createPlan,
  illustrationFor,
  refinedPlan,
  recallCard,
  requestedCartoon,
} from "../../artifacts/edubharat/src/lib/cartoon-script";
import { teacherTurn, quickLesson } from "../../artifacts/edubharat/src/lib/live-visuals";
import { cartoonPrompt, parseCartoon } from "../../artifacts/api-server/src/lib/cartoon-plan";
import { CartoonGif } from "../../artifacts/edubharat/src/components/english/cartoon-media";

function live(line: string, reply = "What happened next?") {
  const turn = quickLesson(line, "Hindi", []) ?? teacherTurn(reply, true, line);
  return illustrationFor(turn, line, []);
}
test("a new composition preserves what happened and where, including direct media requests", () => {
  const cases = [
    [
      "Show me a funny cartoon of a penguin juggling oranges in the kitchen.",
      "penguin",
      "juggle",
      "orange",
      "kitchen",
      "motion",
    ],
    ["Show a GIF of a fox jumping over a puddle in the park.", "fox", "jump", "puddle", "park", "gif"],
    ["Show a picture of a rabbit reading a book in the library.", "rabbit", "read", "book", "library", "picture"],
    ["My dog stole my sandwich at the beach.", "dog", "carry", "sandwich", "beach", undefined],
    ["A cat is running after a balloon in the street.", "cat", "chase", "balloon", "city", undefined],
  ] as const;
  for (const [line, actor, action, prop, place, format] of cases) {
    const item = live(line)!;
    assert(item?.cartoon, line);
    assert.equal(item.format, format);
    const p = createPlan(item, item.example);
    assert.deepEqual([p.actor, p.action, p.prop, p.place], [actor, action, prop, place]);
    assert.equal(p.exact, true);
    assert(recallCard(p)?.question.includes("____"));
  }
  assert.equal(live(cases[0][0])?.example, "A penguin is juggling oranges in the kitchen.");
  assert(!requestedCartoon("I want an umbrella.", []));
});
test("plan changes with action and emotion, never carries a stale picture or a negated feeling", () => {
  const v = live("I spilled coffee on my laptop.")!;
  const p = createPlan(v, v.example);
  assert.equal(p.action, "spill");
  assert.equal(p.prop, "cup");
  assert.equal(p.second, "laptop");
  assert.equal(p.place, "office");
  assert.equal(createPlan(live("I felt embarrassed when I forgot my speech.")!, "").mood, "embarrassed");
  assert.equal(createPlan(live("My sister was proud and then surprised.")!, "").end, "surprised");
  assert.equal(live("I'm not angry.", "That's clear."), undefined);
  assert.equal(live("Hi", "Hi, how are you?"), undefined);
  assert.equal(live("I was sad.", "Could you say that again?"), undefined);
  assert.equal(live("Okay", "What did you do next?"), undefined);
  assert.equal(createPlan(live("A bear rides a unicycle in a forest.")!, "").exact, false);
  const prior = { role: "ai" as const, text: "An example.", visual: v };
  assert.equal(requestedCartoon("Give me another cartoon.", [prior])?.visual?.subject, v.subject);
  assert(!requestedCartoon("Give me another cartoon.", [prior, { role: "user", text: "New subject." }]));
});
test("generated cases combine arbitrary vocabulary, preserve context across variations and are reproducible", () => {
  const seen = new Set<string>();
  for (const actor of actors)
    for (const obj of ["apples", "balls", "carrots", "oranges", "books", "keys", "bananas", "hats"])
      for (const location of [
        "park",
        "kitchen",
        "office",
        "beach",
        "library",
        "forest",
        "station",
        "school",
        "desert",
        "cafe",
      ]) {
        const example = "A " + actor + " is juggling " + obj + " in the " + location + ".";
        const item = { title: "Your sentence", context: true, example, meaning: "", scene: "definition" as const };
        const a = createPlan(item, example),
          b = createPlan(item, example, 1);
        assert.equal(a.actor, actor);
        assert.equal(a.place, location);
        assert.equal(a.action, "juggle");
        assert.equal(a.phrase, b.phrase);
        assert.notEqual(a.seed, b.seed);
        seen.add([a.actor, a.action, a.prop, a.place].join("/"));
      }
  assert.equal(seen.size, 720);
});
test("server accepts grounded non-executable drawing instructions and rejects unsafe or unrelated data", () => {
  const input = cartoonPrompt({
    phrase: "My panda played a violin.",
    focus: "violin",
    meaning: "musical instrument",
    variation: 2,
  })!;
  const stamp = [
    [0, 10, 50, 55, 33, 30],
    [1, 0, 45, 3, 10, 60],
    [2, 3, 35, 7, 65, 7, 55, 22, 45, 22],
  ];
  const v = {
    anchor: "violin",
    actor: "panda",
    action: "play",
    prop: "custom",
    place: "home",
    mood: "curious",
    end: "proud",
    cue: "The bow moves.",
    payoff: "Music fills the room.",
    stamp,
  };
  const plan = createPlan(
    { title: "Violin", example: input.phrase, scene: "definition", meaning: "musical instrument" },
    "",
  );
  const parsed = parseCartoon(JSON.stringify(v), input)!;
  assert.deepEqual(refinedPlan(parsed, plan)?.stamp, stamp);
  for (const patch of [
    { stamp: [[1, 3, -1, 0, 90, 80]] },
    { stamp: [] },
    { cue: "<script>" },
    { prop: "url" },
    { anchor: "balloon" },
    { cue: "https://not-valid" },
    { actor: "random" },
    { stamp: [stamp[0], [0, 10, 40, 45, 13, 99999]] },
  ]) {
    const bad = { ...v, ...patch };
    assert(!parseCartoon(JSON.stringify(bad), input));
    assert(!refinedPlan(bad, plan));
  }
  for (const token of [...actors, ...actions, ...objects, ...stages]) assert(input.system.includes(token));
  assert(!cartoonPrompt({ phrase: " " }));
  assert(!cartoonPrompt({ phrase: "That number is 9876543210" })!.phrase.includes("9876543210"));
});
test("unknown definitions keep their original word and can get a custom cartoon independently of TTS", () => {
  const v = live("What does serendipity mean?", "Serendipity means a happy discovery by chance.")!;
  const plan = createPlan(v, v.example);
  assert.equal(plan.focus, "Serendipity");
  assert.equal(plan.exact, false);
  assert(!refinedPlan({ action: "talk" }, plan));
  assert.equal(createPlan(v, v.example, 3).focus, plan.focus);
});
test("GIF output has looping animation blocks and dimensions", () => {
  const w = new CartoonGif(12, 8),
    frame = new Uint8ClampedArray(384);
  w.frame(frame);
  frame.fill(127);
  w.frame(frame);
  const data = Buffer.from(w.finish());
  assert.equal(data.subarray(0, 6).toString(), "GIF89a");
  assert(data.includes("NETSCAPE2.0"));
  assert.equal(data.readUInt16LE(6), 12);
  assert.equal(data.readUInt16LE(8), 8);
  assert.equal(data.at(-1), 59);
  assert.throws(() => w.frame(new Uint8ClampedArray(12)));
});
