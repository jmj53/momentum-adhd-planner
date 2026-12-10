import { useEffect, useState } from 'react';
import { CaptureButton } from './components/Capture';
import { Icon } from './components/Icon';
import { Tour, TourOffer } from './components/Tour';
import { TOUR_STEPS, type TourView } from './lib/tour';
import type { Motion, Theme } from './lib/types';
import { Focus, type FocusTarget } from './screens/Focus';
import { Insights } from './screens/Insights';
import { Journal } from './screens/Journal';
import { Review } from './screens/Review';
import { SettingsScreen } from './screens/Settings';
import { Tasks } from './screens/Tasks';
import { Today } from './screens/Today';
import { Week } from './screens/Week';
import { useStore } from './store';

export type Tab = 'today' | 'tasks' | 'week' | 'journal' | 'settings';

// Four bottom tabs (research: 3 to 5, fewer choices per screen). Settings lives behind the gear in the top bar.
const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'week', label: 'Week' },
  { id: 'journal', label: 'Journal' },
];

const NEXT_THEME: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_ICON: Record<Theme, string> = { system: 'auto', light: 'sun', dark: 'moon' };
const THEME_LABEL: Record<Theme, string> = { system: 'Theme: match system', light: 'Theme: light', dark: 'Theme: dark' };

const OFFER_KEY = 'momentum.tourOffered';
const TAB_OF_VIEW: Record<TourView, Tab | null> = { today: 'today', tasks: 'tasks', 'new-task': 'tasks', week: 'week', journal: 'journal', insights: 'week', settings: 'settings', review: null, focus: null };

function offerSeen(): boolean {
  try {
    return localStorage.getItem(OFFER_KEY) === '1';
  } catch {
    return true;
  }
}

/** Applies the theme setting to <html data-theme>; 'system' defers to prefers-color-scheme. */
export function useTheme(theme: Theme) {
  useEffect(() => {
    const el = document.documentElement;
    if (theme === 'system') delete el.dataset.theme;
    else el.dataset.theme = theme;
  }, [theme]);
}

/** Applies the motion setting to <html data-motion>; 'system' defers to prefers-reduced-motion. */
export function useMotion(motion: Motion) {
  useEffect(() => {
    const el = document.documentElement;
    if (motion === 'system') delete el.dataset.motion;
    else el.dataset.motion = motion;
  }, [motion]);
}

