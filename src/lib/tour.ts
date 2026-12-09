// Guided tutorial: the steps, the research they cite, and the popup layout math.
// Kept free of React so it can be unit tested.

import { demoState } from './demo';
import { addDays } from './time';
import type { AppState } from './types';

/** Where the app has to be for a step: a tab, or one of the full-screen views. */
export type TourView = 'today' | 'tasks' | 'new-task' | 'week' | 'review' | 'focus' | 'journal' | 'insights' | 'settings';

export interface TourStep {
  id: string;
  view: TourView;
  /** Value of the `data-tour` attribute to highlight; null shows a centered popup. */
  target: string | null;
  title: string;
  /** How to use it. */
  body: string;
  /** Why the app has it, in plain language. */
  why?: string;
  /** Findings in docs/RESEARCH.md behind this feature. */
  research?: number[];
}

/** Short versions of the findings in docs/RESEARCH.md (headings are matched in tests). */
export const FINDINGS: Record<number, { heading: string; evidence: string }> = {
  1: { heading: 'Time blindness is real, but it varies by person', evidence: 'Moderate' },
  2: { heading: 'Feedback on timing errors improves accuracy', evidence: 'Moderate' },
  3: { heading: "Delay aversion: far-off rewards don't motivate", evidence: 'Moderate to strong' },
  4: { heading: 'If-then plans (implementation intentions)', evidence: 'Moderate' },
  5: { heading: 'CBT skills: one system, prioritize, break it down', evidence: 'Strong' },
  6: { heading: 'Make time visible at the point of performance', evidence: 'Theory-driven' },
  7: { heading: 'Movement before hard work', evidence: 'Moderate' },
  8: { heading: 'Sleep: protect a consistent wake time and wind-down', evidence: 'Moderate' },
  9: { heading: 'Mainstream tools help finishing, not starting', evidence: 'Emerging' },
  10: { heading: 'Session length: no evidence for a fixed Pomodoro', evidence: 'Weak' },
  11: { heading: 'Body doubling: promising but unproven', evidence: 'Weak' },
};

export const RESEARCH_URL = 'https://github.iu.edu/jmj53/momentum-adhd-planner/blob/main/docs/RESEARCH.md';

/** GitHub's heading anchor: lowercase, punctuation dropped, spaces to hyphens. */
export function headingSlug(heading: string): string {
  return heading.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s/g, '-');
}

