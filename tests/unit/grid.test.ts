import fc from 'fast-check';
import { backtest, backtestSeries } from '../../src/lib/estimation';
import { minuteOfDay, place, visibleRange } from '../../src/lib/grid';

const DAY = new Date(2026, 11, 7);
const at = (h: number, m = 0, d = 0) => new Date(2026, 11, 7 + d, h, m).toISOString();
const item = (s: string, e: string) => ({ id: 'x', start: s, end: e });

describe('week grid layout', () => {
  it('measures minutes from local midnight and clips to the day', () => {
    expect(minuteOfDay(at(9, 30), DAY)).toBe(570);
    expect(minuteOfDay(at(1, 0, 1), DAY)).toBe(1440);
    expect(minuteOfDay(at(23, 0, -1), DAY)).toBe(0);
  });

  it('spans wake to bed, widened to fit early or late items', () => {
    expect(visibleRange('07:30', '23:00', [])).toEqual({ startMin: 420, endMin: 1380 });
    expect(visibleRange('08:00', '22:00', [{ day: DAY, item: item(at(6, 15), at(7)) }])).toEqual({ startMin: 360, endMin: 1320 });
    expect(visibleRange('08:00', '00:30', [])).toEqual({ startMin: 480, endMin: 1440 }); // bedtime after midnight
  });

  it('places items as percentages and skips items outside the range', () => {
    const r = { startMin: 480, endMin: 1080 }; // 8 AM - 6 PM
    expect(place(item(at(8), at(9)), DAY, r)).toEqual({ top: 0, height: 10 });
    expect(place(item(at(13), at(13, 30)), DAY, r)).toEqual({ top: 50, height: 5 });
    expect(place(item(at(19), at(20)), DAY, r)).toBeNull();
    expect(place(item(at(17), at(20)), DAY, r)).toEqual({ top: 90, height: 10 }); // clipped
  });

  it('property: placed items always stay inside the column', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1439 }), fc.integer({ min: 1, max: 600 }), fc.integer({ min: 0, max: 22 }), fc.integer({ min: 1, max: 24 }), (s, len, lo, span) => {
        const r = { startMin: lo * 60, endMin: Math.min(1440, (lo + span) * 60) };
        const p = place(item(new Date(DAY.getTime() + s * 60_000).toISOString(), new Date(DAY.getTime() + (s + len) * 60_000).toISOString()), DAY, r);
        if (p) {
          expect(p.top).toBeGreaterThanOrEqual(0);
          expect(p.height).toBeGreaterThan(0);
          expect(p.top + p.height).toBeLessThanOrEqual(100 + 1e-9);
        }
      }),
    );
  });
});

describe('backtestSeries', () => {
  const obs = (est: number, act: number, i: number) => ({ category: 'writing' as const, estimateMin: est, actualMin: act, completedAt: new Date(2026, 10, 1 + i).toISOString() });

  it('is empty without enough history and averages over a rolling window', () => {
    expect(backtestSeries([])).toEqual([]);
    expect(backtestSeries([obs(20, 30, 0)])).toEqual([]);
    const history = Array.from({ length: 12 }, (_, i) => obs(20, 32, i)); // consistently 1.6x
    const s = backtestSeries(history, 5);
    expect(s).toHaveLength(11 - 5 + 1);
    // Raw error is constant; corrected error falls as the app learns the 1.6x.
    expect(new Set(s.map((p) => p.raw)).size).toBe(1);
    expect(s[s.length - 1].corrected).toBeLessThan(s[0].corrected);
    expect(s[s.length - 1].corrected).toBeLessThan(s[s.length - 1].raw);
  });

  it('agrees with the overall backtest when the window covers everything', () => {
    const history = [obs(20, 30, 0), obs(30, 30, 1), obs(25, 50, 2), obs(40, 35, 3)];
    const all = backtestSeries(history, 100);
    const bt = backtest(history);
    expect(all).toHaveLength(1);
    expect(all[0]).toEqual({ raw: bt.rawMape, corrected: bt.correctedMape });
  });
});
