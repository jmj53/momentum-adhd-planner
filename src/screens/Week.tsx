import { useState } from 'react';
import { BlockRow } from '../components/BlockRow';
import { applyFeedbackChanges, AssistantError } from '../lib/ai';
import { exportIcs } from '../lib/ics';
import { addDays, fmtDay, fmtDuration, fmtTime, minutesBetween, sameDay, startOfDay, uid } from '../lib/time';
import type { Plan } from '../lib/types';
import { PLAN_DAYS, useStore } from '../store';

export function planSummary(plan: Plan | null): string {
  if (!plan) return '(no plan)';
  const byDay = new Map<string, string[]>();
  for (const b of plan.blocks) {
    if (b.kind === 'break') continue;
    const k = fmtDay(b.start);
    byDay.set(k, [...(byDay.get(k) ?? []), `${fmtTime(b.start)}-${fmtTime(b.end)} ${b.kind}: ${b.title}`]);
  }
  const lines = [...byDay].map(([d, items]) => `${d}: ${items.join('; ')}`);
  if (plan.unscheduled.length) lines.push(`Did not fit: ${plan.unscheduled.map((u) => u.title).join('; ')}`);
  return lines.join('\n');
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Week() {
  const { state, dispatch, assistant, now, replan } = useStore();
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const plan = state.plan;
  const today = startOfDay(now());
  const days = Array.from({ length: PLAN_DAYS }, (_, i) => addDays(today, i));

  const send = async () => {
    const text = feedback.trim();
    if (!text) return;
    setLoading(true);
    setError('');
    try {
      const res = await assistant().interpretFeedback({ feedback: text, settings: state.settings, planSummary: planSummary(plan), now: now() });
      const at = now().toISOString();
      dispatch({ type: 'addFeedback', from: 'user', text, at });
      dispatch({ type: 'updateSettings', patch: applyFeedbackChanges(state.settings, res.changes, () => uid('win')) });
      dispatch({ type: 'addFeedback', from: 'assistant', text: res.reply, at });
      setFeedback('');
    } catch (e) {
      setError(e instanceof AssistantError ? e.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const focusTotal = (d: Date) =>
    (plan?.blocks ?? []).filter((b) => b.kind === 'focus' && sameDay(new Date(b.start), d)).reduce((a, b) => a + minutesBetween(b.start, b.end), 0);

  return (
    <section aria-labelledby="week-h">
      <div className="row spread">
        <h1 id="week-h">This week</h1>
        <div className="row">
          <button onClick={replan} title="Rebuild the plan from right now">Replan from now</button>
          <button onClick={() => plan && download('momentum-plan.ics', exportIcs(plan.blocks), 'text/calendar')} disabled={!plan}>Export to calendar</button>
        </div>
      </div>

      {plan && plan.unscheduled.length > 0 && (
        <div className="card notice" role="status">
          <h2>Some work didn't fit</h2>
          <ul>
            {plan.unscheduled.map((u, i) => (
              <li key={i}>{u.title} ({fmtDuration(u.minutes)}){u.reason === 'no-time-before-deadline' ? ', before its deadline' : ', this week'}</li>
            ))}
          </ul>
          <p className="muted">That's a planning problem, not a you problem. Options: trim or merge steps, move the deadline, or raise your daily focus limit below.</p>
        </div>
      )}

      <div className="week">
        {days.map((d) => {
          const blocks = (plan?.blocks ?? []).filter((b) => sameDay(new Date(b.start), d) && b.kind !== 'break');
          const busy = state.busy.filter((b) => sameDay(new Date(b.start), d));
          return (
            <div key={d.toISOString()} className="day card" data-testid="day">
              <h3>{sameDay(d, now()) ? 'Today' : fmtDay(d)} <span className="muted small">{fmtDuration(focusTotal(d))} focus</span></h3>
              <ol className="timeline">
                {[...blocks.map((b) => ({ k: b.start, el: <BlockRow key={b.id} block={b} /> })),
                  ...busy.map((b) => ({ k: b.start, el: <li key={b.id} className="block kind-busy"><span className="time">{fmtTime(b.start)}–{fmtTime(b.end)}</span><span className="tag">Busy</span><span className="title">{b.title}</span></li> }))]
                  .sort((a, b) => a.k.localeCompare(b.k))
                  .map((x) => x.el)}
              </ol>
              {blocks.length === 0 && busy.length === 0 && <p className="muted small">Free</p>}
            </div>
          );
        })}
      </div>

      <div className="card">
        <h2>How does this week look?</h2>
        <p className="muted">Tell the assistant what to change, in your own words. For example: "No work Friday after 5", "Days feel too packed", or "I focus better in 40-minute blocks".</p>
        <ul className="chat" aria-live="polite">
          {state.feedbackLog.slice(-6).map((m, i) => <li key={i} className={m.from}>{m.text}</li>)}
        </ul>
        <textarea aria-label="Schedule feedback" rows={2} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
        <button className="primary" onClick={send} disabled={loading || !feedback.trim()}>{loading ? 'Updating…' : 'Update my plan'}</button>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </section>
  );
}
