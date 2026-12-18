import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeLiveActiveMs,
  createLiveMeter,
  dueLiveBlocks,
  pauseLiveMeter,
  resumeLiveMeter,
} from "../../artifacts/api-server/src/lib/live-meter";
import {
  createLiveClock,
  dueCreditBlocks,
  getLiveClockMs,
  pauseLiveClock,
  resumeLiveClock,
  secondsUntilNextCredit,
} from "../../artifacts/edubharat/src/lib/live-session-clock";
import {
  CONVERSATION_STARTER_HOOKS,
  SESSION_FEEDBACK_MOODS,
  SESSION_FEEDBACK_TAGS,
  shouldUseSlowerPace,
} from "../../artifacts/edubharat/src/lib/live-coaching";
import { lessonForReply } from "../../artifacts/edubharat/src/lib/live-visuals";

test("server live meter enforces 1 credit per 12 active minutes and freezes during pause", () => {
  const t0 = 1_700_000_000_000;
  const SEC = 1000;
  const MIN = 60 * SEC;
  const BLOCK_SEC = 12 * 60;

  let meter = createLiveMeter("live-1", t0);
  assert.equal(computeLiveActiveMs(meter, t0), 0);
  assert.equal(dueLiveBlocks(computeLiveActiveMs(meter, t0 + 11 * MIN), BLOCK_SEC), 0);
  assert.equal(dueLiveBlocks(computeLiveActiveMs(meter, t0 + 12 * MIN), BLOCK_SEC), 1);
  assert.equal(dueLiveBlocks(computeLiveMsAfterPauseScenario(), BLOCK_SEC), 1);

  // Pause at 5 minutes, stay paused for 45 minutes — active time must stay at 5 minutes!
  meter = pauseLiveMeter(meter, t0 + 5 * MIN);
  assert.equal(computeLiveActiveMs(meter, t0 + 50 * MIN), 5 * MIN);
  assert.equal(dueLiveBlocks(computeLiveActiveMs(meter, t0 + 50 * MIN), BLOCK_SEC), 0);

  // Double pause must be idempotent
  assert.equal(pauseLiveMeter(meter, t0 + 10 * MIN).pausedAt, t0 + 5 * MIN);

  // Resume at 50 minutes, talk 6 more minutes (total active = 11 min -> still 0 blocks)
  meter = resumeLiveMeter(meter, t0 + 50 * MIN);
  assert.equal(computeLiveActiveMs(meter, t0 + 56 * MIN), 11 * MIN);
  assert.equal(dueLiveBlocks(computeLiveActiveMs(meter, t0 + 56 * MIN), BLOCK_SEC), 0);

  // Talk 1 more minute (total active = 12 min -> 1 credit due)
  assert.equal(computeLiveActiveMs(meter, t0 + 57 * MIN), 12 * MIN);
  assert.equal(dueLiveBlocks(computeLiveActiveMs(meter, t0 + 57 * MIN), BLOCK_SEC), 1);

  // Talk 12 more minutes (total active = 24 min -> 2 credits due)
  assert.equal(dueLiveBlocks(computeLiveActiveMs(meter, t0 + 69 * MIN), BLOCK_SEC), 2);

  function computeLiveMsAfterPauseScenario() {
    let m = createLiveMeter("live-2", t0);
    m = pauseLiveMeter(m, t0 + 2 * MIN);
    m = resumeLiveMeter(m, t0 + 32 * MIN);
    return computeLiveActiveMs(m, t0 + 42 * MIN); // 2 + 10 = 12 active mins
  }
});

test("client live clock freezes active timer and guest/credit progress while paused", () => {
  const t0 = 5_000_000;
  const MIN = 60_000;

  let clock = createLiveClock(t0);
  assert.equal(getLiveClockMs(clock, t0 + 3 * MIN), 3 * MIN);
  assert.equal(dueCreditBlocks(getLiveClockMs(clock, t0 + 3 * MIN), 12 * 60), 0);
  assert.equal(secondsUntilNextCredit(3 * MIN, 12 * 60), 9 * 60);

  clock = pauseLiveClock(clock, t0 + 3 * MIN);
  assert.equal(clock.paused, true);
  // Even 30 minutes later while paused, elapsed time and blocks remain completely frozen
  assert.equal(getLiveClockMs(clock, t0 + 33 * MIN), 3 * MIN);
  assert.equal(dueCreditBlocks(getLiveClockMs(clock, t0 + 33 * MIN), 12 * 60), 0);

  // Resume at +33m, continue for 9m -> reaches 12 active minutes -> 1 credit due
  clock = resumeLiveClock(clock, t0 + 33 * MIN);
  const totalMs = getLiveClockMs(clock, t0 + 42 * MIN);
  assert.equal(totalMs, 12 * MIN);
  assert.equal(dueCreditBlocks(totalMs, 12 * 60), 1);
});

test("natural starter hooks, feedback pace detection, and visual explainer memory tricks", () => {
  assert(CONVERSATION_STARTER_HOOKS.length >= 4);
  for (const hook of CONVERSATION_STARTER_HOOKS) {
    assert(hook.label.length > 0 && hook.message.length > 10);
  }
  assert.equal(SESSION_FEEDBACK_MOODS.length, 4);
  assert(SESSION_FEEDBACK_TAGS.includes("Too fast"));

  assert.equal(shouldUseSlowerPace({ rating: 5, tags: ["Clear GIFs & visuals"] }), false);
  assert.equal(shouldUseSlowerPace({ rating: 4, tags: ["Too fast"] }), true);
  assert.equal(shouldUseSlowerPace({ rating: 2, tags: [] }), true);

  const oblivious = lessonForReply("Oblivious means not noticing what is happening around you.");
  assert.equal(oblivious?.scene, "oblivious");
  assert(oblivious?.memoryTip && oblivious.memoryTip.length > 10);

  const contrastLesson = lessonForReply('Instead of "I went there yesterday morning at go", say "I went there yesterday morning."');
  assert.equal(contrastLesson?.contrast?.say, "I went there yesterday morning");
  assert.equal(contrastLesson?.contrast?.avoid, "I went there yesterday morning at go");
});
