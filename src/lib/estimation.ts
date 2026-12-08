// Personal time-estimation learning.
//
// Research (docs/RESEARCH.md, findings 1-2): time estimation errors in ADHD are
// large and differ a lot between people, and signed feedback on timing errors
// improves accuracy. So instead of a fixed buffer, we learn a per-category
// correction factor from the user's own completed subtasks:
//
//   factor = exp( weighted mean of log(actual / estimate) )
//
// - log ratios make over- and under-estimates symmetric (2x and 0.5x cancel).
// - recent completions weigh more (exponential decay with a half-life).
// - the category estimate is shrunk toward the user's overall factor when the
//   category has little data, and the overall factor is shrunk toward 1.0.

import type { Category, Task } from './types';

export interface Observation {
  category: Category;
  estimateMin: number;
  actualMin: number;
  completedAt: string;
}

export interface Factor {
  factor: number;
  /** Number of observations that informed this factor. */
  n: number;
  /** 0..1, how much the factor is driven by the user's own data. */
  confidence: number;
}

export const MIN_FACTOR = 0.5;
export const MAX_FACTOR = 4;
/** Pseudo-observations pulling a factor toward its prior. */
export const PRIOR_WEIGHT = 3;
/** A completion this many observations ago counts half as much. */
export const HALF_LIFE = 10;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Turn completed subtasks into estimate-vs-actual observations. */
export function observationsFromTasks(tasks: Task[]): Observation[] {
  const obs: Observation[] = [];
  for (const t of tasks) {
    for (const s of t.subtasks) {
      if (s.done && s.completedAt && s.estimateMin > 0 && s.spentMin > 0) {
        obs.push({ category: t.category, estimateMin: s.estimateMin, actualMin: s.spentMin, completedAt: s.completedAt });
      }
    }
  }
  return obs.sort((a, b) => a.completedAt.localeCompare(b.completedAt));
}

function weightedLogMean(obs: Observation[]): { sum: number; weight: number } {
  // Newest observation has weight 1, older ones decay.
  let sum = 0;
  let weight = 0;
  const sorted = [...obs].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  const n = sorted.length;
  sorted.forEach((o, i) => {
    const age = n - 1 - i;
    const w = Math.pow(0.5, age / HALF_LIFE);
    const ratio = clamp(o.actualMin / o.estimateMin, MIN_FACTOR / 2, MAX_FACTOR * 2);
    sum += w * Math.log(ratio);
    weight += w;
  });
  return { sum, weight };
}

/** Overall factor across all categories, shrunk toward 1.0. */
export function overallFactor(obs: Observation[]): Factor {
  const { sum, weight } = weightedLogMean(obs);
  const logF = sum / (weight + PRIOR_WEIGHT); // prior log(1) = 0
  return {
    factor: clamp(Math.exp(logF), MIN_FACTOR, MAX_FACTOR),
    n: obs.length,
    confidence: weight / (weight + PRIOR_WEIGHT),
  };
}

/** Category factor, shrunk toward the user's overall factor. */
export function categoryFactor(obs: Observation[], category: Category): Factor {
  const overall = overallFactor(obs);
  const mine = obs.filter((o) => o.category === category);
  const { sum, weight } = weightedLogMean(mine);
  const logF = (sum + PRIOR_WEIGHT * Math.log(overall.factor)) / (weight + PRIOR_WEIGHT);
  return {
    factor: clamp(Math.exp(logF), MIN_FACTOR, MAX_FACTOR),
    n: mine.length,
    confidence: weight / (weight + PRIOR_WEIGHT),
  };
}

export function allCategoryFactors(obs: Observation[]): Record<Category, Factor> {
  const cats: Category[] = ['study', 'writing', 'coding', 'reading', 'chores', 'admin', 'other'];
  return Object.fromEntries(cats.map((c) => [c, categoryFactor(obs, c)])) as Record<Category, Factor>;
}

/** Apply a factor and round to 5 minutes (never below 5). */
export function adjustEstimate(rawMin: number, factor: number): number {
  return Math.max(5, Math.round((rawMin * factor) / 5) * 5);
}

