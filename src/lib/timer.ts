// Focus timer math, kept pure so it is testable and robust to background-tab
// throttling (elapsed time is always computed from timestamps, never by counting ticks).

export interface TimerState {
  startedAt: number;
  /** Total ms spent paused so far, not counting a pause in progress. */
  pausedMs: number;
  /** When the current pause began, or null if running. */
  pausedAt: number | null;
  plannedMin: number;
}

export function startTimer(now: number, plannedMin: number): TimerState {
  return { startedAt: now, pausedMs: 0, pausedAt: null, plannedMin };
}

export function pause(t: TimerState, now: number): TimerState {
  return t.pausedAt === null ? { ...t, pausedAt: now } : t;
}

export function resume(t: TimerState, now: number): TimerState {
  return t.pausedAt === null ? t : { ...t, pausedMs: t.pausedMs + (now - t.pausedAt), pausedAt: null };
}

export function extend(t: TimerState, minutes: number): TimerState {
  return { ...t, plannedMin: t.plannedMin + minutes };
}

export function elapsedMs(t: TimerState, now: number): number {
  const end = t.pausedAt ?? now;
  return Math.max(0, end - t.startedAt - t.pausedMs);
}

export function view(t: TimerState, now: number) {
  const elapsed = elapsedMs(t, now);
  const planned = t.plannedMin * 60_000;
  const remaining = planned - elapsed;
  return {
    elapsedMs: elapsed,
    remainingMs: Math.max(0, remaining),
    overtimeMs: Math.max(0, -remaining),
    /** 1 at the start, 0 when time is up. */
    fractionLeft: planned > 0 ? Math.max(0, Math.min(1, remaining / planned)) : 0,
    /** Like fractionLeft, but moves in whole-minute steps so the ring isn't in constant motion. */
    ringFraction: planned > 0 ? Math.max(0, Math.min(1, (Math.ceil(Math.max(0, remaining) / 60_000) * 60_000) / planned)) : 0,
    /** In the last five minutes: time to start wrapping up. */
    endingSoon: remaining > 0 && remaining <= 5 * 60_000,
    isUp: remaining <= 0,
    paused: t.pausedAt !== null,
  };
}

export function fmtClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Minutes to record for a session: rounded, at least 1. */
export function sessionMinutes(t: TimerState, now: number): number {
  return Math.max(1, Math.round(elapsedMs(t, now) / 60_000));
}
