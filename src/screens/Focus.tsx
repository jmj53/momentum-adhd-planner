import { useEffect, useRef, useState } from 'react';
import { AssistantError, type Unstuck } from '../lib/ai';
import { adjustEstimate, categoryFactor, observationsFromTasks, signedErrorPct } from '../lib/estimation';
import { extend, fmtClock, pause, resume, sessionMinutes, startTimer, view, type TimerState } from '../lib/timer';
import { fmtDuration, uid } from '../lib/time';
import { CaptureForm } from '../components/Capture';
import { useStore, useTick } from '../store';

export interface FocusTarget {
  taskId: string;
  subtaskId: string;
  plannedMin: number;
}

interface Summary {
  estimateMin: number;
  plannedMin: number;
  actualMin: number;
  errorPct: number;
  factorBefore: number;
  factorAfter: number;
  category: string;
}

function chime() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 660;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 1.2);
  } catch {
    // Audio not available (tests, some browsers): silent is fine.
  }
}

export function Focus({ target, onExit }: { target: FocusTarget; onExit: () => void }) {
  const { state, dispatch, now, assistant } = useStore();
  useTick(1000);
  const task = state.tasks.find((t) => t.id === target.taskId);
  const subtask = task?.subtasks.find((s) => s.id === target.subtaskId);
  const [timer, setTimer] = useState<TimerState>(() => startTimer(now().getTime(), target.plannedMin));
  const [summary, setSummary] = useState<Summary | null>(null);
  /** Session waiting for a focus rating after 'Stop for now'. */
  const [rateOnly, setRateOnly] = useState<string | null>(null);
  const [lastSessionId, setLastSessionId] = useState<string | null>(null);
  const [rated, setRated] = useState(false);
  const [stuckOpen, setStuckOpen] = useState(false);
  const [feeling, setFeeling] = useState('');
  const [unstuck, setUnstuck] = useState<Unstuck | null>(null);
  const [aiError, setAiError] = useState('');
  const [loading, setLoading] = useState(false);
  const chimed = useRef(false);

  const v = view(timer, now().getTime());
  useEffect(() => {
    if (v.isUp && !chimed.current) {
      chimed.current = true;
      chime();
    }
  }, [v.isUp]);

  if (!task || !subtask) {
    return (
      <div className="focus">
        <p>This task no longer exists.</p>
        <button onClick={onExit}>Back</button>
      </div>
    );
  }

  const log = () => {
    const minutes = sessionMinutes(timer, now().getTime());
    const id = uid('ses');
    setLastSessionId(id);
    dispatch({
      type: 'logSession',
      session: { id, taskId: task.id, subtaskId: subtask.id, plannedMin: timer.plannedMin, actualMin: minutes, start: new Date(timer.startedAt).toISOString(), end: now().toISOString() },
    });
    return { id, minutes };
  };

  const finishStep = () => {
    const { minutes } = log();
    const at = now().toISOString();
    const before = categoryFactor(observationsFromTasks(state.tasks), task.category).factor;
    const actualTotal = subtask.spentMin + minutes;
    const afterTasks = state.tasks.map((t) =>
      t.id !== task.id ? t : { ...t, subtasks: t.subtasks.map((s) => (s.id === subtask.id ? { ...s, done: true, spentMin: actualTotal, completedAt: at } : s)) },
    );
    const after = categoryFactor(observationsFromTasks(afterTasks), task.category).factor;
    dispatch({ type: 'setSubtaskDone', taskId: task.id, subtaskId: subtask.id, done: true, at });
    setSummary({
      estimateMin: subtask.estimateMin,
      plannedMin: adjustEstimate(subtask.estimateMin, before),
      actualMin: actualTotal,
      errorPct: signedErrorPct(subtask.estimateMin, actualTotal),
      factorBefore: before,
      factorAfter: after,
      category: task.category,
    });
  };

  const stopForNow = () => {
    if (v.elapsedMs >= 60_000) setRateOnly(log().id);
    else onExit();
  };

  const rate = (id: string | null, focus: 1 | 2 | 3) => {
    if (id) dispatch({ type: 'rateSession', id, focus });
    setRated(true);
  };

  const askUnstuck = async () => {
    setLoading(true);
    setAiError('');
    try {
      const u = await assistant().getUnstuck({ taskTitle: task.title, subtaskTitle: subtask.title, firstStep: task.firstStep, feeling });
      setUnstuck(u);
    } catch (e) {
      setAiError(e instanceof AssistantError ? e.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const ratingRow = (id: string | null) => (
    <div className="rating" role="group" aria-label="How was your focus?">
      <p>How was your focus?</p>
      {rated ? (
        <p className="muted small">Thanks. Momentum learns which hours work best for you.</p>
      ) : (
        <div className="row center">
          <button onClick={() => rate(id, 1)}>Scattered</button>
          <button onClick={() => rate(id, 2)}>Okay</button>
          <button onClick={() => rate(id, 3)}>Locked in</button>
        </div>
      )}
    </div>
  );

  if (rateOnly) {
    return (
      <div className="focus">
        <div className="card summary" role="status">
          <h1>Progress saved.</h1>
          <p>The rest of this step moves to a later block automatically.</p>
          {ratingRow(rateOnly)}
          <button className="primary big" onClick={onExit}>Back to today</button>
        </div>
      </div>
    );
  }

  if (summary) {
    const err = summary.errorPct;
    return (
      <div className="focus">
        <div className="card summary" role="status">
          <h1>Step done.</h1>
          <p className="big-text">{subtask.title}</p>
          <dl className="stats">
            <div><dt>Your estimate</dt><dd>{fmtDuration(summary.estimateMin)}</dd></div>
            <div><dt>Actual</dt><dd>{fmtDuration(summary.actualMin)}</dd></div>
            <div><dt>Difference</dt><dd data-testid="error-pct">{err > 0 ? `+${err}%` : `${err}%`}</dd></div>
          </dl>
          <p>
            {Math.abs(err) <= 15
              ? 'Your estimate was close. Nice calibration.'
              : err > 0
                ? `It took longer than you guessed. That's normal, and it's useful data.`
                : 'You were faster than you expected.'}
          </p>
          <p className="muted">
            Your {summary.category} time multiplier went from ×{summary.factorBefore.toFixed(2)} to ×{summary.factorAfter.toFixed(2)}. Future {summary.category} steps will be planned with it.
          </p>
          {ratingRow(lastSessionId)}
          <button className="primary big" onClick={onExit}>Back to today</button>
        </div>
      </div>
    );
  }

  const R = 120;
  const C = 2 * Math.PI * R;
  return (
    <div className="focus">
      <p className="eyebrow">{task.title}</p>
      <h1 className="focus-title">{subtask.title}</h1>

      <div className="ring-wrap" data-tour="timer" role="timer" aria-live="off" aria-label={v.isUp ? `Over by ${fmtClock(v.overtimeMs)}` : `${fmtClock(v.remainingMs)} left`}>
        <svg viewBox="0 0 280 280" className="ring" aria-hidden="true">
          <circle cx="140" cy="140" r={R} className="ring-bg" />
          <circle cx="140" cy="140" r={R} className={`ring-fg ${v.isUp ? 'up' : ''}`} strokeDasharray={C} strokeDashoffset={C * (1 - v.ringFraction)} transform="rotate(-90 140 140)" />
        </svg>
        <div className="ring-text">
          <span className="clock" data-testid="clock">{v.isUp ? `+${fmtClock(v.overtimeMs)}` : fmtClock(v.remainingMs)}</span>
          <span className="muted">{v.paused ? 'paused' : v.isUp ? 'over planned time' : 'left'}</span>
        </div>
      </div>
      {v.endingSoon && !v.paused && <p className="muted" data-testid="ending-soon">About 5 minutes left. A good moment to find a stopping point.</p>}

      {v.isUp && (
        <div className="card notice" role="alert">
          <p>Time's up. In the zone? Keep going. Otherwise take a short break.</p>
          <div className="row">
            <button onClick={() => setTimer((t) => extend(t, 10))}>Keep going (+10 min)</button>
            <button onClick={stopForNow}>Take a break</button>
          </div>
        </div>
      )}

      <div className="card">
        <p><strong>First step:</strong> {unstuck?.tinyStep ?? task.firstStep}</p>
        {task.ifThen && <p className="ifthen">{task.ifThen}</p>}
        {unstuck && <p className="muted">{unstuck.reframe}</p>}
      </div>

      <div className="row center" data-tour="focus-controls">
        {v.paused ? (
          <button onClick={() => setTimer((t) => resume(t, now().getTime()))}>Resume</button>
        ) : (
          <button onClick={() => setTimer((t) => pause(t, now().getTime()))}>Pause</button>
        )}
        <button onClick={() => setTimer((t) => extend(t, 5))}>+5 min</button>
        <button onClick={() => setStuckOpen((x) => !x)}>I'm stuck</button>
      </div>

      {stuckOpen && (
        <div className="card">
          <label>
            What's in the way? (optional)
            <input value={feeling} onChange={(e) => setFeeling(e.target.value)} placeholder="e.g. I don't know where to begin" />
          </label>
          <button className="primary" onClick={askUnstuck} disabled={loading}>{loading ? 'Thinking…' : 'Help me start'}</button>
          {aiError && <p className="error" role="alert">{aiError}</p>}
          {unstuck && (
            <div className="row">
              <button onClick={() => { setTimer(startTimer(now().getTime(), unstuck.suggestedMinutes)); chimed.current = false; setStuckOpen(false); }}>
                Restart with {unstuck.suggestedMinutes} min
              </button>
            </div>
          )}
        </div>
      )}

      <details className="card park" data-tour="park">
        <summary>Distracting thought? Park it</summary>
        <p className="muted small">Write it down and get back to work. It waits in your inbox.</p>
        <CaptureForm label="Park a thought" placeholder="e.g. Email the TA about the extension" />
      </details>

      <div className="row center bottom-actions" data-tour="finish">
        <button className="primary big" onClick={finishStep}>Finished this step</button>
        <button className="big" onClick={stopForNow}>Stop for now</button>
      </div>
      <p className="muted small center">Progress is saved either way. Unfinished work is moved to a later block automatically.</p>
    </div>
  );
}
