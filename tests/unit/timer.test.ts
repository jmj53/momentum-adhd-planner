import { elapsedMs, extend, fmtClock, pause, resume, sessionMinutes, startTimer, view } from '../../src/lib/timer';

const M = 60_000;

describe('focus timer', () => {
  it('counts down from the planned time and into overtime', () => {
    const t = startTimer(0, 25);
    expect(view(t, 0)).toMatchObject({ remainingMs: 25 * M, fractionLeft: 1, isUp: false });
    expect(view(t, 10 * M).fractionLeft).toBeCloseTo(0.6);
    expect(view(t, 30 * M)).toMatchObject({ remainingMs: 0, overtimeMs: 5 * M, isUp: true, fractionLeft: 0 });
  });

  it('excludes paused time', () => {
    let t = startTimer(0, 25);
    t = pause(t, 5 * M);
    expect(elapsedMs(t, 20 * M)).toBe(5 * M);
    expect(view(t, 20 * M).paused).toBe(true);
    t = resume(t, 20 * M);
    expect(elapsedMs(t, 25 * M)).toBe(10 * M);
    // pausing twice or resuming while running is a no-op
    expect(pause(pause(t, 26 * M), 30 * M).pausedAt).toBe(26 * M);
    expect(resume(t, 30 * M)).toBe(t);
  });

  it('extends the planned time', () => {
    const t = extend(startTimer(0, 25), 10);
    expect(view(t, 30 * M).isUp).toBe(false);
  });

  it('records at least one minute, rounded', () => {
    expect(sessionMinutes(startTimer(0, 25), 10_000)).toBe(1);
    expect(sessionMinutes(startTimer(0, 25), 40.4 * M)).toBe(40);
  });

  it('formats a clock', () => {
    expect(fmtClock(0)).toBe('0:00');
    expect(fmtClock(65_000)).toBe('1:05');
    expect(fmtClock(25 * M)).toBe('25:00');
  });

  it('moves the ring in whole-minute steps and flags the last five minutes', () => {
    const t = startTimer(0, 25);
    expect(view(t, 0).ringFraction).toBe(1);
    // 30 s in: still 25 started minutes left, so the ring hasn't moved.
    expect(view(t, 30_000).ringFraction).toBe(1);
    expect(view(t, 61_000).ringFraction).toBeCloseTo(24 / 25);
    expect(view(t, 19 * 60_000).endingSoon).toBe(false);
    expect(view(t, 20 * 60_000).endingSoon).toBe(true);
    expect(view(t, 25 * 60_000).endingSoon).toBe(false);
    expect(view(t, 25 * 60_000).ringFraction).toBe(0);
  });
});
