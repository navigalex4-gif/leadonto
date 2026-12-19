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
  definitionFocus,
  wordScene,
  illustratedWord,
} from "../../artifacts/edubharat/src/lib/cartoon-script";
import { teacherTurn, quickLesson } from "../../artifacts/edubharat/src/lib/live-visuals";
import {
  cartoonPrompt,
  castPrompt,
  parseCast,
  parseCartoon,
  parseWord,
  wordPrompt,
  sketchContract,
  drawingPrompt,
  parseDrawing,
  parseComponents,
  componentPrompt,
} from "../../artifacts/api-server/src/lib/cartoon-plan";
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

test("absence of a provider still leaves a moving violin and an illustrated lucky discovery", () => {
  const instrument = live("Show me a cartoon of a panda playing a violin at the beach.")!;
  const p = createPlan(instrument, instrument.example);
  assert.deepEqual([p.actor, p.action, p.prop, p.place, p.exact], ["panda", "play", "custom", "beach", true]);
  assert((p.stamp?.length ?? 0) >= 8);
  const chance = live("What does serendipity mean?")!;
  assert.match(chance.meaning, /संयोग/);
  const scene = createPlan(chance, chance.example);
  assert.deepEqual([scene.action, scene.prop, scene.second, scene.end], ["find", "money", "key", "delighted"]);
  assert.match(scene.cue, /keys/i);
  assert.match(scene.payoff, /coin/i);
  assert.equal(recallCard(scene)?.answer.toLowerCase(), "serendipity");
  const cash = live("What does frugal mean?")!;
  assert.equal(createPlan(cash, cash.example).action, "travel");
});
test("unfamiliar words have an explicit target and never inherit the previous topic", () => {
  for (const q of [
    "What does resourceful mean?",
    "Please explain the word resourceful",
    "Meaning of resourceful in Hindi",
    "Resourceful का मतलब क्या है?",
    "Show me a GIF of resourceful.",
  ])
    assert.equal(definitionFocus(q), "resourceful", q);
  for (const q of [
    "Can you explain this?",
    "What does that mean?",
    "Explain your example",
    "I feel tired.",
    "Show a cartoon of a fox playing cricket.",
    "Explain https://example.org",
  ])
    assert.equal(definitionFocus(q), "", q);
  const input = wordPrompt({ term: "resourceful", language: "Hindi" }, ["Hindi"])!;
  const valid = {
    meaning: "कम साधनों में भी हल ढूँढने वाला",
    example: "The resourceful boy fixed his kite with tape.",
  };
  assert.equal(parseWord(JSON.stringify(valid), input)?.example, valid.example);
  for (const patch of [
    { meaning: "English only" },
    { example: "A fox juggled oranges." },
    { meaning: "<b>हिंदी</b>" },
    { example: "A resourceful student reads https://example.org." },
  ])
    assert(!parseWord(JSON.stringify({ ...valid, ...patch }), input));
  assert(!wordPrompt({ term: "a fake / prompt", language: "Hindi" }, ["Hindi"]));
  assert(!wordPrompt({ term: "conscientious", language: "French" }, ["Hindi"]));
  assert.deepEqual(sketchContract.schema.required, Object.keys(sketchContract.schema.properties));
  const turn = wordScene(input.term, valid.meaning, valid.example);
  const lesson = illustrationFor(turn, "What does resourceful mean?", [])!;
  assert(lesson.cartoon);
  const plan = createPlan(lesson, lesson.example);
  assert.equal(plan.prop, "kite");
  assert.equal(plan.focus, "Resourceful");
  assert.equal(plan.phrase, valid.example);
  assert.equal(recallCard(plan)?.answer, "resourceful");
});
test("an unlisted prop can be built remotely without changing the actor or location", () => {
  const phrase = "A bear rides a unicycle in the forest.";
  const plan = createPlan({ title: "Your sentence", meaning: "", example: phrase, scene: "definition" }, "");
  assert.equal(plan.exact, false);
  const raw = JSON.stringify({
    anchor: "unicycle",
    prop: "custom",
    stamp: [
      [0, 0, 49, 65, 31, 31],
      [0, 1, 49, 65, 22, 22],
      [1, 0, 47, 7, 4, 59],
      [1, 3, 33, 5, 32, 6],
    ],
    place: "office",
    actor: "penguin",
    action: "travel",
    mood: "determined",
    end: "proud",
    cue: "Just one wheel!",
    payoff: "I kept my balance!",
  });
  const refined = refinedPlan(parseCartoon(raw, { phrase, focus: "" }), plan)!;
  assert.deepEqual(
    [refined.actor, refined.action, refined.prop, refined.place, refined.stamp?.length],
    ["bear", "travel", "custom", "forest", 4],
  );
});
test("unrelated and failed dictionary responses do not replace the live teacher", async (t) => {
  let stub = t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(JSON.stringify({ term: "astronomy", meaning: "science", example: "Astronomy is fun." })),
  );
  assert.equal(await illustratedWord("", "carefree", "English", 1000), undefined);
  stub.mock.mockImplementation(async () => new Response(null, { status: 204 }));
  assert.equal(await illustratedWord("", "carefree", "English", 1000), undefined);
  stub.mock.mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          term: "carefree",
          meaning: "Without worries",
          example: "The carefree girl danced in the rain.",
        }),
      ),
  );
  const turn = await illustratedWord("", "carefree", "English", 1000);
  assert.equal(turn?.visual?.subject, "The carefree girl danced in the rain.");
});

