// App state reducer. Pure, so it is unit-tested directly.

import { DEFAULT_SETTINGS, type AppState, type BusyEvent, type FocusSession, type InboxItem, type JournalPage, type Plan, type Settings, type Task } from './types';

export const STORAGE_KEY = 'momentum.v1';
/** The user's real data while the tutorial shows sample data. */
export const TOUR_BACKUP_KEY = 'momentum.tourBackup';

export function initialState(): AppState {
  return {
    version: 1,
    tasks: [],
    sessions: [],
    busy: [],
    settings: { ...DEFAULT_SETTINGS },
    plan: null,
    feedbackLog: [],
    onboarded: false,
    inbox: [],
    journal: [],
  };
}

export type Action =
  | { type: 'addTask'; task: Task }
  | { type: 'updateTask'; task: Task }
  | { type: 'deleteTask'; id: string }
  | { type: 'setSubtaskDone'; taskId: string; subtaskId: string; done: boolean; at: string }
  | { type: 'logSession'; session: FocusSession }
  | { type: 'rateSession'; id: string; focus: 1 | 2 | 3 }
  | { type: 'replaceIcsBusy'; events: BusyEvent[] }
  | { type: 'addBusy'; event: BusyEvent }
  | { type: 'removeBusy'; id: string }
  | { type: 'updateSettings'; patch: Partial<Settings> }
  | { type: 'setPlan'; plan: Plan | null }
  | { type: 'addFeedback'; from: 'user' | 'assistant'; text: string; at: string }
  | { type: 'finishOnboarding' }
  | { type: 'addInbox'; item: InboxItem }
  | { type: 'removeInbox'; id: string }
  | { type: 'finishReview'; at: string }
  | { type: 'setJournal'; pages: JournalPage[] }
  | { type: 'replaceState'; state: AppState };

function withCompletion(task: Task, at: string): Task {
  const allDone = task.subtasks.length > 0 && task.subtasks.every((s) => s.done);
  if (allDone && !task.completedAt) return { ...task, completedAt: at };
  if (!allDone && task.completedAt) return { ...task, completedAt: undefined };
  return task;
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'addTask':
      return { ...state, tasks: [...state.tasks, action.task] };
    case 'updateTask':
      return { ...state, tasks: state.tasks.map((t) => (t.id === action.task.id ? action.task : t)) };
    case 'deleteTask':
      return {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== action.id),
        plan: state.plan
          ? { ...state.plan, blocks: state.plan.blocks.filter((b) => b.taskId !== action.id) }
          : null,
      };
    case 'setSubtaskDone':
      return {
        ...state,
        tasks: state.tasks.map((t) => {
          if (t.id !== action.taskId) return t;
          const subtasks = t.subtasks.map((s) =>
            s.id === action.subtaskId
              ? { ...s, done: action.done, completedAt: action.done ? action.at : undefined }
              : s,
          );
          return withCompletion({ ...t, subtasks }, action.at);
        }),
      };
    case 'logSession': {
      const ses = action.session;
      return {
        ...state,
        sessions: [...state.sessions, ses],
        tasks: state.tasks.map((t) =>
          t.id !== ses.taskId
            ? t
            : {
                ...t,
                subtasks: t.subtasks.map((s) =>
                  s.id === ses.subtaskId ? { ...s, spentMin: s.spentMin + ses.actualMin } : s,
                ),
              },
        ),
      };
    }
    case 'rateSession':
      return { ...state, sessions: state.sessions.map((x) => (x.id === action.id ? { ...x, focus: action.focus } : x)) };
    case 'replaceIcsBusy':
      return { ...state, busy: [...state.busy.filter((b) => b.source !== 'ics'), ...action.events] };
    case 'addBusy':
      return { ...state, busy: [...state.busy, action.event] };
    case 'removeBusy':
      return { ...state, busy: state.busy.filter((b) => b.id !== action.id) };
    case 'updateSettings':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'setPlan':
      return { ...state, plan: action.plan };
    case 'addFeedback':
      return { ...state, feedbackLog: [...state.feedbackLog, { at: action.at, from: action.from, text: action.text }] };
    case 'finishOnboarding':
      return { ...state, onboarded: true };
    case 'addInbox':
      return { ...state, inbox: [...state.inbox, action.item] };
    case 'removeInbox':
      return { ...state, inbox: state.inbox.filter((i) => i.id !== action.id) };
    case 'finishReview':
      return { ...state, lastReviewAt: action.at };
    case 'setJournal':
      return { ...state, journal: action.pages };
    case 'replaceState':
      return action.state;
  }
}

/** Validate and fill in loaded state so old or hand-edited data cannot crash the app. */
export function hydrate(raw: unknown): AppState {
  const base = initialState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppState>;
  if (r.version !== 1) return base;
  return {
    ...base,
    tasks: Array.isArray(r.tasks) ? r.tasks : [],
    sessions: Array.isArray(r.sessions) ? r.sessions : [],
    busy: Array.isArray(r.busy) ? r.busy : [],
    settings: { ...base.settings, ...(r.settings ?? {}) },
    plan: r.plan ?? null,
    feedbackLog: Array.isArray(r.feedbackLog) ? r.feedbackLog : [],
    onboarded: !!r.onboarded,
    inbox: Array.isArray(r.inbox) ? r.inbox : [],
    lastReviewAt: typeof r.lastReviewAt === 'string' ? r.lastReviewAt : undefined,
    journal: Array.isArray(r.journal)
      ? r.journal.filter((p): p is JournalPage => !!p && typeof p.id === 'string' && typeof p.text === 'string')
      : [],
  };
}

export function loadState(storage: Pick<Storage, 'getItem'> | undefined): AppState {
  try {
    // A leftover tutorial backup means the page closed mid-tour: the saved
    // state is sample data, so bring back the real data instead.
    const s = storage?.getItem(TOUR_BACKUP_KEY) ?? storage?.getItem(STORAGE_KEY);
    return s ? hydrate(JSON.parse(s)) : initialState();
  } catch {
    return initialState();
  }
}

export function saveState(storage: Pick<Storage, 'setItem'> | undefined, state: AppState): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the app keeps working in memory.
  }
}

/** Export without the API key, so a shared backup never leaks it. */
export function exportData(state: AppState): string {
  return JSON.stringify({ ...state, settings: { ...state.settings, apiKey: '' } }, null, 2);
}
