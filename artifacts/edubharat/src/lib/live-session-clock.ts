/**
 * Client-side pause-aware stopwatch & credit block calculator for Live Conversation.
 * Guarantees elapsed clock and credit/trial metering freeze instantaneously on pause.
 */

export type LiveSessionClock = {
  activeMs: number;
  runningSince: number | null;
  paused: boolean;
};

export function createLiveClock(now = Date.now()): LiveSessionClock {
  return {
    activeMs: 0,
    runningSince: now,
    paused: false,
  };
}

export function pauseLiveClock(clock: LiveSessionClock, now = Date.now()): LiveSessionClock {
  if (clock.paused) return clock;
  const extra = clock.runningSince !== null ? Math.max(0, now - clock.runningSince) : 0;
  return {
    activeMs: clock.activeMs + extra,
    runningSince: null,
    paused: true,
  };
}

export function resumeLiveClock(clock: LiveSessionClock, now = Date.now()): LiveSessionClock {
  if (!clock.paused) return clock;
  return {
    activeMs: clock.activeMs,
    runningSince: now,
    paused: false,
  };
}

export function getLiveClockMs(clock: LiveSessionClock | null | undefined, now = Date.now()): number {
  if (!clock) return 0;
  if (clock.paused || clock.runningSince === null) return clock.activeMs;
  return clock.activeMs + Math.max(0, now - clock.runningSince);
}

export function dueCreditBlocks(activeMs: number, blockSeconds = 12 * 60): number {
  if (activeMs <= 0 || blockSeconds <= 0) return 0;
  return Math.floor(activeMs / (blockSeconds * 1000));
}

export function secondsUntilNextCredit(activeMs: number, blockSeconds = 12 * 60): number {
  if (blockSeconds <= 0) return 0;
  const blockMs = blockSeconds * 1000;
  const intoCurrent = activeMs % blockMs;
  return Math.max(0, Math.ceil((blockMs - intoCurrent) / 1000));
}