test("the action overrides a nearby location label in a coaching example", () => {
  const ask = "I spilled coffee on my laptop.";
  const v = live(ask, "That's rough! Try saying, I spilled coffee on my laptop and I need help.")!;
  assert.equal(v.title, "Your sentence");
  const plan = createPlan(v, v.example);
  assert.deepEqual([plan.phrase, plan.action, plan.prop, plan.second], [ask, "spill", "cup", "laptop"]);
});
test("new objects can be drawn independently of the script and validated against the same turn", () => {
  const data = {
    parts: [
      { kind: "box", color: "teal", x: 23, y: 22, width: 52, height: 54 },
      { kind: "ring", color: "navy", x: 4, y: 23, width: 25, height: 26 },
      { kind: "triangle", color: "teal", x: 60, y: 8, width: 38, height: 57 },
    ],
  };
  const line = "Show me a cartoon of a rabbit carrying a watering can in the garden.";
  const v = live(line)!;
  const plan = createPlan(v, v.example);
  assert.equal(plan.drawTarget, "watering can");
  assert.equal(plan.exact, false);
  const request = drawingPrompt({ ...plan })!;
  assert.equal(request.name, "watering can");
  assert.equal(request.prompt, JSON.stringify({ object: "watering can" }));
  const drawing = parseDrawing(JSON.stringify(data), request)!;
  const p = refinedPlan(drawing, plan)!;
  assert.deepEqual(
    [p.actor, p.action, p.place, p.prop, p.stamp?.length, p.ai],
    ["rabbit", "carry", "park", "custom", 3, true],
  );
  assert(!refinedPlan({ ...drawing, anchor: "pencil" }, plan));
  assert(
    !refinedPlan(
      {
        ...drawing,
        stamp: [
          [7, 0, 2, 2, 2, 2],
          [1, 0, 1, 1, 1, 1],
        ],
      },
      plan,
    ),
  );
  assert(!drawingPrompt({ drawTarget: "pear", phrase: "A pearly car." }));
  assert(!parseDrawing(JSON.stringify({ parts: [data.parts[0], { ...data.parts[1], x: -200 }] }), request));
  assert(!parseDrawing(JSON.stringify({ parts: [data.parts[0], { ...data.parts[1], color: "#12" }] }), request));
});
test("single wheel and rider stay connected with and without model support", () => {
  const v = live("Show me a cartoon of a bear riding a unicycle in the forest.")!;
  const plan = createPlan(v, v.example);
  assert.equal(plan.drawTarget, "unicycle");
  assert.equal(plan.stamp?.[0]?.[0], 3);
  const req = drawingPrompt({ ...plan })!;
  const parts = [
    { kind: "wheel", color: "navy", x: 16, y: 35, width: 65, height: 63 },
    { kind: "box", color: "red", x: 47, y: 12, width: 6, height: 57 },
    { kind: "box", color: "teal", x: 25, y: 9, width: 49, height: 7 },
  ];
  const model = refinedPlan(parseDrawing(JSON.stringify({ parts }), req), plan)!;
  assert.equal(model.stamp?.[0]?.[4], model.stamp?.[0]?.[5]);
  assert.deepEqual([model.actor, model.action, model.place, model.ai], ["bear", "travel", "forest", true]);
});