export function App() {
  const { state, dispatch, beginTour, endTour } = useStore();
  const [tab, setTab] = useState<Tab>('today');
  const [focus, setFocus] = useState<FocusTarget | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [newTask, setNewTask] = useState(false);
  const [tourIndex, setTourIndex] = useState<number | null>(null);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [offered, setOffered] = useState(offerSeen);
  const theme = state.settings.theme ?? 'system';
  useTheme(theme);
  useMotion(state.settings.motion ?? 'system');

  const goTo = (t: Tab, opts?: { newTask?: boolean }) => {
    setNewTask(!!opts?.newTask);
    setReviewing(false);
    setTab(t);
  };

  const dismissOffer = () => {
    setOffered(true);
    try { localStorage.setItem(OFFER_KEY, '1'); } catch { /* private mode */ }
  };

  const startTour = () => {
    dismissOffer();
    setFocus(null);
    beginTour();
    setTourIndex(0);
  };

  const stopTour = () => {
    endTour();
    setInsightsOpen(false);
    setTourIndex(null);
    goTo('today');
  };

  // While the tour runs it decides which screen is showing.
  const tourView = tourIndex === null ? null : TOUR_STEPS[tourIndex].view;
  const shownTab = tourView ? TAB_OF_VIEW[tourView] ?? tab : tab;
  const shownReview = tourView ? tourView === 'review' : reviewing;
  const shownNewTask = tourView ? tourView === 'new-task' : newTask;
  const shownInsights = tourView ? tourView === 'insights' : insightsOpen;
  const tourFocus: FocusTarget | null = (() => {
    if (tourView !== 'focus') return null;
    const block = state.plan?.blocks.find((b) => b.kind === 'focus' && b.taskId && b.subtaskId);
    if (block?.taskId && block.subtaskId) return { taskId: block.taskId, subtaskId: block.subtaskId, plannedMin: 25 };
    const t = state.tasks.find((x) => !x.completedAt && x.subtasks.some((s) => !s.done));
    const s = t?.subtasks.find((x) => !x.done);
    return t && s ? { taskId: t.id, subtaskId: s.id, plannedMin: 25 } : null;
  })();
  const touring = tourIndex !== null;
  const tour = touring && <Tour index={tourIndex} onIndex={setTourIndex} onEnd={stopTour} />;

  const shownFocus = tourFocus ?? (touring ? null : focus);
  if (shownFocus) {
    return (
      <>
        <div inert={touring}>
          <Focus key={touring ? 'tour' : 'real'} target={shownFocus} onExit={() => setFocus(null)} />
        </div>
        {tour}
      </>
    );
  }

  const screenKey = shownReview ? 'review' : `${shownTab}${shownNewTask ? '-new' : ''}`;

  return (
    <>
      <div className="app" inert={touring || shownInsights}>
        <header className="topbar">
          <span className="brand">Momentum</span>
          <div className="row tight">
            <button className="ghost tutorial-btn" data-tour="insights-button" aria-haspopup="dialog" onClick={() => setInsightsOpen(true)}>
              <Icon name="insights" size={18} /> <span className="narrow-hide">Insights</span>
            </button>
            <button className="ghost tutorial-btn" data-tour="tutorial-button" onClick={startTour}>
              <Icon name="help" size={18} /> Tutorial
            </button>
            <button className="icon ghost" aria-label={THEME_LABEL[theme]} title={THEME_LABEL[theme]} onClick={() => dispatch({ type: 'updateSettings', patch: { theme: NEXT_THEME[theme] } })}>
              <Icon name={THEME_ICON[theme]} size={20} />
            </button>
            <button
              className={`icon ghost${shownTab === 'settings' && !shownReview ? ' current' : ''}`}
              data-tour="settings-button"
              aria-label="Settings"
              title="Settings"
              aria-current={shownTab === 'settings' && !shownReview ? 'page' : undefined}
              onClick={() => goTo('settings')}
            >
              <Icon name="settings" size={20} />
            </button>
          </div>
        </header>
        <main className="content">
          {!offered && !touring && <TourOffer onStart={startTour} onDismiss={dismissOffer} />}
          <div className="screen" key={screenKey}>
            {shownReview ? (
              <Review onDone={() => setReviewing(false)} />
            ) : (
              <>
                {shownTab === 'today' && <Today onStartFocus={setFocus} goTo={goTo} onReview={() => setReviewing(true)} />}
                {shownTab === 'tasks' && <Tasks onStartFocus={setFocus} startNew={shownNewTask} />}
                {shownTab === 'week' && <Week onReview={() => setReviewing(true)} />}
                {shownTab === 'journal' && <Journal />}
                {shownTab === 'settings' && <SettingsScreen />}
              </>
            )}
          </div>
        </main>
        <CaptureButton />
        <nav className="tabbar" aria-label="Main">
          {TABS.map((t) => {
            const active = !shownReview && shownTab === t.id;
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
      {shownInsights && (
        <div inert={touring}>
          <InsightsSheet onClose={() => setInsightsOpen(false)} />
        </div>
      )}
      {tour}
    </>
  );
}

/** Insights as a pop-up page over the current screen, opened from the top bar. */
function InsightsSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Insights">
        <button className="icon ghost sheet-close" aria-label="Close insights" onClick={onClose} autoFocus>
          <Icon name="close" size={22} />
        </button>
        <Insights />
      </div>
    </div>
  );
}
