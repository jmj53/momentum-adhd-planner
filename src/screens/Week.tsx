import { useState } from 'react';
import { BlockRow } from '../components/BlockRow';
import { FeedbackBox } from '../components/FeedbackBox';
import { Icon } from '../components/Icon';
import { place, visibleRange, type GridItem } from '../lib/grid';
import { exportIcs } from '../lib/ics';
import { addDays, atMinutes, fmtDay, fmtDuration, fmtTime, minutesBetween, sameDay, startOfDay } from '../lib/time';
import type { BusyEvent, PlanBlock } from '../lib/types';
import { PLAN_DAYS, useStore, useTick } from '../store';

export { planSummary } from '../components/FeedbackBox';

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type View = 'grid' | 'list';
const VIEW_KEY = 'momentum.weekView';
const HOUR_PX = 64;
const LABEL: Record<PlanBlock['kind'] | 'busy', string> = { focus: 'Focus', break: 'Break', movement: 'Move', winddown: 'Wind down', busy: 'Busy' };

function overlaps(item: GridItem, day: Date): boolean {
  const s = day.getTime();
  const e = addDays(day, 1).getTime();
  return new Date(item.start).getTime() < e && new Date(item.end).getTime() > s;
}

function loadView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

export function Week({ onReview }: { onReview?: () => void }) {
  const { state, now, replan } = useStore();
  useTick(60_000);
  const [view, setViewState] = useState<View>(loadView);
  const setView = (v: View) => {
    setViewState(v);
    try { localStorage.setItem(VIEW_KEY, v); } catch { /* private mode */ }
  };
  const plan = state.plan;
  const t = now();
  const today = startOfDay(t);
  const days = Array.from({ length: PLAN_DAYS }, (_, i) => addDays(today, i));
  const blocks = (plan?.blocks ?? []).filter((b) => b.kind !== 'break');

  const focusTotal = (d: Date) =>
    blocks.filter((b) => b.kind === 'focus' && sameDay(new Date(b.start), d)).reduce((a, b) => a + minutesBetween(b.start, b.end), 0);

  const dayItems = (d: Date) => ({
    blocks: blocks.filter((b) => overlaps(b, d)),
    busy: state.busy.filter((b) => overlaps(b, d)),
  });

  const range = visibleRange(
    state.settings.wakeTime,
    state.settings.bedTime,
    days.flatMap((d) => { const x = dayItems(d); return [...x.blocks, ...x.busy].map((item) => ({ day: d, item })); }),
  );
  const hours = Array.from({ length: (range.endMin - range.startMin) / 60 }, (_, i) => range.startMin + i * 60);
  const heightPx = hours.length * HOUR_PX;

  const gridItem = (item: PlanBlock | BusyEvent, kind: PlanBlock['kind'] | 'busy', d: Date) => {
    const pos = place(item, d, range);
    if (!pos) return null;
    const time = `${fmtTime(item.start)}–${fmtTime(item.end)}`;
    return (
      <div key={item.id} className={`gblock block kind-${kind}${minutesBetween(item.start, item.end) < 40 ? ' short' : ''}`} style={{ top: `${pos.top}%`, height: `${pos.height}%` }} title={`${time} ${LABEL[kind]}: ${item.title}`}>
        <span className="time">{time}</span>
        <span className="title">{item.title}</span>
      </div>
    );
  };

  return (
    <section aria-labelledby="week-h">
      <div className="row spread">
        <h1 id="week-h">This week</h1>
        <div className="row">
          <div className="seg" role="group" aria-label="Week view">
            <button aria-pressed={view === 'grid'} onClick={() => setView('grid')}><Icon name="grid" size={18} /> Grid</button>
            <button aria-pressed={view === 'list'} onClick={() => setView('list')}><Icon name="list" size={18} /> List</button>
          </div>
        </div>
      </div>
      <div className="row" data-tour="week-actions">
        <button onClick={replan} title="Rebuild the plan from right now">Replan from now</button>
        <button onClick={() => plan && download('momentum-plan.ics', exportIcs(plan.blocks), 'text/calendar')} disabled={!plan}>Export to calendar</button>
        {onReview && <button onClick={onReview}><Icon name="review" size={18} /> Weekly review</button>}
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

      {view === 'grid' ? (
        <div className="card wgrid-wrap" data-tour="week-view">
          <div className="wgrid" style={{ ['--cols' as string]: PLAN_DAYS }}>
            <div className="wgrid-corner" />
            {days.map((d) => (
              <div key={d.toISOString()} className={`wgrid-head ${sameDay(d, t) ? 'today' : ''}`}>
                <strong>{sameDay(d, t) ? 'Today' : d.toLocaleDateString([], { weekday: 'short' })}</strong>
                <span className="muted small">{d.toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                <span className="muted small">{focusTotal(d) ? `${fmtDuration(focusTotal(d))} focus` : 'Free'}</span>
              </div>
            ))}
            <div className="wgrid-hours" style={{ height: heightPx }} aria-hidden="true">
              {hours.map((h) => <span key={h} style={{ height: HOUR_PX }}>{fmtTime(atMinutes(today, h))}</span>)}
            </div>
            {days.map((d) => {
              const x = dayItems(d);
              const nowPos = sameDay(d, t) ? place({ id: 'now', start: t.toISOString(), end: new Date(t.getTime() + 1).toISOString() }, d, range) : null;
              return (
                <div key={d.toISOString()} className="wgrid-col" data-testid="day" aria-label={fmtDay(d)} style={{ height: heightPx, backgroundSize: `100% ${HOUR_PX}px` }}>
                  {x.busy.map((b) => gridItem(b, 'busy', d))}
                  {x.blocks.map((b) => gridItem(b, b.kind, d))}
                  {nowPos && <div className="now-line" style={{ top: `${nowPos.top}%` }} aria-label={`Now, ${fmtTime(t)}`} />}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="week" data-tour="week-view">
          {days.map((d) => {
            const x = dayItems(d);
            const items = [
              ...x.blocks.filter((b) => sameDay(new Date(b.start), d)).map((b) => ({ k: b.start, el: <BlockRow key={b.id} block={b} /> })),
              ...x.busy.map((b) => ({ k: b.start, el: <li key={b.id} className="block kind-busy"><span className="time">{fmtTime(b.start)}–{fmtTime(b.end)}</span><span className="tag">Busy</span><span className="title">{b.title}</span></li> })),
            ].sort((a, b) => a.k.localeCompare(b.k));
            return (
              <div key={d.toISOString()} className="day card" data-testid="day">
                <h3>{sameDay(d, t) ? 'Today' : fmtDay(d)} <span className="muted small">{fmtDuration(focusTotal(d))} focus</span></h3>
                <ol className="timeline">{items.map((i) => i.el)}</ol>
                {items.length === 0 && <p className="muted small">Free</p>}
              </div>
            );
          })}
        </div>
      )}

      <div data-tour="feedback"><FeedbackBox /></div>
    </section>
  );
}
