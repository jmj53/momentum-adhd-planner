import fc, { type Arbitrary } from 'fast-check';
type Arb<A> = A extends Arbitrary<infer T> ? T : never;
import { buildPlan, chunkTasks, currentAndNext, subtract, type PlanInput } from '../../src/lib/scheduler';
import { MIN, parseHHMM } from '../../src/lib/time';
import type { BusyEvent, Plan, Task } from '../../src/lib/types';
import { MONDAY_8AM, settings, sub, task } from './fixtures';

const at = (day: number, hh: number, mm = 0) => new Date(2026, 11, 7 + day, hh, mm);
const iso = (day: number, hh: number, mm = 0) => at(day, hh, mm).toISOString();
const focus = (p: Plan) => p.blocks.filter((b) => b.kind === 'focus');
const mins = (b: { start: string; end: string }) => (Date.parse(b.end) - Date.parse(b.start)) / MIN;

function plan(over: Partial<PlanInput>): Plan {
  return buildPlan({ now: MONDAY_8AM, days: 7, tasks: [], observations: [], busy: [], settings: settings(), ...over });
}

describe('subtract', () => {
  it('splits, trims, and removes intervals', () => {
    expect(subtract([[0, 10]], 3, 5)).toEqual([[0, 3], [5, 10]]);
    expect(subtract([[0, 10]], -5, 5)).toEqual([[5, 10]]);
    expect(subtract([[0, 10]], 0, 10)).toEqual([]);
    expect(subtract([[0, 10], [20, 30]], 8, 22)).toEqual([[0, 8], [22, 30]]);
  });
});

