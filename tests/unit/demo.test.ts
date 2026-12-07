import { demoState } from '../../src/lib/demo';
import { categoryFactor, observationsFromTasks } from '../../src/lib/estimation';
import { buildPlan } from '../../src/lib/scheduler';
import { hydrate } from '../../src/lib/state';
import { MONDAY_8AM } from './fixtures';

describe('demo data', () => {
  const s = demoState(MONDAY_8AM, { apiKey: 'keep-me' });

  it('is valid app state and keeps the given settings', () => {
    expect(hydrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(s.settings.apiKey).toBe('keep-me');
  });

  it('teaches the estimator that writing runs long and reading is accurate', () => {
    const obs = observationsFromTasks(s.tasks);
    expect(categoryFactor(obs, 'writing').factor).toBeGreaterThan(1.3);
    expect(categoryFactor(obs, 'reading').factor).toBeLessThan(1.15);
  });

  it('produces a full plan with no unscheduled work', () => {
    const p = buildPlan({ now: MONDAY_8AM, days: 7, tasks: s.tasks, observations: observationsFromTasks(s.tasks), busy: s.busy, settings: s.settings });
    expect(p.unscheduled).toEqual([]);
    expect(p.blocks.filter((b) => b.kind === 'focus').length).toBeGreaterThan(10);
  });
});
