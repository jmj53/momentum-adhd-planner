import { useState, type ChangeEvent } from 'react';
import { demoState } from '../lib/demo';
import { importIcs } from '../lib/ics';
import { exportData, hydrate, initialState } from '../lib/state';
import { addDays, fmtDay, fmtTime, startOfDay, uid } from '../lib/time';
import type { Motion, Settings, Theme } from '../lib/types';
import { PLAN_DAYS, useStore } from '../store';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function NumberField({ label, value, onChange, min, max, step = 5 }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; step?: number }) {
  return (
    <label>
      {label}
      <input type="number" min={min} max={max} step={step} value={value} onChange={(e) => {
        const n = Number(e.target.value);
        if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
      }} />
    </label>
  );
}

export function SettingsScreen() {
  const { state, dispatch, now } = useStore();
  const s = state.settings;
  const set = (patch: Partial<Settings>) => dispatch({ type: 'updateSettings', patch });
  const [msg, setMsg] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [win, setWin] = useState({ day: 5, start: '18:00', end: '23:00', label: 'Free evening' });
  const [ev, setEv] = useState({ title: '', date: '', start: '09:00', end: '10:00' });

  const onIcs = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const from = startOfDay(now());
      const events = importIcs(await file.text(), from, addDays(from, PLAN_DAYS + 7));
      dispatch({ type: 'replaceIcsBusy', events });
      setMsg(`Imported ${events.length} calendar event${events.length === 1 ? '' : 's'} for the next two weeks.`);
    } catch {
      setMsg("Couldn't read that file. Export your calendar as .ics and try again.");
    }
    e.target.value = '';
  };

  const onBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const loaded = hydrate(JSON.parse(await file.text()));
      dispatch({ type: 'replaceState', state: { ...loaded, settings: { ...loaded.settings, apiKey: s.apiKey } } });
      setMsg('Backup restored.');
    } catch {
      setMsg("That doesn't look like a Momentum backup.");
    }
    e.target.value = '';
  };

  const addEvent = () => {
    if (!ev.title.trim() || !ev.date) return;
    const start = new Date(`${ev.date}T${ev.start}`);
    const end = new Date(`${ev.date}T${ev.end}`);
    if (!(end > start)) return setMsg('End time must be after start time.');
    dispatch({ type: 'addBusy', event: { id: uid('busy'), title: ev.title.trim(), start: start.toISOString(), end: end.toISOString(), source: 'manual' } });
    setEv({ ...ev, title: '' });
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportData(state)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'momentum-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const manual = state.busy.filter((b) => b.source === 'manual').sort((a, b) => a.start.localeCompare(b.start));
  const icsCount = state.busy.filter((b) => b.source === 'ics').length;

  return (
    <section aria-labelledby="set-h">
      <h1 id="set-h">Settings</h1>
      {msg && <p className="card notice" role="status">{msg}</p>}

      <div className="card" data-tour="settings-assistant">
        <h2>Assistant</h2>
        <p data-testid="assistant-mode"><strong>{s.apiKey ? 'Using Claude (your API key)' : 'Using the built-in assistant (free, works offline)'}</strong></p>
        <p className="muted small">
          Everything works without an API key: the built-in assistant breaks down tasks, helps when you're stuck, and understands schedule feedback like "no work Friday after 5pm". Optionally, add an Anthropic API key (console.anthropic.com → API Keys) to use Claude instead, which handles unusual tasks and free-form feedback better. The key is stored only in this browser, sent only to Anthropic, and never included in backups. Clear the field to go back to the free assistant.
        </p>
        <label>
          Anthropic API key (optional)
          <div className="row">
            <input type={showKey ? 'text' : 'password'} value={s.apiKey} onChange={(e) => set({ apiKey: e.target.value.trim() })} placeholder="sk-ant-..." autoComplete="off" spellCheck={false} />
            <button onClick={() => setShowKey((x) => !x)}>{showKey ? 'Hide' : 'Show'}</button>
          </div>
        </label>
        <label>
          Model
          <select value={s.model} onChange={(e) => set({ model: e.target.value })}>
            <option value="claude-opus-5-5">Claude Opus 5.5 (best)</option>
            <option value="claude-sonnet-5-5">Claude Sonnet 5.5 (faster, cheaper)</option>
            <option value="claude-haiku-5-5">Claude Haiku 5.5 (fastest, cheapest)</option>
          </select>
        </label>
      </div>

      <div className="card">
        <h2>Appearance</h2>
        <label>Theme
          <select value={s.theme ?? 'system'} onChange={(e) => set({ theme: e.target.value as Theme })}>
            <option value="system">Match my device</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <label>Motion
          <select value={s.motion ?? 'system'} onChange={(e) => set({ motion: e.target.value as Motion })}>
            <option value="system">Match my device</option>
            <option value="reduce">Reduce motion (no animations)</option>
            <option value="full">Full motion</option>
          </select>
        </label>
        <p className="muted small">Reduce motion turns off page turns, slides and the moving timer sweep.</p>
      </div>

      <div className="card" data-tour="settings-sleep">
        <h2>Sleep</h2>
        <p className="muted small">A steady wake time and a protected wind-down help most with the late body clock common in ADHD. No work is ever scheduled in your wind-down.</p>
        <div className="grid2">
          <label>Wake up<input type="time" value={s.wakeTime} onChange={(e) => e.target.value && set({ wakeTime: e.target.value })} /></label>
          <label>Bedtime<input type="time" value={s.bedTime} onChange={(e) => e.target.value && set({ bedTime: e.target.value })} /></label>
          <NumberField label="Wind-down (min)" value={s.windDownMin} min={15} max={120} onChange={(n) => set({ windDownMin: n })} />
        </div>
      </div>

      <div className="card" data-tour="settings-rhythm">
        <h2>Work rhythm</h2>
        <div className="grid2">
          <label>Earliest work<input type="time" value={s.workStart} onChange={(e) => e.target.value && set({ workStart: e.target.value })} /></label>
          <label>Latest work<input type="time" value={s.workEnd} onChange={(e) => e.target.value && set({ workEnd: e.target.value })} /></label>
          <NumberField label="Focus block (min)" value={s.focusBlockMin} min={10} max={90} onChange={(n) => set({ focusBlockMin: n })} />
          <NumberField label="Break (min)" value={s.breakMin} min={3} max={30} step={1} onChange={(n) => set({ breakMin: n })} />
          <NumberField label="Max focus per day (min)" value={s.maxFocusMinPerDay} min={60} max={480} step={15} onChange={(n) => set({ maxFocusMinPerDay: n })} />
          <NumberField label="Max per task per day (min)" value={s.maxPerTaskPerDay} min={30} max={300} step={15} onChange={(n) => set({ maxPerTaskPerDay: n })} />
          <NumberField label="Buffer around events (min)" value={s.transitionBufferMin} min={0} max={30} onChange={(n) => set({ transitionBufferMin: n })} />
          <NumberField label="Movement block (min)" value={s.movementMin} min={5} max={60} onChange={(n) => set({ movementMin: n })} />
        </div>
        <label className="check"><input type="checkbox" checked={s.includeMovement} onChange={(e) => set({ includeMovement: e.target.checked })} /> Schedule movement before the hardest block each day</label>
        <p className="muted small">Your focus block length adapts automatically once you've done a few sessions.</p>
      </div>

      <div className="card">
        <h2>No-work times</h2>
        <ul className="list">
          {s.blockedWindows.map((w) => (
            <li key={w.id}>
              <span>{w.label}: {DAYS[w.day]} {w.start}–{w.end}</span>
              <button className="icon" aria-label={`Remove ${w.label}`} onClick={() => set({ blockedWindows: s.blockedWindows.filter((x) => x.id !== w.id) })}>✕</button>
            </li>
          ))}
        </ul>
        <div className="grid2">
          <label>Label<input value={win.label} onChange={(e) => setWin({ ...win, label: e.target.value })} /></label>
          <label>Day<select value={win.day} onChange={(e) => setWin({ ...win, day: Number(e.target.value) })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
          <label>From<input type="time" value={win.start} onChange={(e) => setWin({ ...win, start: e.target.value })} /></label>
          <label>To<input type="time" value={win.end} onChange={(e) => setWin({ ...win, end: e.target.value })} /></label>
        </div>
        <button onClick={() => win.start && win.end && win.start !== win.end && set({ blockedWindows: [...s.blockedWindows, { ...win, id: uid('win'), label: win.label.trim() || 'No work' }] })}>Add no-work time</button>
      </div>

      <div className="card" data-tour="settings-calendar">
        <h2>Calendar</h2>
        <p className="muted small">
          Import your classes and commitments so work is planned around them. In Google Calendar: Settings → Import &amp; export → Export, then pick the .ics file. Outlook and Apple Calendar can also export .ics. {icsCount > 0 && `${icsCount} imported events.`}
        </p>
        <label className="file">Import .ics file<input type="file" accept=".ics,text/calendar" onChange={onIcs} /></label>
        <h3>Add a one-off commitment</h3>
        <div className="grid2">
          <label>What<input value={ev.title} onChange={(e) => setEv({ ...ev, title: e.target.value })} placeholder="Work shift" /></label>
          <label>Date<input type="date" value={ev.date} onChange={(e) => setEv({ ...ev, date: e.target.value })} /></label>
          <label>Start<input type="time" value={ev.start} onChange={(e) => setEv({ ...ev, start: e.target.value })} /></label>
          <label>End<input type="time" value={ev.end} onChange={(e) => setEv({ ...ev, end: e.target.value })} /></label>
        </div>
        <button onClick={addEvent}>Add commitment</button>
        <ul className="list">
          {manual.map((b) => (
            <li key={b.id}>
              <span>{b.title}: {fmtDay(b.start)} {fmtTime(b.start)}–{fmtTime(b.end)}</span>
              <button className="icon" aria-label={`Remove ${b.title}`} onClick={() => dispatch({ type: 'removeBusy', id: b.id })}>✕</button>
            </li>
          ))}
        </ul>
      </div>

      <div className="card" data-tour="settings-data">
        <h2>Your data</h2>
        <p className="muted small">Everything stays in this browser. Back it up to move to another device.</p>
        <div className="row">
          <button onClick={download}>Download backup</button>
          <label className="file button">Restore backup<input type="file" accept="application/json,.json" onChange={onBackup} /></label>
          <button onClick={() => { if (confirm('Replace your data with sample tasks and history?')) { dispatch({ type: 'replaceState', state: demoState(now(), { apiKey: s.apiKey, model: s.model }) }); setMsg('Demo data loaded. Check Today, Week, and Insights.'); } }}>Load demo data</button>
          <button className="danger" onClick={() => { if (confirm('Erase all tasks, history, and settings in this browser?')) dispatch({ type: 'replaceState', state: initialState() }); }}>Erase everything</button>
        </div>
      </div>
    </section>
  );
}
