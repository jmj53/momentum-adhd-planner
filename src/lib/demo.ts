// Realistic sample data for trying the app and for the demo walkthrough.
// Two weeks of history where the user underestimates writing (~1.6x) and coding
// (~1.3x) but is accurate on reading, plus a week of open work and classes.

import { addDays, atMinutes, startOfDay } from './time';
import { initialState } from './state';
import type { AppState, BusyEvent, Category, Energy, FocusSession, Task } from './types';

export function demoState(now: Date, keep?: Partial<AppState['settings']>): AppState {
  const today = startOfDay(now);
  const tasks: Task[] = [];
  const sessions: FocusSession[] = [];
  let n = 0;
  const id = (p: string) => `${p}_demo_${++n}`;

  const history: { title: string; category: Category; steps: [string, number, number][] }[] = [
    { title: 'Lab report 3', category: 'writing', steps: [['Write methods', 30, 50], ['Write results', 30, 45], ['Write discussion', 40, 65]] },
    { title: 'Problem set 6', category: 'study', steps: [['Problems 1-4', 45, 55], ['Problems 5-8', 45, 60]] },
    { title: 'Reading response', category: 'writing', steps: [['Read article', 30, 35], ['Draft response', 25, 45]] },
    { title: 'Homework 4 (code)', category: 'coding', steps: [['Set up repo', 15, 20], ['Implement parser', 60, 80], ['Write tests', 30, 40]] },
    { title: 'Chapter 4 reading', category: 'reading', steps: [['Read 4.1-4.3', 40, 38], ['Read 4.4-4.6', 40, 42]] },
  ];
  history.forEach((h, hi) => {
    const taskId = id('task');
    const day = addDays(today, -13 + hi * 2);
    const subtasks = h.steps.map(([title, est, actual], si) => {
      const sid = id('sub');
      const start = atMinutes(day, 14 * 60 + si * 90);
      sessions.push({ id: id('ses'), taskId, subtaskId: sid, plannedMin: est, actualMin: actual, start: start.toISOString(), end: new Date(start.getTime() + actual * 60_000).toISOString(), focus: si === 0 ? 3 : si === 1 ? 2 : 1 });
      return { id: sid, title, estimateMin: est, done: true, spentMin: actual, completedAt: new Date(start.getTime() + actual * 60_000).toISOString() };
    });
    tasks.push({ id: taskId, title: h.title, category: h.category, energy: 'medium', subtasks, firstStep: 'Open the assignment', createdAt: addDays(day, -2).toISOString(), completedAt: subtasks.at(-1)!.completedAt });
  });

  // A few short sessions this week so the Insights chart has recent bars.
  [-5, -4, -2, -1].forEach((d, i) => {
    const t = tasks[i % tasks.length];
    const start = atMinutes(addDays(today, d), 15 * 60);
    sessions.push({ id: id('ses'), taskId: t.id, subtaskId: t.subtasks[0].id, plannedMin: 30, actualMin: 30 + i * 10, start: start.toISOString(), end: new Date(start.getTime() + (30 + i * 10) * 60_000).toISOString() });
  });

  const open: { title: string; category: Category; energy: Energy; dueDay: number; steps: [string, number][]; firstStep: string; ifThen: string }[] = [
    { title: 'CS 310 project milestone', category: 'coding', energy: 'high', dueDay: 3, firstStep: 'Open the repo and run the tests once', ifThen: 'If I start reading Reddit, then I will close the tab and write one line of code.', steps: [['Re-read milestone spec', 15], ['Implement search endpoint', 60], ['Write unit tests', 40], ['Write README section', 20]] },
    { title: 'Psych reading: chapters 5-6', category: 'reading', energy: 'medium', dueDay: 2, firstStep: 'Open the textbook to chapter 5', ifThen: 'If my mind wanders, then I will write down one question about the page.', steps: [['Read chapter 5', 45], ['Read chapter 6', 45], ['Write 3 discussion questions', 15]] },
    { title: 'Calc final review', category: 'study', energy: 'high', dueDay: 7, firstStep: 'Print the practice exam', ifThen: 'If a problem stumps me for 10 minutes, then I will mark it and move on.', steps: [['Practice exam part A', 50], ['Practice exam part B', 50], ['Review missed problems', 40], ['Formula sheet', 30]] },
    { title: 'Laundry and clean desk', category: 'chores', energy: 'low', dueDay: 4, firstStep: 'Carry the laundry basket to the door', ifThen: 'If I feel too tired, then I will just do the desk for 10 minutes.', steps: [['Start laundry', 10], ['Clear desk', 20]] },
  ];
  for (const o of open) {
    tasks.push({
      id: id('task'),
      title: o.title,
      category: o.category,
      energy: o.energy,
      deadline: atMinutes(addDays(today, o.dueDay), 23 * 60 + 59).toISOString(),
      subtasks: o.steps.map(([title, est]) => ({ id: id('sub'), title, estimateMin: est, done: false, spentMin: 0 })),
      firstStep: o.firstStep,
      ifThen: o.ifThen,
      createdAt: addDays(today, -1).toISOString(),
    });
  }

  const busy: BusyEvent[] = [];
  for (let d = 0; d < 14; d++) {
    const day = addDays(today, d);
    const dow = day.getDay();
    const add = (title: string, s: number, e: number) =>
      busy.push({ id: id('busy'), title, start: atMinutes(day, s).toISOString(), end: atMinutes(day, e).toISOString(), source: 'ics' });
    if (dow === 1 || dow === 3 || dow === 5) add('CS 310 lecture', 10 * 60, 11 * 60 + 15);
    if (dow === 2 || dow === 4) add('Calculus II', 13 * 60, 14 * 60 + 15);
    if (dow === 3) add('Work shift', 17 * 60, 20 * 60);
  }

  const base = initialState();
  return { ...base, tasks, sessions, busy, settings: { ...base.settings, ...keep }, onboarded: true };
}