test("generated definitions protect the concrete action when the model suggests an unrelated scene", () => {
  const user = "What does resourceful mean?";
  const example = "She used her resourceful skills to fix the broken lamp with a paperclip.";
  const parsed = parseWord(JSON.stringify({ meaning: "Solving problems with what you have", example }), {
    term: "resourceful",
    language: "English",
  })!;
  assert.equal(parsed.example, "She found a resourceful way to fix the broken lamp with a paperclip.");
  const turn = wordScene(parsed.term, parsed.meaning, parsed.example);
  const v = illustrationFor(turn, user, [])!;
  const p = createPlan(v, v.example);
  const suggestion = {
    anchor: "resourceful",
    actor: "fox",
    action: "juggle",
    place: "park",
    prop: "ball",
    mood: "calm",
    end: "surprised",
    cue: "Three go up.",
    payoff: "Catch them.",
  };
  const improved = refinedPlan(suggestion, p)!;
  assert.deepEqual([improved.action, improved.prop], ["work", "lightbulb"]);
  assert(!/three|catch/i.test(improved.cue + improved.payoff));
});
test("the design of wheels and fruit changes with the generated components", () => {
  const spec = {
    form: "single wheel",
    size: "large",
    surface: "smooth",
    top: "none",
    main: "blue",
    trim: "navy",
    accent: "red",
  };
  for (const name of ["unicycle", "scooter", "skateboard", "tricycle", "pineapples", "pears", "grapes"]) {
    const request = componentPrompt({ name })!;
    const data = parseComponents(JSON.stringify(spec), request)!;
    assert(data?.stamp.length >= 2, name);
    for (const part of data.stamp)
      assert(
        part.length % 2 === 0 && part.length <= 18 && part.every((n) => n >= 0 && n <= 100 && Number.isInteger(n)),
      );
    assert.notDeepEqual(parseComponents(JSON.stringify({ ...spec, main: "orange" }), request)?.stamp, data.stamp);
    assert(!parseComponents(JSON.stringify({ ...spec, main: "bad" }), request));
  }
  assert(!componentPrompt({ name: "teapot" }));
});
test("a dictionary outage keeps the English adjective and demonstrates how the problem is solved", async (t) => {
  const stub = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  for (const term of ["resourceful", "ingenious", "inventive"]) {
    const turn = await illustratedWord("", term, "Hindi", 1000);
    assert(turn);
    const scene = illustrationFor(turn, "What does " + term + " mean?", [])!;
    const p = createPlan(scene, scene.example);
    assert.deepEqual([p.prop, p.action, p.exact], ["kite", "work", true]);
    assert.match(p.payoff, /old ticket/);
    assert.equal(recallCard(p)?.answer.toLowerCase(), term);
    assert.match(scene.meaning, /[\u0900-\u097f]/);
    stub.mock.mockImplementation(async () => {
      throw Error("offline");
    });
  }
});
test("a translation fallback retains the English target and the definition separately", () => {
  const text = "किसी काम को धैर्य और लगन से करने वाला।";
  const lesson = illustrationFor({ role: "ai", text }, "What does diligent mean?", [])!;
  assert.equal(lesson.subject, "Diligent");
  const spoken = teacherTurn(text, true, "What does diligent mean?");
  const generated = illustrationFor(spoken, "What does diligent mean?", [])!;
  assert.equal(generated.subject, "Diligent");
  assert.equal(generated.meaning, text);
  assert.equal(lesson.meaning, text);
  assert.equal(lesson.context, false);
});
test("an existing scenario can be recast without a model rewriting the source or drawing", () => {
  const input = {
    focus: "Serendipity",
    phrase: "I found a gold coin while looking for my keys. Pure serendipity!",
    action: "find",
    prop: "money",
  };
  const cast = castPrompt(input, cartoonPrompt(input))!;
  const perf = {
    actor: "fox",
    place: "home",
    mood: "curious",
    end: "delighted",
    cue: "Where are my keys?",
    payoff: "A gold coin!",
    action: "juggle",
    prop: "ball",
    anchor: "Wrong",
  };
  const plan = parseCast(JSON.stringify(perf), cast)!;
  assert.deepEqual([plan.actor, plan.anchor, plan.action, plan.prop], ["fox", "Serendipity", "find", "money"]);
  assert(!parseCast(JSON.stringify({ ...perf, mood: "invalid" }), cast));
  assert(!castPrompt({ ...input, prop: "custom" }, cartoonPrompt(input)));
});
