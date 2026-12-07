import { useState } from 'react';
import { Focus, type FocusTarget } from './screens/Focus';
import { Insights } from './screens/Insights';
import { SettingsScreen } from './screens/Settings';
import { Tasks } from './screens/Tasks';
import { Today } from './screens/Today';
import { Week } from './screens/Week';

export type Tab = 'today' | 'tasks' | 'week' | 'insights' | 'settings';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: '◉' },
  { id: 'tasks', label: 'Tasks', icon: '☰' },
  { id: 'week', label: 'Week', icon: '▦' },
  { id: 'insights', label: 'Insights', icon: '◔' },
  { id: 'settings', label: 'Settings', icon: '⚙' },
];

export function App() {
  const [tab, setTab] = useState<Tab>('today');
  const [focus, setFocus] = useState<FocusTarget | null>(null);
  const [newTask, setNewTask] = useState(false);
  const goTo = (t: Tab, opts?: { newTask?: boolean }) => {
    setNewTask(!!opts?.newTask);
    setTab(t);
  };

  if (focus) return <Focus target={focus} onExit={() => setFocus(null)} />;

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">Momentum</span>
      </header>
      <main className="content">
        {tab === 'today' && <Today onStartFocus={setFocus} goTo={goTo} />}
        {tab === 'tasks' && <Tasks onStartFocus={setFocus} startNew={newTask} />}
        {tab === 'week' && <Week />}
        {tab === 'insights' && <Insights />}
        {tab === 'settings' && <SettingsScreen />}
      </main>
      <nav className="tabbar" aria-label="Main">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => goTo(t.id)}>
            <span aria-hidden="true" className="tab-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
