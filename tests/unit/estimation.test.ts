import fc from 'fast-check';
import {
  adjustEstimate,
  backtest,
  categoryFactor,
  MAX_FACTOR,
  MIN_FACTOR,
  observationsFromTasks,
  overallFactor,
  signedErrorPct,
  suggestedFocusLength,
  focusByHour,
  type Observation,
} from '../../src/lib/estimation';
import { sub, task } from './fixtures';

const obs = (category: Observation['category'], estimateMin: number, actualMin: number, day: number): Observation => ({
  category,
  estimateMin,
  actualMin,
  completedAt: `2026-12-${String(day).padStart(2, '0')}T12:00:00.000Z`,
});

describe('correction factor', () => {
  it('is 1.0 with no history', () => {
    expect(overallFactor([]).factor).toBe(1);
    expect(categoryFactor([], 'writing').factor).toBe(1);
    expect(categoryFactor([], 'writing').confidence).toBe(0);
  });

  it('learns that a user consistently takes 1.5x longer', () => {
    const history = Array.from({ length: 20 }, (_, i) => obs('writing', 40, 60, i + 1));
    const f = categoryFactor(history, 'writing');
    expect(f.factor).toBeGreaterThan(1.35);
    expect(f.factor).toBeLessThanOrEqual(1.5);
    expect(f.confidence).toBeGreaterThan(0.7);
  });

  it('shrinks toward 1.0 when there is little data', () => {
    const one = categoryFactor([obs('writing', 30, 90, 1)], 'writing').factor;
    expect(one).toBeGreaterThan(1);
    expect(one).toBeLessThan(2); // a single 3x observation should not jump to 3x
  });

  it('treats over- and under-estimates symmetrically', () => {
    // Same size errors in opposite directions roughly cancel (the newer one weighs
    // slightly more because of recency weighting).
    const f = overallFactor([obs('study', 30, 60, 1), obs('study', 60, 30, 1)]);
    expect(f.factor).toBeCloseTo(1, 1);
  });

  it('borrows the overall factor for a category with no data', () => {
    const history = Array.from({ length: 15 }, (_, i) => obs('coding', 30, 60, i + 1));
    const overall = overallFactor(history).factor;
    expect(categoryFactor(history, 'reading').factor).toBeCloseTo(overall, 5);
  });

  it('weighs recent completions more than old ones', () => {
    const oldSlow = Array.from({ length: 10 }, (_, i) => obs('study', 30, 90, i + 1));
    const newAccurate = Array.from({ length: 10 }, (_, i) => obs('study', 30, 30, i + 11));
    const f1 = categoryFactor([...oldSlow, ...newAccurate], 'study').factor;
    const newSlow = Array.from({ length: 10 }, (_, i) => obs('study', 30, 90, i + 11));
    const oldAccurate = Array.from({ length: 10 }, (_, i) => obs('study', 30, 30, i + 1));
    const f2 = categoryFactor([...oldAccurate, ...newSlow], 'study').factor;
    expect(f2).toBeGreaterThan(f1);
  });

  it('always stays within bounds (property)', () => {
    const arbObs = fc.record({
      category: fc.constantFrom('study', 'writing', 'coding', 'reading', 'chores', 'admin', 'other' as const),
      estimateMin: fc.integer({ min: 1, max: 600 }),
      actualMin: fc.integer({ min: 1, max: 2000 }),
      completedAt: fc.integer({ min: 1, max: 28 }).map((d) => `2026-12-${String(d).padStart(2, '0')}T00:00:00.000Z`),
    });
    fc.assert(
      fc.property(fc.array(arbObs, { maxLength: 60 }), (list) => {
        const f = categoryFactor(list as Observation[], 'study');
        return f.factor >= MIN_FACTOR && f.factor <= MAX_FACTOR && f.confidence >= 0 && f.confidence < 1;
      }),
    );
  });
});

describe('observationsFromTasks', () => {
  it('only uses finished subtasks with time spent', () => {
    const t = task('Essay', [
      sub('A', 30, { done: true, spentMin: 45, completedAt: '2026-12-02T00:00:00Z' }),
      sub('B', 30, { done: false, spentMin: 10 }),
      sub('C', 30, { done: true, spentMin: 0, completedAt: '2026-12-02T00:00:00Z' }),
    ], { category: 'writing' });
    const o = observationsFromTasks([t]);
    expect(o).toEqual([{ category: 'writing', estimateMin: 30, actualMin: 45, completedAt: '2026-12-02T00:00:00Z' }]);
  });
});

describe('adjustEstimate / signedErrorPct', () => {
  it('rounds to 5 minutes and never below 5', () => {
    expect(adjustEstimate(30, 1.5)).toBe(45);
    expect(adjustEstimate(22, 1.0)).toBe(20);
    expect(adjustEstimate(1, 0.5)).toBe(5);
  });
  it('gives signed error', () => {
    expect(signedErrorPct(30, 45)).toBe(50);
    expect(signedErrorPct(60, 30)).toBe(-50);
    expect(signedErrorPct(0, 30)).toBe(0);
  });
});

describe('backtest', () => {
  it('shows the learned factor beats raw estimates for a consistent user', () => {
    const history = Array.from({ length: 20 }, (_, i) => obs('writing', 40, 70, i + 1));
    const r = backtest(history);
    expect(r.n).toBe(19);
    expect(r.correctedMape).toBeLessThan(r.rawMape);
  });
  it('handles empty history', () => {
    expect(backtest([])).toEqual({ rawMape: 0, correctedMape: 0, n: 0 });
  });
});

describe('suggestedFocusLength', () => {
  it('falls back until there are 3 sessions', () => {
    expect(suggestedFocusLength([40, 40], 25)).toBe(25);
  });
  it('uses the median of recent sessions, clamped', () => {
    expect(suggestedFocusLength([20, 35, 40, 45, 50], 25)).toBe(40);
    expect(suggestedFocusLength([90, 100, 120], 25)).toBe(60);
    expect(suggestedFocusLength([5, 6, 7], 25)).toBe(10);
  });
});

describe('focusByHour', () => {
  const ses = (h: number, focus: 1 | 2 | 3, len = 25) => {
    const start = new Date(2026, 11, 1, h, 0);
    return { start: start.toISOString(), end: new Date(start.getTime() + len * 60_000).toISOString(), focus };
  };
  it('needs enough rated sessions', () => {
    expect(focusByHour([ses(9, 3), ses(9, 3), ses(15, 1), { start: '', end: '' }])).toBeNull();
  });
  it('scores well-rated hours above poorly-rated ones, shrunk toward the average', () => {
    const s = focusByHour([ses(9, 3), ses(9, 3), ses(9, 3), ses(15, 1), ses(15, 1), ses(15, 1)])!;
    expect(s).toHaveLength(24);
    expect(s[9]).toBeGreaterThan(s[15]);
    expect(s[9]).toBeLessThan(1);
    expect(s[3]).toBeCloseTo(0.5); // no data -> average
  });
  it('counts every hour a long session covers', () => {
    const s = focusByHour([ses(14, 3, 90), ses(9, 1), ses(9, 1), ses(9, 1), ses(9, 1)])!;
    expect(s[15]).toBeGreaterThan(s[9]);
  });
});
