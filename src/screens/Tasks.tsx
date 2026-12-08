import { useState } from 'react';
import { AssistantError } from '../lib/ai';
import { adjustEstimate, categoryFactor, observationsFromTasks } from '../lib/estimation';
import { fmtDuration, uid } from '../lib/time';
import { CATEGORIES, type Category, type Energy, type Task } from '../lib/types';
import { Icon } from '../components/Icon';
import { useStore } from '../store';
import type { FocusTarget } from './Focus';

interface Draft {
  id?: string;
  title: string;
  notes: string;
  deadline: string; // datetime-local value
  category: Category;
  energy: Energy;
  subtasks: { id: string; title: string; estimateMin: number; done: boolean; spentMin: number; completedAt?: string }[];
  firstStep: string;
  ifThen: string;
  ifThenOptions: string[];
  encouragement: string;
  /** Inbox item this task came from; removed from the inbox on save. */
  inboxId?: string;
}

const emptyDraft = (): Draft => ({
  title: '', notes: '', deadline: '', category: 'other', energy: 'medium', subtasks: [], firstStep: '', ifThen: '', ifThenOptions: [], encouragement: '',
});

function toLocalInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function fromTask(t: Task): Draft {
  return { id: t.id, title: t.title, notes: t.notes ?? '', deadline: toLocalInput(t.deadline), category: t.category, energy: t.energy, subtasks: t.subtasks, firstStep: t.firstStep, ifThen: t.ifThen ?? '', ifThenOptions: [], encouragement: '' };
}

