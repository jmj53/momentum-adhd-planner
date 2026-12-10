// Core data model for Momentum. All times are stored as ISO strings so state
// serializes cleanly to localStorage and to JSON exports.

export const CATEGORIES = ['study', 'writing', 'coding', 'reading', 'chores', 'admin', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

export type Energy = 'low' | 'medium' | 'high';

export interface Subtask {
  id: string;
  title: string;
  /** Raw estimate in minutes, before the personal correction factor. */
  estimateMin: number;
  done: boolean;
  /** Minutes actually spent, summed from focus sessions. */
  spentMin: number;
  completedAt?: string;
}

export interface Task {
  id: string;
  title: string;
  notes?: string;
  category: Category;
  /** How demanding the task is; hard tasks get a movement block before them. */
  energy: Energy;
  deadline?: string;
  subtasks: Subtask[];
  /** A tiny, concrete first action (task-initiation support). */
  firstStep: string;
  /** Implementation intention: "If <obstacle>, then <response>". */
  ifThen?: string;
  createdAt: string;
  completedAt?: string;
}

export interface FocusSession {
  id: string;
  taskId: string;
  subtaskId: string;
  plannedMin: number;
  actualMin: number;
  start: string;
  end: string;
  /** Self-rated focus quality: 1 = scattered, 2 = okay, 3 = locked in. */
  focus?: 1 | 2 | 3;
}

export interface BusyEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  source: 'ics' | 'manual';
}

/** A recurring weekly window the user does not want work scheduled in. */
export interface BlockedWindow {
  id: string;
  /** 0 = Sunday ... 6 = Saturday */
  day: number;
  start: string; // HH:MM
  end: string; // HH:MM
  label: string;
}

export interface Settings {
  wakeTime: string; // HH:MM
  bedTime: string; // HH:MM (may be after midnight, e.g. 00:30)
  windDownMin: number;
  /** Earliest time work may start (defaults to wake + 30 min if unset). */
  workStart: string;
  /** Latest time work may end, before wind-down applies. */
  workEnd: string;
  focusBlockMin: number;
  breakMin: number;
  longBreakMin: number;
  movementMin: number;
  includeMovement: boolean;
  maxFocusMinPerDay: number;
  maxPerTaskPerDay: number;
  /** Buffer kept free around calendar events for transitions. */
  transitionBufferMin: number;
  blockedWindows: BlockedWindow[];
  apiKey: string;
  model: string;
  theme: Theme;
  /** 'system' follows the device's reduce-motion setting; 'reduce' turns animation off; 'full' keeps it on. */
  motion: Motion;
}

export type BlockKind = 'focus' | 'break' | 'movement' | 'winddown';

export interface PlanBlock {
  id: string;
  kind: BlockKind;
  start: string;
  end: string;
  title: string;
  taskId?: string;
  subtaskId?: string;
}

export interface UnscheduledChunk {
  taskId: string;
  subtaskId: string;
  title: string;
  minutes: number;
  reason: 'no-time-before-deadline' | 'no-time-in-horizon';
}

export interface Plan {
  generatedAt: string;
  horizonStart: string;
  horizonEnd: string;
  blocks: PlanBlock[];
  unscheduled: UnscheduledChunk[];
}

export interface InboxItem {
  id: string;
  text: string;
  at: string;
}

export type Theme = 'system' | 'light' | 'dark';
export type Motion = 'system' | 'reduce' | 'full';

/** One fixed-size page of the journal. Private: never sent to the assistant. */
export interface JournalPage {
  id: string;
  text: string;
  /** Short label for a bookmarked page, e.g. "Thoughts on changing majors". */
  bookmark?: string;
}

export interface AppState {
  version: 1;
  tasks: Task[];
  sessions: FocusSession[];
  busy: BusyEvent[];
  settings: Settings;
  plan: Plan | null;
  /** Chat-style log of schedule feedback and the assistant's replies. */
  feedbackLog: { at: string; from: 'user' | 'assistant'; text: string }[];
  onboarded: boolean;
  /** Quick-capture brain dump, sorted into tasks later. */
  inbox: InboxItem[];
  /** When the weekly planning ritual was last finished. */
  lastReviewAt?: string;
  /** Journal pages, in book order. */
  journal: JournalPage[];
}

export const DEFAULT_SETTINGS: Settings = {
  wakeTime: '08:00',
  bedTime: '23:30',
  windDownMin: 60,
  workStart: '09:00',
  workEnd: '22:00',
  focusBlockMin: 25,
  breakMin: 5,
  longBreakMin: 15,
  movementMin: 15,
  includeMovement: true,
  maxFocusMinPerDay: 240,
  maxPerTaskPerDay: 120,
  transitionBufferMin: 10,
  blockedWindows: [],
  apiKey: '',
  model: 'claude-opus-5-5',
  theme: 'system',
  motion: 'system',
};