export function findingUrl(n: number): string {
  return `${RESEARCH_URL}#${headingSlug(`${n}. ${FINDINGS[n].heading}`)}`;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome', view: 'today', target: null,
    title: 'Welcome to Momentum',
    body: "This tour shows every part of the app in about 3 minutes. It uses a sample week of classes, tasks and history so every screen has something in it. Your own data is put back exactly as it was when the tour ends, even if you close the page.",
    why: 'Momentum is built around what research says helps people with ADHD get started, estimate time, and keep going.',
  },
  {
    id: 'now-card', view: 'today', target: 'now-card',
    title: 'Today: just the next thing',
    body: 'Today shows only the step you should do now (or next), not your whole list.',
    why: "A long list is overwhelming. Showing one task right when you need it is easier to act on than a list you have to look up and sort.",
    research: [6],
  },
  {
    id: 'first-step', view: 'today', target: 'first-step',
    title: 'A tiny first step and an if-then plan',
    body: 'Every task has a first step that takes under 2 minutes, and an "If..., then I will..." plan for your most likely distraction.',
    why: 'Starting is the hardest part. A tiny step lowers the bar, and if-then plans decide ahead of time what to do when a distraction hits.',
    research: [4, 9],
  },
  {
    id: 'start', view: 'today', target: 'start-buttons',
    title: 'Start, or just 5 minutes',
    body: 'Start runs the full planned block. "Just 5 minutes" is for days when starting feels impossible: commit to 5 minutes and see what happens.',
    why: 'Once you have started, keeping going is much easier than starting was.',
    research: [9],
  },
  {
    id: 'rest-of-today', view: 'today', target: 'rest-of-today',
    title: 'The rest of your day',
    body: 'Below are your focus blocks, short movement breaks before hard work, and a wind-down before bed. If you miss a block, the plan quietly moves the work later. Nothing turns red or piles up as "overdue".',
    why: 'Short exercise briefly improves focus. A protected wind-down and steady wake time help with the late sleep schedule common in ADHD.',
    research: [7, 8, 3],
  },
  {
    id: 'capture', view: 'today', target: 'capture',
    title: 'Quick capture',
    body: 'Tap + from any screen to jot down a thought in two taps. It goes to your inbox on the Tasks tab, to sort later.',
    why: 'Getting a stray thought out of your head and into one trusted place frees your attention for the task in front of you.',
    research: [5],
  },
  {
    id: 'task-card', view: 'tasks', target: 'task-card',
    title: 'Tasks, in small steps',
    body: 'Each task is split into steps with time estimates and a progress bar. Tick steps off here, or press "Focus now" to start the next one.',
    why: 'A deadline two weeks away does not feel real. Small steps due soon, each with visible progress, give a reward right away.',
    research: [3, 5],
  },
  {
    id: 'inbox', view: 'tasks', target: 'inbox',
    title: 'Your inbox',
    body: 'Captured thoughts wait here. Turn one into a task, or let it go. No need to sort them the moment they show up.',
    research: [5],
  },
  {
    id: 'break-down', view: 'new-task', target: 'break-down',
    title: 'Let the assistant break it down',
    body: 'Type what you need to do (and a deadline if there is one), then press "Break it down for me". The assistant suggests steps, minutes for each, a first step and if-then plans. You can edit all of it. It works for free with no setup; adding a Claude API key in Settings makes it smarter with unusual tasks.',
    why: 'Breaking big tasks into concrete steps is one of the core skills taught in therapy for adult ADHD, and one of the hardest to do on your own.',
    research: [5],
  },
  {
    id: 'plan-edit', view: 'new-task', target: 'task-plan',
    title: 'Steps, first step and if-then',
    body: 'Check the steps and minutes, pick how demanding the task is, and choose an if-then plan. Once you have some history, Momentum shows how long it will really plan for, based on how long things usually take you.',
    research: [1, 4],
  },
  {
    id: 'timer', view: 'focus', target: 'timer',
    title: 'Focus mode: time you can see',
    body: 'Focus mode hides everything except the step, the first action, and a big countdown ring. Pause, or add 5 minutes. When time is up, you can keep going if you are in the zone.',
    why: 'Time is hard to feel with ADHD. A visible countdown shows how much is left without you having to keep track.',
    research: [6, 10],
  },
  {
    id: 'stuck', view: 'focus', target: 'focus-controls',
    title: '"I\'m stuck"',
    body: 'Press "I\'m stuck" and say what is in the way ("overwhelmed", "bored", "it has to be perfect"). The assistant gives you a smaller step and a 5-minute restart.',
    why: 'Most to-do apps help you finish things. People with ADHD say starting, and the feelings around starting, are the real problem.',
    research: [9],
  },
  {
    id: 'park', view: 'focus', target: 'park',
    title: 'Park a distracting thought',
    body: 'Remembered something mid-session? Write it here and get back to work. It waits in your inbox.',
    research: [5],
  },
  {
    id: 'finish', view: 'focus', target: 'finish',
    title: 'Finish or stop, and learn',
    body: 'When you finish a step, Momentum shows "you guessed X, it took Y" and asks how your focus was. Stopping early is fine: progress is saved and the rest is rescheduled.',
    why: 'Seeing how far off your guess was, right away, makes future guesses better. Focus ratings teach the app which hours work best for you.',
    research: [2, 1],
  },
  {
    id: 'week-grid', view: 'week', target: 'week-view',
    title: 'Your week, planned for you',
    body: 'Momentum fits every step into your free time before its deadline, around your classes and other calendar events. It spreads work across days instead of cramming, and puts demanding work in the hours you focus best. Switch between Grid and List here.',
    why: 'One place with both your calendar and your tasks, prioritized for you, is a core skill from therapy for adult ADHD.',
    research: [5, 3],
  },
  {
    id: 'week-actions', view: 'week', target: 'week-actions',
    title: 'Replan, export, review',
    body: '"Replan from now" rebuilds the plan from this minute. "Export to calendar" saves the plan as a file for Google or Apple Calendar. "Weekly review" opens the weekly ritual (next step).',
    research: [5],
  },
  {
    id: 'feedback', view: 'week', target: 'feedback',
    title: 'Change the plan in plain words',
    body: 'Type things like "No work Friday after 5", "days feel too packed" or "I focus better in 40-minute blocks". The assistant changes your settings and the plan updates right away.',
    why: 'Setting up rules and forms is a common reason people give up on planners. Saying what you want is faster.',
    research: [9],
  },
  {
    id: 'review', view: 'review', target: 'review-steps',
    title: 'The weekly review',
    body: 'Once a week, Today suggests a 5-minute review in 4 steps: see your wins, decide on loose ends (move the deadline, keep, or drop), empty your inbox, and check next week.',
    why: 'A regular planning routine is one of the skills taught in therapy for adult ADHD. Looking at wins first keeps it encouraging.',
    research: [5],
  },
  {
    id: 'journal', view: 'journal', target: 'journal-book',
    title: 'Your journal',
    body: 'Not every thought is a task. The Journal is a private notebook for everything else. Write on the lined pages and add the date yourself, like a paper journal. When a page fills up, your writing carries on to the next one. Turn pages with Back and Next, by swiping on a phone, or with Page Up and Page Down.',
    why: 'A thought you write down stops circling in your head. Keeping the journal in an app you already open means it is always with you.',
  },
  {
    id: 'journal-bookmarks', view: 'journal', target: 'journal-bookmarks',
    title: 'Bookmark a page',
    body: 'Tap the ribbon at the top of a page and give it a short label, like "Thinking about changing majors". Bookmarks lists them so you can jump straight back. The journal stays on this device, is included in your backups, and is never sent to the assistant.',
  },
  {
    id: 'insights-button', view: 'week', target: 'insights-button',
    title: 'Insights',
    body: 'Insights opens as a pop-up from this button. It shows what Momentum has learned about how long things take you.',
  },
  {
    id: 'focus-bars', view: 'insights', target: 'focus-bars',
    title: 'Insights: focus time',
    body: 'Your focus minutes for the last 7 days. Your focus block length adapts to how long you usually stay in a session.',
    why: 'There is no good evidence that one fixed session length (like 25-minute Pomodoros) suits everyone, so Momentum adjusts to you.',
    research: [10],
  },
  {
    id: 'multipliers', view: 'insights', target: 'multipliers',
    title: 'Your time multipliers',
    body: '×1.5 for writing means writing usually takes you 50% longer than you guess. Momentum learns a multiplier for each type of task and plans with it, so your week stops overflowing.',
    why: 'Time blindness differs from person to person and task to task, so the app learns yours instead of assuming.',
    research: [1],
  },
  {
    id: 'trend', view: 'insights', target: 'learning',
    title: 'Is the learning helping?',
    body: 'Momentum checks itself: it replays your past steps and compares its corrected estimates with your raw guesses. The lower the green line stays below the purple one, the more the learning is helping.',
    research: [2],
  },
  {
    id: 'assistant', view: 'settings', target: 'settings-assistant',
    title: 'The assistant',
    body: 'Everything works free and offline with the built-in assistant. Optionally add an Anthropic API key to use Claude instead. The key stays in this browser only and is never included in backups.',
  },
  {
    id: 'sleep', view: 'settings', target: 'settings-sleep',
    title: 'Sleep and work hours',
    body: 'Set your wake time, bedtime and wind-down. Work is never scheduled into your wind-down or sleep.',
    research: [8],
  },
  {
    id: 'rhythm', view: 'settings', target: 'settings-rhythm',
    title: 'Work rhythm and limits',
    body: 'Focus block length, breaks, movement breaks, and a daily focus limit so no day gets overloaded.',
    research: [10, 7],
  },
  {
    id: 'calendar', view: 'settings', target: 'settings-calendar',
    title: 'Bring in your calendar',
    body: 'Import a calendar file (.ics) from Google, Outlook or Apple Calendar, or add busy times by hand. Momentum plans around them.',
    research: [5],
  },
  {
    id: 'data', view: 'settings', target: 'settings-data',
    title: 'Your data stays with you',
    body: 'Everything is stored in this browser, with no account. Back up and restore here, or load the sample data to explore.',
  },
  {
    id: 'done', view: 'today', target: 'tutorial-button',
    title: "You're ready",
    body: "When you finish, your own data comes back. A good first move: add one thing you've been putting off and let the assistant break it down. You can replay this tour any time with the Tutorial button.",
  },
];