describe('chunkTasks', () => {
  it('splits a long subtask into focus-sized chunks in order', () => {
    const t = task('Essay', [sub('Draft', 90)]);
    const c = chunkTasks([t], [], 30);
    expect(c.map((x) => x.minutes)).toEqual([30, 30, 30]);
    expect(c[0].title).toContain('(1/3)');
  });

  it('applies the learned correction factor', () => {
    const t = task('Essay', [sub('Draft', 60)], { category: 'writing' });
    const history = Array.from({ length: 30 }, (_, i) => ({
      category: 'writing' as const, estimateMin: 30, actualMin: 60, completedAt: `2026-11-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
    }));
    const total = chunkTasks([t], history, 30).reduce((a, c) => a + c.minutes, 0);
    expect(total).toBeGreaterThanOrEqual(100); // ~2x of 60, shrunk slightly toward 1
  });

  it('subtracts time already spent, keeping a short wrap-up minimum', () => {
    const t = task('Read', [sub('Ch 1', 60, { spentMin: 45 }), sub('Ch 2', 30, { spentMin: 50 })]);
    const c = chunkTasks([t], [], 25);
    expect(c.map((x) => x.minutes)).toEqual([15, 10]);
  });

  it('skips done subtasks and completed tasks', () => {
    const a = task('A', [sub('x', 30, { done: true })]);
    const b = task('B', [sub('y', 30)], { completedAt: '2026-12-01T00:00:00Z' });
    expect(chunkTasks([a, b], [], 25)).toEqual([]);
  });
});

describe('buildPlan examples', () => {
  it('spreads a big assignment over several days instead of one marathon', () => {
    const t = task('Project', [sub('Build', 300)], { deadline: iso(6, 23) });
    const p = plan({ tasks: [t] });
    const days = new Set(focus(p).map((b) => new Date(b.start).getDate()));
    expect(days.size).toBeGreaterThanOrEqual(3);
    expect(p.unscheduled).toEqual([]);
  });

  it('puts earlier deadlines first', () => {
    const later = task('Later', [sub('x', 25)], { deadline: iso(5, 12) });
    const sooner = task('Sooner', [sub('y', 25)], { deadline: iso(1, 12) });
    const p = plan({ tasks: [later, sooner] });
    expect(focus(p)[0].taskId).toBe(sooner.id);
  });

  it('works around calendar events with a transition buffer', () => {
    const busy: BusyEvent[] = [{ id: 'c', title: 'Class', start: iso(0, 9), end: iso(0, 12), source: 'ics' }];
    const t = task('Hw', [sub('x', 25)]);
    const p = plan({ tasks: [t], busy });
    expect(focus(p)[0].start).toBe(iso(0, 12, 10));
  });

  it('never schedules work in the wind-down window and adds a wind-down block', () => {
    const p = plan({ tasks: [task('Big', [sub('x', 2000)])] });
    const s = settings();
    const windDownStart = parseHHMM(s.bedTime) - s.windDownMin;
    for (const b of focus(p)) {
      const d = new Date(b.end);
      expect(d.getHours() * 60 + d.getMinutes()).toBeLessThanOrEqual(windDownStart);
    }
    expect(p.blocks.filter((b) => b.kind === 'winddown')).toHaveLength(7);
  });

  it('puts a movement block right before the hardest block of the day', () => {
    const easy = task('Easy', [sub('x', 25)], { energy: 'low' });
    const hard = task('Hard', [sub('y', 25)], { energy: 'high', deadline: iso(3, 12) });
    const p = plan({ tasks: [easy, hard], days: 1 });
    const hardBlock = focus(p).find((b) => b.taskId === hard.id)!;
    const move = p.blocks.find((b) => b.kind === 'movement')!;
    expect(move.end).toBe(hardBlock.start);
  });

  it('respects blocked windows from feedback', () => {
    const s = settings({ blockedWindows: [{ id: 'w', day: 1, start: '00:00', end: '23:59', label: 'Mondays off' }] });
    const p = plan({ tasks: [task('A', [sub('x', 25)])], settings: s });
    expect(new Date(focus(p)[0].start).getDay()).not.toBe(1);
  });

  it('reports work that cannot fit before its deadline', () => {
    const t = task('Cram', [sub('x', 600)], { deadline: iso(0, 14) });
    const p = plan({ tasks: [t] });
    expect(p.unscheduled.length).toBeGreaterThan(0);
    expect(p.unscheduled[0].reason).toBe('no-time-before-deadline');
  });

  it('does not schedule anything in the past', () => {
    const p = plan({ now: at(0, 15, 7), tasks: [task('A', [sub('x', 25)])] });
    expect(Date.parse(focus(p)[0].start)).toBeGreaterThanOrEqual(at(0, 15, 10).getTime());
  });

  it('handles a bedtime after midnight', () => {
    const s = settings({ bedTime: '00:30', workEnd: '23:59' });
    const p = plan({ settings: s, days: 1 });
    const wd = p.blocks.find((b) => b.kind === 'winddown')!;
    expect(wd.start).toBe(iso(0, 23, 30));
    expect(wd.end).toBe(iso(1, 0, 30));
  });

  it('is deterministic', () => {
    const tasks = [task('A', [sub('x', 100)], { deadline: iso(3, 9) }), task('B', [sub('y', 70)])];
    expect(plan({ tasks })).toEqual(plan({ tasks }));
  });
});

describe('currentAndNext', () => {
  it('finds the current block and the next focus block', () => {
    const p = plan({ tasks: [task('A', [sub('x', 50)])], settings: settings({ includeMovement: false }) });
    const f = focus(p);
    const r = currentAndNext(p, new Date(Date.parse(f[0].start) + MIN));
    expect(r.current?.id).toBe(f[0].id);
    expect(r.next?.id).toBe(f[1].id);
    expect(currentAndNext(null, MONDAY_8AM)).toEqual({});
  });
});

// ---------- Property-based invariants ----------

const arbTask = fc.record({
  subs: fc.array(fc.integer({ min: 5, max: 240 }), { minLength: 1, maxLength: 5 }),
  deadlineDay: fc.option(fc.integer({ min: 0, max: 9 }), { nil: undefined }),
  deadlineHour: fc.integer({ min: 8, max: 23 }),
  energy: fc.constantFrom('low', 'medium', 'high' as const),
  spent: fc.integer({ min: 0, max: 60 }),
});
const arbBusy = fc.record({ day: fc.integer({ min: 0, max: 6 }), hour: fc.integer({ min: 6, max: 22 }), len: fc.integer({ min: 15, max: 240 }) });
const arbSettings = fc.record({
  focusBlockMin: fc.integer({ min: 10, max: 60 }),
  maxFocusMinPerDay: fc.integer({ min: 60, max: 480 }),
  maxPerTaskPerDay: fc.integer({ min: 30, max: 300 }),
  includeMovement: fc.boolean(),
  wake: fc.integer({ min: 5 * 60, max: 10 * 60 }),
  bed: fc.integer({ min: 21 * 60, max: 23 * 60 + 59 }),
  nowMin: fc.integer({ min: 0, max: 23 * 60 }),
});

function build(tasksA: Arb<typeof arbTask>[], busyA: Arb<typeof arbBusy>[], sA: Arb<typeof arbSettings>) {
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const s = settings({
    focusBlockMin: sA.focusBlockMin,
    maxFocusMinPerDay: sA.maxFocusMinPerDay,
    maxPerTaskPerDay: sA.maxPerTaskPerDay,
    includeMovement: sA.includeMovement,
    wakeTime: hhmm(sA.wake),
    bedTime: hhmm(sA.bed),
    workStart: hhmm(sA.wake),
    workEnd: '23:59',
  });
  const tasks: Task[] = tasksA.map((t, i) =>
    task(`T${i}`, t.subs.map((m, j) => sub(`s${j}`, m, j === 0 ? { spentMin: t.spent } : {})), {
      energy: t.energy,
      deadline: t.deadlineDay === undefined ? undefined : iso(t.deadlineDay, t.deadlineHour),
    }),
  );
  const busy: BusyEvent[] = busyA.map((b, i) => ({ id: `b${i}`, title: 'busy', start: iso(b.day, b.hour), end: new Date(at(b.day, b.hour).getTime() + b.len * MIN).toISOString(), source: 'ics' }));
  const now = at(0, 0, sA.nowMin);
  const input: PlanInput = { now, days: 7, tasks, observations: [], busy, settings: s };
  return { input, p: buildPlan(input) };
}

describe('buildPlan invariants (property-based)', () => {
  const run = (check: (r: ReturnType<typeof build>) => void) =>
    fc.assert(
      fc.property(fc.array(arbTask, { maxLength: 6 }), fc.array(arbBusy, { maxLength: 10 }), arbSettings, (t, b, s) => {
        check(build(t, b, s));
      }),
      { numRuns: 150 },
    );

  it('scheduled blocks never overlap each other', () => {
    run(({ p }) => {
      const bs = p.blocks.filter((b) => b.kind !== 'winddown').sort((a, b) => a.start.localeCompare(b.start));
      for (let i = 1; i < bs.length; i++) expect(bs[i].start >= bs[i - 1].end).toBe(true);
    });
  });

  it('focus and break blocks never overlap calendar events', () => {
    run(({ p, input }) => {
      for (const b of p.blocks.filter((x) => x.kind === 'focus' || x.kind === 'break')) {
        for (const e of input.busy) expect(b.end <= e.start || b.start >= e.end).toBe(true);
      }
    });
  });

  it('nothing is scheduled in the past', () => {
    run(({ p, input }) => {
      for (const b of p.blocks.filter((x) => x.kind !== 'winddown')) expect(Date.parse(b.start)).toBeGreaterThanOrEqual(input.now.getTime());
    });
  });

  it('focus blocks finish before the task deadline', () => {
    run(({ p, input }) => {
      for (const b of p.blocks.filter((x) => x.kind === 'focus')) {
        const t = input.tasks.find((x) => x.id === b.taskId)!;
        if (t.deadline) expect(b.end <= new Date(t.deadline).toISOString()).toBe(true);
      }
    });
  });

  it('respects daily focus and per-task caps', () => {
    run(({ p, input }) => {
      const perDay = new Map<string, number>();
      const perTaskDay = new Map<string, number>();
      for (const b of p.blocks.filter((x) => x.kind === 'focus')) {
        const d = new Date(b.start).toDateString();
        perDay.set(d, (perDay.get(d) ?? 0) + mins(b));
        perTaskDay.set(d + b.taskId, (perTaskDay.get(d + b.taskId) ?? 0) + mins(b));
      }
      for (const v of perDay.values()) expect(v).toBeLessThanOrEqual(input.settings.maxFocusMinPerDay);
      for (const v of perTaskDay.values()) expect(v).toBeLessThanOrEqual(input.settings.maxPerTaskPerDay);
    });
  });

  it('conserves work: every chunk is either scheduled or reported unscheduled', () => {
    run(({ p, input }) => {
      const want = chunkTasks(input.tasks, [], input.settings.focusBlockMin).reduce((a, c) => a + c.minutes, 0);
      const got = focus(p).reduce((a, b) => a + mins(b), 0) + p.unscheduled.reduce((a, u) => a + u.minutes, 0);
      expect(got).toBe(want);
    });
  });

  it('keeps the chunks of a subtask in order', () => {
    run(({ p }) => {
      const last = new Map<string, string>();
      for (const b of focus(p)) {
        const prev = last.get(b.subtaskId!);
        if (prev) expect(b.start >= prev).toBe(true);
        last.set(b.subtaskId!, b.end);
      }
    });
  });
});

describe('load levelling and best hours', () => {
  it('evens out the week instead of front-loading (demo-like week)', () => {
    const tasks = [
      task('A', [sub('a1', 60), sub('a2', 60)], { deadline: iso(6, 23) }),
      task('B', [sub('b1', 60), sub('b2', 60)], { deadline: iso(6, 23) }),
      task('C', [sub('c1', 60), sub('c2', 60)], { deadline: iso(6, 23) }),
    ];
    const p = plan({ tasks });
    const perDay = new Map<number, number>();
    for (const b of focus(p)) perDay.set(new Date(b.start).getDate(), (perDay.get(new Date(b.start).getDate()) ?? 0) + mins(b));
    // 360 min over 7 days -> soft cap 60/day: no day over 60, at least 6 days used.
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(60);
    expect(perDay.size).toBeGreaterThanOrEqual(6);
  });

  it('still uses the hard cap when a deadline needs it', () => {
    const urgent = task('Urgent', [sub('x', 200)], { deadline: iso(0, 21) });
    const later = task('Later', [sub('y', 100)], { deadline: iso(6, 21) });
    const p = plan({ tasks: [urgent, later], settings: settings({ maxPerTaskPerDay: 240 }) });
    expect(p.unscheduled).toEqual([]);
    const today = focus(p).filter((b) => b.taskId === urgent.id).reduce((a, b) => a + mins(b), 0);
    expect(today).toBe(200);
  });

  it('puts demanding work in the best-rated hours, and easy work first-fit', () => {
    const scores = new Array(24).fill(0.3);
    scores[15] = 0.9; // 3 PM is the user's best hour
    const hard = task('Hard', [sub('x', 25)], { energy: 'high' });
    const easy = task('Easy', [sub('y', 25)], { energy: 'low' });
    const p = buildPlan({ now: MONDAY_8AM, days: 1, tasks: [hard, easy], observations: [], busy: [], settings: settings({ includeMovement: false }), hourScores: scores });
    expect(new Date(focus(p).find((b) => b.taskId === hard.id)!.start).getHours()).toBe(15);
    expect(focus(p).find((b) => b.taskId === easy.id)!.start).toBe(iso(0, 9));
  });

  it('keeps all invariants with random hour scores (property)', () => {
    fc.assert(
      fc.property(fc.array(arbTask, { maxLength: 6 }), fc.array(arbBusy, { maxLength: 8 }), arbSettings, fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: 24, maxLength: 24 }), (t, b, s, hs) => {
        const { input } = build(t, b, s);
        const p = buildPlan({ ...input, hourScores: hs });
        const bs = p.blocks.filter((x) => x.kind !== 'winddown').sort((x, y) => x.start.localeCompare(y.start));
        for (let i = 1; i < bs.length; i++) expect(bs[i].start >= bs[i - 1].end).toBe(true);
        for (const x of p.blocks.filter((y) => y.kind === 'focus')) {
          const tk = input.tasks.find((y) => y.id === x.taskId)!;
          if (tk.deadline) expect(x.end <= new Date(tk.deadline).toISOString()).toBe(true);
          for (const e of input.busy) expect(x.end <= e.start || x.start >= e.end).toBe(true);
        }
        const want = chunkTasks(input.tasks, [], input.settings.focusBlockMin).reduce((a, c) => a + c.minutes, 0);
        const got = focus(p).reduce((a, x) => a + mins(x), 0) + p.unscheduled.reduce((a, u) => a + u.minutes, 0);
        expect(got).toBe(want);
      }),
      { numRuns: 100 },
    );
  });
});
