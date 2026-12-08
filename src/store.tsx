import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { ClaudeAssistant, type Assistant } from './lib/ai';
import { LocalAssistant } from './lib/localAssistant';
import { focusByHour, observationsFromTasks, suggestedFocusLength } from './lib/estimation';
import { buildPlan } from './lib/scheduler';
import { loadState, reducer, saveState, type Action } from './lib/state';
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