/** Sample data for the tour: the demo week plus a couple of inbox items. */
export function tourState(now: Date, keep: Partial<AppState['settings']>): AppState {
  const s = demoState(now, keep);
  return {
    ...s,
    inbox: [
      { id: 'inbox_tour_1', text: 'Email the TA about the extension', at: now.toISOString() },
      { id: 'inbox_tour_2', text: 'Buy a birthday card for Sam', at: now.toISOString() },
    ],
    journal: [
      { id: 'page_tour_1', text: `${day(now, -6)}
First real snow today. I walked the long way to class just to see it. I always forget how much better I feel when I go outside before sitting down to work.` },
      { id: 'page_tour_2', text: `${day(now, -3)}
Talked to my advisor about switching to cognitive science. I didn't expect to feel this relieved just saying it out loud. Need to think about what I'd lose and what I'd gain.`, bookmark: 'Thinking about changing majors' },
      { id: 'page_tour_3', text: `${day(now, -1)}
Good day. Finished the lab report a day early, which has never happened.` },
    ],
  };
}

const day = (now: Date, offset: number) => addDays(now, offset).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

export interface Rect { top: number; left: number; width: number; height: number }

/**
 * Where to put the popup: below the highlighted element if it fits, otherwise
 * above, otherwise pinned to the bottom of the screen (for tall targets).
 * With no target, it is centered.
 */
export function placePopup(
  target: Rect | null,
  popup: { width: number; height: number },
  viewport: { width: number; height: number },
  gap = 12,
): { top: number; left: number; side: 'below' | 'above' | 'bottom' | 'center' } {
  const clampLeft = (x: number) => Math.max(gap, Math.min(viewport.width - popup.width - gap, x));
  if (!target) {
    return { top: Math.max(gap, (viewport.height - popup.height) / 2), left: clampLeft((viewport.width - popup.width) / 2), side: 'center' };
  }
  const left = clampLeft(target.left + target.width / 2 - popup.width / 2);
  const below = target.top + target.height + gap;
  if (below + popup.height <= viewport.height - gap) return { top: below, left, side: 'below' };
  const above = target.top - gap - popup.height;
  if (above >= gap) return { top: above, left, side: 'above' };
  return { top: Math.max(gap, viewport.height - popup.height - gap), left, side: 'bottom' };
}
