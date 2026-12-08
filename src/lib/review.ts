// Weekly planning ritual.
//
// Research (docs/RESEARCH.md, finding 5): CBT for adult ADHD centers on a
// regular planning routine with one task list and calendar. This module works
// out what the weekly review shows: wins since the last review (immediate,
// concrete reward), loose ends that need a decision, and whether a review is due.

import { signedErrorPct } from './estimation';
import { addDays, DAY } from './time';
import type { AppState, Task } from './types';

export interface WeekSummary {
  since: string;
  stepsDone: { task: string; step: string }[];
  tasksFinished: string[];
  focusMin: number;
  sessions: number;
  /** Average signed estimate error of steps finished in the window, or null. */
  avgErrorPct: number | null;
}

export function weekSummary(state: AppState, now: Date): WeekSummary {
  const since = state.lastReviewAt ?? addDays(now, -7).toISOString();
  const stepsDone: WeekSummary['stepsDone'] = [];
  const errors: number[] = [];
  for (const t of state.tasks) {
    for (const s of t.subtasks) {
      if (s.done && s.completedAt && s.completedAt >= since) {
        stepsDone.push({ task: t.title, step: s.title });
        if (s.spentMin > 0) errors.push(signedErrorPct(s.estimateMin, s.spentMin));
      }
    }
  }
  const sessions = state.sessions.filter((s) => s.start >= since);
  return {
    since,
    stepsDone,
    tasksFinished: state.tasks.filter((t) => t.completedAt && t.completedAt >= since).map((t) => t.title),
    focusMin: sessions.reduce((a, s) => a + s.actualMin, 0),
    sessions: sessions.length,
    avgErrorPct: errors.length ? Math.round(errors.reduce((a, b) => a + b, 0) / errors.length) : null,
  };
}

export type LooseEndReason = 'deadline-passed' | 'will-not-fit' | 'stalled';

export interface LooseEnd {
  task: Task;
  reason: LooseEndReason;
}

/** Open tasks that need a decision: missed deadline, won't fit, or untouched for a week. */
export function looseEnds(state: AppState, now: Date): LooseEnd[] {
  const out: LooseEnd[] = [];
  const unscheduled = new Set(state.plan?.unscheduled.map((u) => u.taskId) ?? []);
  for (const t of state.tasks) {
    if (t.completedAt) continue;
    if (t.deadline && t.deadline < now.toISOString()) {
      out.push({ task: t, reason: 'deadline-passed' });
    } else if (unscheduled.has(t.id)) {
      out.push({ task: t, reason: 'will-not-fit' });
    } else {
      const touched = t.subtasks.some((s) => s.spentMin > 0 || s.done);
      if (!touched && now.getTime() - new Date(t.createdAt).getTime() > 7 * DAY) out.push({ task: t, reason: 'stalled' });
    }
  }
  return out;
}

/** A review is due if one has never been done (and there is something to review), it's been 6+ days, or it's Sunday and not done today. */
export function reviewDue(state: AppState, now: Date): boolean {
  const hasStuff = state.tasks.length > 0 || state.inbox.length > 0;
  if (!hasStuff) return false;
  if (!state.lastReviewAt) return true;
  const last = new Date(state.lastReviewAt);
  if (now.getTime() - last.getTime() >= 6 * DAY) return true;
  return now.getDay() === 0 && last.toDateString() !== now.toDateString();
}

export function winMessage(s: WeekSummary): string {
  const n = s.stepsDone.length;
  if (n === 0 && s.focusMin === 0) return "A quiet week. That happens. Planning the next one is a real step, and you're doing it now.";
  if (n === 0) return `You put in ${s.focusMin} minutes of focus. Starting counts, even when nothing got checked off.`;
  if (s.tasksFinished.length > 0) return `You finished ${s.tasksFinished.length} task${s.tasksFinished.length === 1 ? '' : 's'} and ${n} step${n === 1 ? '' : 's'}. That's real progress.`;
  return `You finished ${n} step${n === 1 ? '' : 's'}. Each one makes the next easier.`;
}