function TaskEditor({ initial, onDone }: { initial: Draft; onDone: () => void }) {
  const { state, dispatch, assistant, now, focusLen } = useStore();
  const [d, setD] = useState<Draft>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const factor = categoryFactor(observationsFromTasks(state.tasks), d.category).factor;

  const breakDown = async () => {
    if (!d.title.trim()) {
      setError('Give the task a name first.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const b = await assistant().breakDown({
        title: d.title.trim(),
        notes: d.notes.trim() || undefined,
        deadline: d.deadline ? new Date(d.deadline).toISOString() : undefined,
        now: now(),
        focusBlockMin: focusLen,
      });
      set({
        category: b.category,
        energy: b.energy,
        subtasks: b.subtasks.map((s) => ({ id: uid('sub'), title: s.title, estimateMin: s.estimateMin, done: false, spentMin: 0 })),
        firstStep: b.firstStep,
        ifThenOptions: b.ifThenOptions,
        ifThen: b.ifThenOptions[0] ?? '',
        encouragement: b.encouragement,
      });
    } catch (e) {
      setError(e instanceof AssistantError ? e.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const updateSub = (i: number, patch: Partial<Draft['subtasks'][number]>) =>
    set({ subtasks: d.subtasks.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  const save = () => {
    if (!d.title.trim()) return setError('Give the task a name.');
    const subtasks = d.subtasks.filter((s) => s.title.trim());
    if (subtasks.length === 0) return setError('Add at least one step (or use "Break it down").');
    if (!d.firstStep.trim()) return setError('Add a tiny first step. It makes starting much easier.');
    const existing = state.tasks.find((t) => t.id === d.id);
    const task: Task = {
      id: d.id ?? uid('task'),
      title: d.title.trim(),
      notes: d.notes.trim() || undefined,
      category: d.category,
      energy: d.energy,
      deadline: d.deadline ? new Date(d.deadline).toISOString() : undefined,
      subtasks: subtasks.map((s) => ({ ...s, title: s.title.trim(), estimateMin: Math.max(5, Math.round(s.estimateMin) || 5) })),
      firstStep: d.firstStep.trim(),
      ifThen: d.ifThen.trim() || undefined,
      createdAt: existing?.createdAt ?? now().toISOString(),
      completedAt: existing?.completedAt,
    };
    dispatch({ type: existing ? 'updateTask' : 'addTask', task });
    if (d.inboxId) dispatch({ type: 'removeInbox', id: d.inboxId });
    onDone();
  };

  const rawTotal = d.subtasks.reduce((a, s) => a + (Number(s.estimateMin) || 0), 0);

  return (
    <div className="card editor" aria-label="Task editor">
      <label>What do you need to do?<input value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Write the history essay" autoFocus /></label>
      <label>Deadline (optional)<input type="datetime-local" value={d.deadline} onChange={(e) => set({ deadline: e.target.value })} /></label>
      <label>Notes for the assistant (optional)<textarea value={d.notes} onChange={(e) => set({ notes: e.target.value })} rows={2} placeholder="Length, requirements, what you've done so far…" /></label>
      <button className="primary" data-tour="break-down" onClick={breakDown} disabled={loading}>{loading ? 'Breaking it down…' : d.subtasks.length ? 'Break it down again' : 'Break it down for me'}</button>
      {error && <p className="error" role="alert">{error}</p>}
      {d.encouragement && <p className="encourage">{d.encouragement}</p>}

      <h3>Steps</h3>
      <ol className="sub-edit">
        {d.subtasks.map((s, i) => (
          <li key={s.id}>
            <input aria-label={`Step ${i + 1}`} value={s.title} onChange={(e) => updateSub(i, { title: e.target.value })} />
            <input aria-label={`Step ${i + 1} minutes`} type="number" min={5} step={5} value={s.estimateMin} onChange={(e) => updateSub(i, { estimateMin: Number(e.target.value) })} />
            <span className="muted small">min</span>
            <button className="icon" aria-label={`Remove step ${i + 1}`} onClick={() => set({ subtasks: d.subtasks.filter((_, j) => j !== i) })}>✕</button>
          </li>
        ))}
      </ol>
      <button onClick={() => set({ subtasks: [...d.subtasks, { id: uid('sub'), title: '', estimateMin: 25, done: false, spentMin: 0 }] })}>+ Add step</button>
      {d.subtasks.length > 0 && (
        <p className="muted small">
          Your guess: {fmtDuration(rawTotal)}. {factor !== 1 && `Based on your history (×${factor.toFixed(2)}), Momentum will plan ${fmtDuration(d.subtasks.reduce((a, s) => a + adjustEstimate(Number(s.estimateMin) || 5, factor), 0))}.`}
        </p>
      )}

      <div data-tour="task-plan">
      <div className="grid2">
        <label>Type<select value={d.category} onChange={(e) => set({ category: e.target.value as Category })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>How demanding?<select value={d.energy} onChange={(e) => set({ energy: e.target.value as Energy })}><option value="low">low</option><option value="medium">medium</option><option value="high">high</option></select></label>
      </div>
      <label>Tiny first step (under 2 minutes)<input value={d.firstStep} onChange={(e) => set({ firstStep: e.target.value })} placeholder="e.g. Open the doc and type the title" /></label>
      <fieldset>
        <legend>If-then plan for a likely distraction</legend>
        {d.ifThenOptions.map((o) => (
          <label key={o} className="radio"><input type="radio" name="ifthen" checked={d.ifThen === o} onChange={() => set({ ifThen: o })} /> {o}</label>
        ))}
        <input aria-label="If-then plan" value={d.ifThen} onChange={(e) => set({ ifThen: e.target.value })} placeholder="If I reach for my phone, then I will put it in another room." />
      </fieldset>
      </div>
      <div className="row">
        <button className="primary" onClick={save}>Save task</button>
        <button onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}

export function Tasks({ onStartFocus, startNew = false }: { onStartFocus: (t: FocusTarget) => void; startNew?: boolean }) {
  const { state, dispatch, now, focusLen } = useStore();
  const [editing, setEditing] = useState<Draft | null>(startNew ? emptyDraft() : null);
  const [showDone, setShowDone] = useState(false);
  const open = state.tasks.filter((t) => !t.completedAt).sort((a, b) => (a.deadline ?? '9').localeCompare(b.deadline ?? '9'));
  const done = state.tasks.filter((t) => t.completedAt);

  if (editing) return <section><h1>{editing.id ? 'Edit task' : 'New task'}</h1><TaskEditor initial={editing} onDone={() => setEditing(null)} /></section>;

  const renderTask = (t: Task, i: number) => {
    const doneCount = t.subtasks.filter((s) => s.done).length;
    const pct = Math.round((doneCount / Math.max(1, t.subtasks.length)) * 100);
    const nextSub = t.subtasks.find((s) => !s.done);
    return (
      <li key={t.id} className="card task" data-tour={i === 0 && !t.completedAt ? 'task-card' : undefined}>
        <div className="task-head">
          <h3>{t.title}</h3>
          {t.deadline && <span className="muted small">Due {new Date(t.deadline).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>}
        </div>
        <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${t.title} progress`}><span style={{ width: `${pct}%` }} /></div>
        <ul className="subs">
          {t.subtasks.map((s) => (
            <li key={s.id}>
              <label className="check">
                <input type="checkbox" checked={s.done} onChange={(e) => dispatch({ type: 'setSubtaskDone', taskId: t.id, subtaskId: s.id, done: e.target.checked, at: now().toISOString() })} />
                <span className={s.done ? 'strike' : ''}>{s.title}</span>
              </label>
              <span className="muted small">{s.spentMin ? `${fmtDuration(s.spentMin)} / ` : ''}{fmtDuration(s.estimateMin)}</span>
            </li>
          ))}
        </ul>
        <div className="row">
          {nextSub && <button className="primary" onClick={() => onStartFocus({ taskId: t.id, subtaskId: nextSub.id, plannedMin: focusLen })}>Focus now</button>}
          <button onClick={() => setEditing(fromTask(t))}>Edit</button>
          <button className="danger" onClick={() => { if (confirm(`Delete "${t.title}"?`)) dispatch({ type: 'deleteTask', id: t.id }); }}>Delete</button>
        </div>
      </li>
    );
  };

  return (
    <section aria-labelledby="tasks-h">
      <div className="row spread">
        <h1 id="tasks-h">Tasks</h1>
        <button className="primary" onClick={() => setEditing(emptyDraft())}>+ New task</button>
      </div>
      {state.inbox.length > 0 && (
        <div className="card inbox" aria-labelledby="inbox-h" data-tour="inbox">
          <h2 id="inbox-h"><Icon name="inbox" size={20} /> Inbox <span className="muted small">({state.inbox.length})</span></h2>
          <p className="muted small">Thoughts you parked. Turn each into a task, or let it go.</p>
          <ul className="list">
            {state.inbox.map((i) => (
              <li key={i.id}>
                <span>{i.text}</span>
                <span className="row">
                  <button onClick={() => setEditing({ ...emptyDraft(), title: i.text, inboxId: i.id })}>Make it a task</button>
                  <button className="icon" aria-label={`Remove "${i.text}" from inbox`} onClick={() => dispatch({ type: 'removeInbox', id: i.id })}><Icon name="close" size={16} /></button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {open.length === 0 && <p className="muted">Nothing here yet. Add one thing you've been avoiding; small is fine.</p>}
      <ul className="tasks">{open.map(renderTask)}</ul>
      {done.length > 0 && (
        <>
          <button className="link" onClick={() => setShowDone((x) => !x)}>{showDone ? 'Hide' : 'Show'} finished ({done.length})</button>
          {showDone && <ul className="tasks done">{done.map(renderTask)}</ul>}
        </>
      )}
    </section>
  );
}
