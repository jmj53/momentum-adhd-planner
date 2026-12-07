import { allCategoryFactors, backtest, observationsFromTasks, signedErrorPct } from '../lib/estimation';
import { addDays, fmtDuration, sameDay, startOfDay } from '../lib/time';
import { CATEGORIES } from '../lib/types';
import { useStore } from '../store';

export function Insights() {
  const { state, now, focusLen } = useStore();
  const obs = observationsFromTasks(state.tasks);
  const factors = allCategoryFactors(obs);
  const bt = backtest(obs);
  const today = startOfDay(now());
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const perDay = days.map((d) => state.sessions.filter((s) => sameDay(new Date(s.start), d)).reduce((a, s) => a + s.actualMin, 0));
  const maxDay = Math.max(60, ...perDay);
  const recent = [...obs].reverse().slice(0, 8);

  return (
    <section aria-labelledby="ins-h">
      <h1 id="ins-h">Insights</h1>
      <p className="muted">Momentum compares how long you guessed with how long steps really took, and plans future work with what it learns.</p>

      <div className="card">
        <h2>Focus time, last 7 days</h2>
        <div className="bars" role="img" aria-label={`Focus minutes per day: ${perDay.join(', ')}`}>
          {perDay.map((m, i) => (
            <div key={i} className="bar-col">
              <span className="bar-val small">{m ? fmtDuration(m) : ''}</span>
              <span className="bar" style={{ height: `${(m / maxDay) * 100}%` }} />
              <span className="small muted">{days[i].toLocaleDateString([], { weekday: 'narrow' })}</span>
            </div>
          ))}
        </div>
        <p className="muted small">Your focus blocks are {focusLen} minutes, based on how long you usually stay in a session.</p>
      </div>

      <div className="card">
        <h2>Your time multipliers</h2>
        {obs.length === 0 ? (
          <p className="muted">Finish a few steps with the focus timer and your multipliers will show up here.</p>
        ) : (
          <table className="factors">
            <thead><tr><th>Type</th><th>Multiplier</th><th>Based on</th></tr></thead>
            <tbody>
              {CATEGORIES.filter((c) => factors[c].n > 0).map((c) => (
                <tr key={c}>
                  <td>{c}</td>
                  <td data-testid={`factor-${c}`}>×{factors[c].factor.toFixed(2)}</td>
                  <td className="muted small">{factors[c].n} step{factors[c].n === 1 ? '' : 's'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted small">×1.5 means things of that type usually take you 50% longer than you first guess. That's very common with ADHD; the plan simply accounts for it.</p>
      </div>

      {bt.n >= 3 && (
        <div className="card">
          <h2>Is the learning helping?</h2>
          <p>Average error of your raw guesses: <strong>{bt.rawMape}%</strong></p>
          <p>Average error after Momentum's correction: <strong data-testid="corrected-error">{bt.correctedMape}%</strong></p>
          <p className="muted small">Checked by replaying your last {bt.n} finished steps, each using only what was known before it.</p>
        </div>
      )}

      {recent.length > 0 && (
        <div className="card">
          <h2>Recent steps</h2>
          <ul className="recent">
            {recent.map((o, i) => {
              const e = signedErrorPct(o.estimateMin, o.actualMin);
              return <li key={i}><span>{o.category}</span><span>guessed {fmtDuration(o.estimateMin)}, took {fmtDuration(o.actualMin)}</span><span className={e > 0 ? 'over' : 'under'}>{e > 0 ? `+${e}` : e}%</span></li>;
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
