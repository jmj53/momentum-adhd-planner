import { useState } from 'react';
import { FeedbackBox } from '../components/FeedbackBox';
import { AssistantError } from '../lib/ai';
import { looseEnds, weekSummary, winMessage, type LooseEndReason } from '../lib/review';
import { addDays, fmtDuration, minutesBetween, sameDay, startOfDay, uid } from '../lib/time';
import type { Task } from '../lib/types';
import { PLAN_DAYS, useStore } from '../store';

const STEPS = ['Your week', 'Loose ends', 'Inbox', 'Next week'] as const;

const REASON_TEXT: Record<LooseEndReason, string> = {
  'deadline-passed': 'The deadline has passed.',
  'will-not-fit': "There isn't enough time before the deadline.",
  stalled: "Not started in over a week. Still want it?",
};

function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * Weekly planning ritual (docs/RESEARCH.md, finding 5): look back at wins,
 * decide on loose ends, empty the inbox, and check next week's plan.
 * Four short steps so it takes a few minutes, not an hour.
 */
export function Review({ onDone }: { onDone: () => void }) {
  const { state, dispatch, assistant, now, focusLen } = useStore();
  const [step, setStep] = useState(0);
  // Snapshot so the summary and list don't shift while the user acts on them.
  const [summary] = useState(() => weekSummary(state, now()));
  const [ends] = useState(() => looseEnds(state, now()));
  const [resolved, setResolved] = useState<Record<string, string>>({});
  const [newDeadline, setNewDeadline] = useState<Record<string, string>>({});
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [error, setError] = useState('');

  const resolve = (id: string, text: string) => setResolved((r) => ({ ...r, [id]: text }));

  const moveDeadline = (t: Task) => {
    const v = newDeadline[t.id] ?? toLocalInput(addDays(now(), 7));
    dispatch({ type: 'updateTask', task: { ...t, deadline: new Date(v).toISOString() } });
    resolve(t.id, `New deadline: ${new Date(v).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}`);
  };

  const inboxToTask = async (id: string, text: string) => {
    setBusyItem(id);
    setError('');
    try {
      const b = await assistant().breakDown({ title: text, now: now(), focusBlockMin: focusLen });
      dispatch({
        type: 'addTask',
        task: {
          id: uid('task'),
          title: text,
          category: b.category,
          energy: b.energy,
          subtasks: b.subtasks.map((s) => ({ id: uid('sub'), title: s.title, estimateMin: s.estimateMin, done: false, spentMin: 0 })),
          firstStep: b.firstStep,
          ifThen: b.ifThenOptions[0],
          createdAt: now().toISOString(),
        },
      });
      dispatch({ type: 'removeInbox', id });
    } catch (e) {
      setError(e instanceof AssistantError ? e.message : 'Something went wrong.');
    } finally {
      setBusyItem(null);
    }
  };

  const finish = () => {
    dispatch({ type: 'finishReview', at: now().toISOString() });
    onDone();
  };

  const today = startOfDay(now());
  const days = Array.from({ length: PLAN_DAYS }, (_, i) => addDays(today, i));
  const focusFor = (d: Date) =>
    (state.plan?.blocks ?? []).filter((b) => b.kind === 'focus' && sameDay(new Date(b.start), d)).reduce((a, b) => a + minutesBetween(b.start, b.end), 0);
  const maxDay = Math.max(60, ...days.map(focusFor));

  return (
    <section className="review" aria-labelledby="review-h">
      <div className="row spread">
        <h1 id="review-h">Weekly review</h1>
        <button className="link" onClick={onDone}>Close</button>
      </div>
      <ol className="stepper" aria-label="Review steps" data-tour="review-steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? 'active' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>{s}</li>
        ))}
      </ol>

      <div className="screen" key={step}>
        {step === 0 && (
          <div className="card">
            <h2>Look what you did</h2>
            <p className="big-text" data-testid="win-message">{winMessage(summary)}</p>
            <dl className="stats">
              <div><dt>Steps done</dt><dd>{summary.stepsDone.length}</dd></div>
              <div><dt>Focus time</dt><dd>{fmtDuration(summary.focusMin)}</dd></div>
              <div><dt>Estimate error</dt><dd>{summary.avgErrorPct === null ? '–' : `${summary.avgErrorPct > 0 ? '+' : ''}${summary.avgErrorPct}%`}</dd></div>
            </dl>
            {summary.stepsDone.length > 0 && (
              <ul className="wins">
                {summary.stepsDone.slice(0, 8).map((s, i) => <li key={i}>✓ {s.step} <span className="muted small">({s.task})</span></li>)}
                {summary.stepsDone.length > 8 && <li className="muted small">…and {summary.stepsDone.length - 8} more</li>}
              </ul>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="card">
            <h2>Loose ends</h2>
            {ends.length === 0 ? (
              <p>Nothing to decide. Everything open has time in the plan.</p>
            ) : (
              <>
                <p className="muted">Decide once, then stop carrying it around. Dropping a task is a fine decision.</p>
                <ul className="tasks">
                  {ends.map(({ task: t, reason }) => (
                    <li key={t.id} className="loose" data-testid="loose-end">
                      <strong>{t.title}</strong>
                      <p className="muted small">{REASON_TEXT[reason]}</p>
                      {resolved[t.id] ? (
                        <p className="encourage" role="status">{resolved[t.id]}</p>
                      ) : (
                        <div className="row">
                          {reason !== 'stalled' && (
                            <>
                              <input type="datetime-local" aria-label={`New deadline for ${t.title}`} value={newDeadline[t.id] ?? toLocalInput(addDays(now(), 7))} onChange={(e) => setNewDeadline((x) => ({ ...x, [t.id]: e.target.value }))} />
                              <button onClick={() => moveDeadline(t)}>Move deadline</button>
                            </>
                          )}
                          <button onClick={() => resolve(t.id, 'Kept as is.')}>Keep</button>
                          <button className="danger" onClick={() => { dispatch({ type: 'deleteTask', id: t.id }); resolve(t.id, 'Dropped. One less thing.'); }}>Drop it</button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="card">
            <h2>Empty the inbox</h2>
            {state.inbox.length === 0 ? (
              <p>Inbox is empty. Nice.</p>
            ) : (
              <>
                <p className="muted">Each one becomes a task (the assistant splits it into steps) or gets let go.</p>
                <ul className="list">
                  {state.inbox.map((i) => (
                    <li key={i.id}>
                      <span>{i.text}</span>
                      <span className="row">
                        <button className="primary" disabled={busyItem !== null} onClick={() => inboxToTask(i.id, i.text)}>{busyItem === i.id ? 'Adding…' : 'Add as task'}</button>
                        <button onClick={() => dispatch({ type: 'removeInbox', id: i.id })}>Let it go</button>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {error && <p className="error" role="alert">{error}</p>}
          </div>
        )}

        {step === 3 && (
          <>
            <div className="card">
              <h2>Your next 7 days</h2>
              <div className="bars" role="img" aria-label="Planned focus per day">
                {days.map((d) => {
                  const m = focusFor(d);
                  return (
                    <div key={d.toISOString()} className="bar-col">
                      <span className="bar-val small">{m ? fmtDuration(m) : ''}</span>
                      <span className="bar" style={{ height: `${(m / maxDay) * 100}%` }} />
                      <span className="small muted">{d.toLocaleDateString([], { weekday: 'short' })}</span>
                    </div>
                  );
                })}
              </div>
              {state.plan && state.plan.unscheduled.length > 0 && <p className="muted small">{state.plan.unscheduled.length} step(s) still don't fit. Check the Week tab.</p>}
            </div>
            <FeedbackBox title="Anything to change?" />
          </>
        )}
      </div>

      <div className="row spread">
        <button onClick={() => setStep((s) => s - 1)} disabled={step === 0}>Back</button>
        {step < STEPS.length - 1 ? (
          <button className="primary" onClick={() => setStep((s) => s + 1)}>Next</button>
        ) : (
          <button className="primary big" onClick={finish}>Start the week</button>
        )}
      </div>
    </section>
  );
}