/** Signed percentage error: +50 means it took 50% longer than estimated. */
export function signedErrorPct(estimateMin: number, actualMin: number): number {
  if (estimateMin <= 0) return 0;
  return Math.round(((actualMin - estimateMin) / estimateMin) * 100);
}

/**
 * Mean absolute percentage error of raw estimates vs the error that applying
 * the learned factor (computed only from earlier observations) would have had.
 * Used by Insights to show whether the app's corrections are helping.
 */
/** Per-step replay: each step's raw and corrected error, using only data from before it. */
export function backtestSteps(obs: Observation[]): { completedAt: string; raw: number; corrected: number }[] {
  const sorted = [...obs].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  const out: { completedAt: string; raw: number; corrected: number }[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const o = sorted[i];
    const f = categoryFactor(sorted.slice(0, i), o.category).factor;
    out.push({
      completedAt: o.completedAt,
      raw: Math.abs(o.actualMin - o.estimateMin) / o.actualMin,
      corrected: Math.abs(o.actualMin - o.estimateMin * f) / o.actualMin,
    });
  }
  return out;
}

export function backtest(obs: Observation[]): { rawMape: number; correctedMape: number; n: number } {
  const steps = backtestSteps(obs);
  const n = steps.length;
  if (n === 0) return { rawMape: 0, correctedMape: 0, n: 0 };
  const mean = (k: 'raw' | 'corrected') => Math.round((steps.reduce((a, s) => a + s[k], 0) / n) * 100);
  return { rawMape: mean('raw'), correctedMape: mean('corrected'), n };
}

/**
 * Rolling average error (%) over the last `window` replayed steps, for the
 * Insights trend chart. One point per step once the window is full (or from
 * the first step if there are fewer).
 */
export function backtestSeries(obs: Observation[], window = 5): { raw: number; corrected: number }[] {
  const steps = backtestSteps(obs);
  const w = Math.max(1, Math.min(window, steps.length));
  const out: { raw: number; corrected: number }[] = [];
  for (let i = w - 1; i < steps.length; i++) {
    const slice = steps.slice(i - w + 1, i + 1);
    out.push({
      raw: Math.round((slice.reduce((a, s) => a + s.raw, 0) / w) * 100),
      corrected: Math.round((slice.reduce((a, s) => a + s.corrected, 0) / w) * 100),
    });
  }
  return out;
}

/**
 * Suggested focus-block length from how long the user actually stays in
 * sessions (finding 10: no evidence for a fixed 25-minute Pomodoro).
 * Median of the last 10 sessions, rounded to 5 and clamped to 10-60.
 */
export function suggestedFocusLength(sessionMinutes: number[], fallback: number): number {
  const recent = sessionMinutes.filter((m) => m >= 3).slice(-10);
  if (recent.length < 3) return fallback;
  const s = [...recent].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  const median = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  return clamp(Math.round(median / 5) * 5, 10, 60);
}

/** Minimum rated sessions before hour preferences affect the schedule. */
export const MIN_RATED_SESSIONS = 5;

/**
 * Learned focus quality per hour of day (0..1), from session ratings.
 * Each rated session counts for every hour it overlapped. Hours with no data
 * get the user's average, and every hour is shrunk toward that average, so a
 * single great evening doesn't move all work to 11 PM.
 * Returns null until there are enough rated sessions.
 */
export function focusByHour(sessions: { start: string; end: string; focus?: 1 | 2 | 3 }[]): number[] | null {
  const rated = sessions.filter((s) => s.focus);
  if (rated.length < MIN_RATED_SESSIONS) return null;
  const toScore = (f: number) => (f - 1) / 2; // 1..3 -> 0..1
  const mean = rated.reduce((a, s) => a + toScore(s.focus!), 0) / rated.length;
  const sum = new Array(24).fill(0);
  const n = new Array(24).fill(0);
  for (const s of rated) {
    const start = new Date(s.start);
    const end = new Date(s.end);
    const hours = new Set<number>([start.getHours()]);
    for (let t = new Date(start); t < end; t.setMinutes(t.getMinutes() + 30)) hours.add(t.getHours());
    for (const h of hours) {
      sum[h] += toScore(s.focus!);
      n[h] += 1;
    }
  }
  const PRIOR = 2;
  return sum.map((x, h) => (x + PRIOR * mean) / (n[h] + PRIOR));
}
