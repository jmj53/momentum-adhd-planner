import { useEffect, useState } from 'react';
import { CaptureButton } from './components/Capture';
import { Icon } from './components/Icon';
import type { Theme } from './lib/types';
import { Focus, type FocusTarget } from './screens/Focus';
import { Insights } from './screens/Insights';
import { Review } from './screens/Review';
import { SettingsScreen } from './screens/Settings';
import { Tasks } from './screens/Tasks';
import { Today } from './screens/Today';
import { Week } from './screens/Week';
import { useStore } from './store';

export type Tab = 'today' | 'tasks' | 'week' | 'insights' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'week', label: 'Week' },
  { id: 'insights', label: 'Insights' },
  { id: 'settings', label: 'Settings' },
];

const NEXT_THEME: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_ICON: Record<Theme, string> = { system: 'auto', light: 'sun', dark: 'moon' };
const THEME_LABEL: Record<Theme, string> = { system: 'Theme: match system', light: 'Theme: light', dark: 'Theme: dark' };

/** Applies the theme setting to <html data-theme>; 'system' defers to prefers-color-scheme. */
export function useTheme(theme: Theme) {
  useEffect(() => {
    const el = document.documentElement;
    if (theme === 'system') delete el.dataset.theme;
    else el.dataset.theme = theme;
  }, [theme]);
}

export function App() {
  const { state, dispatch } = useStore();
  const [tab, setTab] = useState<Tab>('today');
  const [focus, setFocus] = useState<FocusTarget | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [newTask, setNewTask] = useState(false);
  const theme = state.settings.theme ?? 'system';
  useTheme(theme);

  const goTo = (t: Tab, opts?: { newTask?: boolean }) => {
    setNewTask(!!opts?.newTask);
    setReviewing(false);
    setTab(t);
  };

  if (focus) return <Focus target={focus} onExit={() => setFocus(null)} />;

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">Momentum</span>
        <button className="icon ghost" aria-label={THEME_LABEL[theme]} title={THEME_LABEL[theme]} onClick={() => dispatch({ type: 'updateSettings', patch: { theme: NEXT_THEME[theme] } })}>
          <Icon name={THEME_ICON[theme]} size={20} />
        </button>
      </header>
      <main className="content">
        <div className="screen" key={reviewing ? 'review' : tab}>
          {reviewing ? (
            <Review onDone={() => setReviewing(false)} />
          ) : (
            <>
              {tab === 'today' && <Today onStartFocus={setFocus} goTo={goTo} onReview={() => setReviewing(true)} />}
              {tab === 'tasks' && <Tasks onStartFocus={setFocus} startNew={newTask} />}
              {tab === 'week' && <Week onReview={() => setReviewing(true)} />}
              {tab === 'insights' && <Insights />}
              {tab === 'settings' && <SettingsScreen />}
            </>
          )}
        </div>
      </main>
      <CaptureButton />
      <nav className="tabbar" aria-label="Main">
        {TABS.map((t) => {
          const active = !reviewing && tab === t.id;
          return (
            <button key={t.id} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} onClick={() => goTo(t.id)}>
              <Icon name={t.id} />
              <span>{t.label}</span>
              {t.id === 'tasks' && state.inbox.length > 0 && <span className="badge" aria-hidden="true">{state.inbox.length}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
