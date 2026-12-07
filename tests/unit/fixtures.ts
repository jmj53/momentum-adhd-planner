import type { Settings, Subtask, Task } from '../../src/lib/types';
import { DEFAULT_SETTINGS } from '../../src/lib/types';

let n = 0;
export function sub(title: string, estimateMin: number, extra: Partial<Subtask> = {}): Subtask {
  n += 1;
  return { id: `s${n}`, title, estimateMin, done: false, spentMin: 0, ...extra };
}

export function task(title: string, subtasks: Subtask[], extra: Partial<Task> = {}): Task {
  n += 1;
  return {
    id: `t${n}`,
    title,
    category: 'study',
    energy: 'medium',
    subtasks,
    firstStep: 'Open it',
    createdAt: '2026-12-01T12:00:00.000Z',
    ...extra,
  };
}

export function settings(extra: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, ...extra };
}

/** Monday Dec 7 2026, 8:00 local (tests run in America/Indiana/Indianapolis). */
export const MONDAY_8AM = new Date(2026, 11, 7, 8, 0, 0);
