import { allCategoryFactors, backtest, backtestSeries, observationsFromTasks, signedErrorPct } from '../lib/estimation';
import { addDays, fmtDuration, sameDay, startOfDay } from '../lib/time';
import { CATEGORIES } from '../lib/types';
import { useStore } from '../store';

export function Insights() {
  const { state, now, focusLen } = useStore();
  const obs = observationsFromTasks(state.tasks);
  const factors = allCategoryFactors(obs);
  const bt = backtest(obs);
  const series = backtestSeries(obs, 5);
  const today = startOfDay(now());
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const perDay = days.map((d) => state.sessions.filter((s) => sameDay(new Date(s.start), d)).reduce((a, s) => a + s.actualMin, 0));
  const maxDay = Math.max(60, ...perDay);
  const recent = [...obs].reverse().slice(0, 8);

  return (
    <section aria-labelledby="ins-h">
      <h1 id="ins-h">Insights</h1>
      <p className="muted">Momentum compares how long you guessed with how long steps really took, and plans future work with what it learns.</p>

      <div className="card" data-tour="focus-bars">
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

      <div className="card" data-tour="multipliers">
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
        <div className="card" data-tour="learning">
          <h2>Is the learning helping?</h2>
          <p>Average error of your raw guesses: <strong>{bt.rawMape}%</strong></p>
          <p>Average error after Momentum's correction: <strong data-testid="corrected-error">{bt.correctedMape}%</strong></p>
          <p className="muted small">Checked by replaying your last {bt.n} finished steps, each using only what was known before it.</p>
          {series.length >= 2 && <TrendChart series={series} />}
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

/** Rolling estimate error over time: your raw guesses vs. after Momentum's correction. */
function TrendChart({ series }: { series: { raw: number; corrected: number }[] }) {
  const W = 320;
  const H = 140;
  const P = { l: 34, r: 8, t: 10, b: 20 };
  const max = Math.max(20, ...series.flatMap((p) => [p.raw, p.corrected]));
  const top = Math.ceil(max / 20) * 20;
  const x = (i: number) => P.l + (i / (series.length - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - v / top) * (H - P.t - P.b);
  const path = (k: 'raw' | 'corrected') => series.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ');
  const last = series[series.length - 1];
  const ticks = [0, top / 2, top];
  return (
    <figure className="trend">
      <figcaption className="small">Error over time (rolling average of 5 steps)</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Estimate error trend. Latest: raw guesses ${last.raw}%, after correction ${last.corrected}%.`} data-testid="trend-chart">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className="grid-line" />
            <text x={P.l - 6} y={y(v) + 4} textAnchor="end" className="axis">{v}%</text>
          </g>
        ))}
        <text x={P.l} y={H - 4} className="axis">older</text>
        <text x={W - P.r} y={H - 4} textAnchor="end" className="axis">recent</text>
        <path d={path('raw')} className="line raw" />
        <path d={path('corrected')} className="line corrected" />
        <circle cx={x(series.length - 1)} cy={y(last.raw)} r={3.5} className="dot raw" />
        <circle cx={x(series.length - 1)} cy={y(last.corrected)} r={3.5} className="dot corrected" />
      </svg>
      <div className="legend small">
        <span><i className="swatch raw" /> Your raw guess</span>
        <span><i className="swatch corrected" /> With Momentum's correction</span>
      </div>
    </figure>
  );
}
