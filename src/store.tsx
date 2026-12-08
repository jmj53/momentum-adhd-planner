import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { ClaudeAssistant, type Assistant } from './lib/ai';
import { LocalAssistant } from './lib/localAssistant';
import { focusByHour, observationsFromTasks, suggestedFocusLength } from './lib/estimation';
import { buildPlan } from './lib/scheduler';
import { hydrate, loadState, reducer, saveState, TOUR_BACKUP_KEY, type Action } from './lib/state';
import { tourState } from './lib/tour';
import type { AppState } from './lib/types';

export const PLAN_DAYS = 7;

interface Store {
  state: AppState;
  dispatch: (a: Action) => void;
  /** Claude when an API key is set, otherwise the free built-in assistant. */
  assistant: () => Assistant;
  now: () => Date;
  replan: () => void;
  focusLen: number;
  /** Swap in sample data for the tutorial, keeping a backup of the real data. */
  beginTour: () => void;
  /** Put the real data back. */
  endTour: () => void;
}

const Ctx = createContext<Store | null>(null);

export interface StoreProviderProps {
  children: ReactNode;
  initial?: AppState;
  /** Injected in tests to avoid real API calls. */
  assistantFactory?: (state: AppState) => Assistant;
  now?: () => Date;
  storage?: Storage;
}

export function StoreProvider({ children, initial, assistantFactory, now = () => new Date(), storage }: StoreProviderProps) {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  const [state, dispatch] = useReducer(reducer, undefined, () => initial ?? loadState(store));
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => saveState(store, state), [state, store]);
  // loadState already restored any leftover tutorial backup; now that it is
  // saved as the real state, drop the backup.
  useEffect(() => {
    try { store?.removeItem(TOUR_BACKUP_KEY); } catch { /* blocked storage */ }
  }, [store]);
  const touring = useRef(false);
  const backup = useRef<AppState | null>(null);

  const focusLen = useMemo(
    () => suggestedFocusLength(state.sessions.map((s) => s.actualMin), state.settings.focusBlockMin),
    [state.sessions, state.settings.focusBlockMin],
  );

  const replan = () => {
    const s = stateRef.current;
    dispatch({
      type: 'setPlan',
      plan: buildPlan({
        now: now(),
        days: PLAN_DAYS,
        tasks: s.tasks,
        observations: observationsFromTasks(s.tasks),
        busy: s.busy,
        settings: s.settings,
        focusLen: suggestedFocusLength(s.sessions.map((x) => x.actualMin), s.settings.focusBlockMin),
        hourScores: focusByHour(s.sessions),
      }),
    });
  };

  // Re-plan whenever the inputs change, so missed or changed work is
  // rescheduled automatically instead of piling up as "overdue".
  useEffect(replan, [state.tasks, state.busy, state.settings, state.sessions]); // eslint-disable-line react-hooks/exhaustive-deps

  const value: Store = {
    state,
    dispatch,
    assistant: () => {
      if (assistantFactory) return assistantFactory(stateRef.current);
      const { apiKey, model } = stateRef.current.settings;
      return apiKey ? new ClaudeAssistant(apiKey, model) : new LocalAssistant();
    },
    now,
    replan,
    focusLen,
    beginTour: () => {
      if (touring.current) return;
      const real = stateRef.current;
      try { store?.setItem(TOUR_BACKUP_KEY, JSON.stringify(real)); } catch { /* kept in memory below */ }
      backup.current = real;
      touring.current = true;
      const { apiKey, model, theme } = real.settings;
      dispatch({ type: 'replaceState', state: tourState(now(), { apiKey, model, theme }) });
    },
    endTour: () => {
      if (!touring.current) return;
      touring.current = false;
      let real = backup.current;
      try {
        const saved = store?.getItem(TOUR_BACKUP_KEY);
        if (saved) real = hydrate(JSON.parse(saved));
        store?.removeItem(TOUR_BACKUP_KEY);
      } catch { /* fall back to the in-memory copy */ }
      backup.current = null;
      if (real) dispatch({ type: 'replaceState', state: real });
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

/** Re-render every `ms` so clocks and "now" views stay current. */
export function useTick(ms: number): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return t;
}
