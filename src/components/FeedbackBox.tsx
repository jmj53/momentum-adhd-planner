import { useState } from 'react';
import { applyFeedbackChanges, AssistantError } from '../lib/ai';
import { fmtDay, fmtTime, uid } from '../lib/time';
import type { Plan } from '../lib/types';
import { useStore } from '../store';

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

/** Plain-language schedule feedback, handled by Claude or the built-in assistant. */
export function FeedbackBox({ title = 'How does this week look?' }: { title?: string }) {
  const { state, dispatch, assistant, now } = useStore();
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const send = async () => {
    const text = feedback.trim();
    if (!text) return;
    setLoading(true);
    setError('');
    try {
      const res = await assistant().interpretFeedback({ feedback: text, settings: state.settings, planSummary: planSummary(state.plan), now: now() });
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

  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="muted">Tell the assistant what to change, in your own words. For example: "No work Friday after 5", "Days feel too packed", or "I focus better in 40-minute blocks".</p>
      <ul className="chat" aria-live="polite">
        {state.feedbackLog.slice(-6).map((m, i) => <li key={i} className={m.from}>{m.text}</li>)}
      </ul>
      <textarea aria-label="Schedule feedback" rows={2} value={feedback} onChange={(e) => setFeedback(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} />
      <button className="primary" onClick={send} disabled={loading || !feedback.trim()}>{loading ? 'Updating…' : 'Update my plan'}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
