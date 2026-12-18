/**
 * Pure server-side helpers for Live Conversation credit metering.
 * Billing invariant:
 * - 1 credit covers each completed 12-minute (720s) block of ACTIVE conversation.
 * - Time spent paused never advances active elapsed time and can never trigger a debit.
 */

export type LiveMeterState = {
  id: string;
  blocksCharged: number;
  startedAt: number;
  pausedAt: number | null;
  totalPausedMs: number;
  expiresAt: number;
};

/** Small timing tolerance so client 10s interval jitter right around 12:00 does not get rejected. */
const BLOCK_TIMING_GRACE_MS = 3_000;

export function createLiveMeter(id: string, now = Date.now(), ttlMs = 24 * 60 * 60_000): LiveMeterState {
  return {
    id,
    blocksCharged: 0,
    startedAt: now,
    pausedAt: null,
    totalPausedMs: 0,
    expiresAt: now + ttlMs,
  };
}

export function computeLiveActiveMs(
  meter: Pick<LiveMeterState, "startedAt" | "pausedAt" | "totalPausedMs">,
  now = Date.now(),
): number {
  const effectiveNow = meter.pausedAt !== null ? Math.min(now, meter.pausedAt) : now;
  return Math.max(0, effectiveNow - meter.startedAt - meter.totalPausedMs);
}

export function pauseLiveMeter(meter: LiveMeterState, now = Date.now()): LiveMeterState {
  if (meter.pausedAt !== null) return meter;
  return {
    ...meter,
    pausedAt: now,
  };
}

export function resumeLiveMeter(
  meter: LiveMeterState,
  now = Date.now(),
  ttlMs = 24 * 60 * 60_000,
): LiveMeterState {
  if (meter.pausedAt === null) return meter;
  const pausedDuration = Math.max(0, now - meter.pausedAt);
  return {
    ...meter,
    pausedAt: null,
    totalPausedMs: meter.totalPausedMs + pausedDuration,
    expiresAt: Math.max(meter.expiresAt, now + ttlMs),
  };
}

export function dueLiveBlocks(activeMs: number, blockSeconds: number, graceMs = BLOCK_TIMING_GRACE_MS): number {
  if (activeMs <= 0 || blockSeconds <= 0) return 0;
  const blockMs = blockSeconds * 1000;
  if (activeMs + graceMs < blockMs) return 0;
  return Math.floor((activeMs + graceMs) / blockMs);
}
