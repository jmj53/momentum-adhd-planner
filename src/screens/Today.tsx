import type { Tab } from '../App';
import { BlockRow } from '../components/BlockRow';
import { reviewDue } from '../lib/review';
import { currentAndNext } from '../lib/scheduler';
import { fmtDuration, fmtTime, minutesBetween, sameDay } from '../lib/time';
import { useStore, useTick } from '../store';
import type { FocusTarget } from './Focus';

export function Today({ onStartFocus, goTo, onReview }: { onStartFocus: (t: FocusTarget) => void; goTo: (t: Tab, opts?: { newTask?: boolean }) => void; onReview?: () => void }) {
  const { state, now } = useStore();
  useTick(30_000);
  const t = now();
  const plan = state.plan;
  const { current, next } = currentAndNext(plan, t);
  const todays = (plan?.blocks ?? []).filter((b) => b.kind !== 'break' && sameDay(new Date(b.start), t) && b.end > t.toISOString());
  const openTasks = state.tasks.filter((x) => !x.completedAt);

  const focusBlock = current?.kind === 'focus' ? current : next?.kind === 'focus' ? next : (plan?.blocks ?? []).find((b) => b.kind === 'focus' && b.start > t.toISOString());
  const focusTask = focusBlock ? state.tasks.find((x) => x.id === focusBlock.taskId) : undefined;

  const start = (minutes: number) => {
    if (!focusBlock?.taskId || !focusBlock.subtaskId) return;
    onStartFocus({ taskId: focusBlock.taskId, subtaskId: focusBlock.subtaskId, plannedMin: minutes });
  };

  const hour = t.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <section aria-labelledby="today-h">
      <h1 id="today-h">{greeting}</h1>
      <p className="muted">{t.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</p>

      {onReview && reviewDue(state, t) && (
        <div className="card review-banner" data-testid="review-banner">
          <div>
            <strong>Time for your weekly review</strong>
            <p className="muted small">About 5 minutes: see your wins, decide on loose ends, and set up next week.{state.inbox.length > 0 ? ` ${state.inbox.length} thought${state.inbox.length === 1 ? '' : 's'} waiting in your inbox.` : ''}</p>
          </div>
          <button className="primary" onClick={onReview}>Start review</button>
        </div>
      )}

      {openTasks.length === 0 && (
        <div className="card welcome">
          <h2>Let's get one thing moving</h2>
          <p>Add something you've been putting off. The assistant will break it into small steps and fit them into your week.</p>
          <div className="row">
            <button className="primary" onClick={() => goTo('tasks', { newTask: true })}>Add a task</button>
            <button onClick={() => goTo('settings')}>Set sleep and work hours</button>
          </div>
        </div>
      )}

      {current && current.kind !== 'focus' && (
        <div className={`card now kind-${current.kind}`}>
          <p className="eyebrow">Right now, until {fmtTime(current.end)}</p>
          <h2>{current.title}</h2>
          {current.kind === 'movement' && <p>A few minutes of movement before hard work helps focus. A brisk walk counts.</p>}
          {current.kind === 'break' && <p>Step away from the screen. Water, stretch, look out a window.</p>}
        </div>
      )}

      {focusBlock && focusTask && (
        <div className="card now kind-focus" data-testid="now-card" data-tour="now-card">
          <p className="eyebrow">
            {current?.id === focusBlock.id
              ? `Now, until ${fmtTime(focusBlock.end)}`
              : `Next at ${fmtTime(focusBlock.start)}${sameDay(new Date(focusBlock.start), t) ? ` (in ${fmtDuration(Math.max(0, minutesBetween(t, focusBlock.start)))})` : ` on ${new Date(focusBlock.start).toLocaleDateString([], { weekday: 'long' })}`}`}
          </p>
          <h2>{focusBlock.title}</h2>
          <div data-tour="first-step">
            <p><strong>First step:</strong> {focusTask.firstStep}</p>
            {focusTask.ifThen && <p className="ifthen">{focusTask.ifThen}</p>}
          </div>
          <div className="row" data-tour="start-buttons">
            <button className="primary big" onClick={() => start(minutesBetween(focusBlock.start, focusBlock.end))}>
              Start {fmtDuration(minutesBetween(focusBlock.start, focusBlock.end))}
            </button>
            <button className="big" onClick={() => start(5)} title="Starting is the hardest part. Commit to just five minutes.">Just 5 minutes</button>
          </div>
        </div>
      )}

      {openTasks.length > 0 && !focusBlock && (
        <div className="card">
          <p>No work blocks left in this week's plan. {plan?.unscheduled.length ? 'Some work did not fit; see the Week tab.' : 'Enjoy the free time.'}</p>
        </div>
      )}

      {todays.length > 0 && (
        <div data-tour="rest-of-today">
          <h2 className="section">Rest of today</h2>
          <ol className="timeline">
            {todays.map((b) => (
              <BlockRow key={b.id} block={b} />
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
