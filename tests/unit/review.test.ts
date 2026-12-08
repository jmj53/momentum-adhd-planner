import { looseEnds, reviewDue, weekSummary, winMessage } from '../../src/lib/review';
import { initialState, reducer } from '../../src/lib/state';
import { sub, task } from './fixtures';

const NOW = new Date(2026, 11, 13, 10); // Sunday Dec 13 2026

describe('weekSummary', () => {
  it('counts steps, tasks, and focus since the last review', () => {
    const s = initialState();
    s.lastReviewAt = new Date(2026, 11, 6).toISOString();
    s.tasks = [
      task('Essay', [sub('Outline', 20, { done: true, spentMin: 30, completedAt: new Date(2026, 11, 8).toISOString() }), sub('Draft', 40, { done: true, spentMin: 40, completedAt: new Date(2026, 11, 9).toISOString() })], { completedAt: new Date(2026, 11, 9).toISOString() }),
      task('Old', [sub('Done long ago', 20, { done: true, spentMin: 20, completedAt: new Date(2026, 10, 1).toISOString() }), sub('Open', 20)]),
    ];
    s.sessions = [
      { id: 'a', taskId: 'x', subtaskId: 'y', plannedMin: 25, actualMin: 30, start: new Date(2026, 11, 8).toISOString(), end: '' },
      { id: 'b', taskId: 'x', subtaskId: 'y', plannedMin: 25, actualMin: 25, start: new Date(2026, 10, 30).toISOString(), end: '' },
    ];
    const w = weekSummary(s, NOW);
    expect(w.stepsDone.map((x) => x.step)).toEqual(['Outline', 'Draft']);
    expect(w.tasksFinished).toEqual(['Essay']);
    expect(w.focusMin).toBe(30);
    expect(w.sessions).toBe(1);
    expect(w.avgErrorPct).toBe(25); // (+50% and 0%) / 2
    expect(winMessage(w)).toMatch(/finished 1 task and 2 steps/);
  });

  it('defaults to the last 7 days and is kind about empty weeks', () => {
    const w = weekSummary(initialState(), NOW);
    expect(w.since).toBe(new Date(2026, 11, 6, 10).toISOString());
    expect(w.avgErrorPct).toBeNull();
    expect(winMessage(w)).toMatch(/quiet week/);
    expect(winMessage({ ...w, focusMin: 40 })).toMatch(/40 minutes/);
  });
});

describe('looseEnds', () => {
  it('finds missed deadlines, work that will not fit, and stalled tasks', () => {
    const s = initialState();
    const missed = task('Missed', [sub('a', 20)], { deadline: new Date(2026, 11, 12).toISOString() });
    const tooBig = task('Too big', [sub('b', 20)], { deadline: new Date(2026, 11, 14).toISOString() });
    const stalled = task('Stalled', [sub('c', 20)], { createdAt: new Date(2026, 11, 1).toISOString() });
    const fresh = task('Fresh', [sub('d', 20)], { createdAt: new Date(2026, 11, 12).toISOString() });
    const started = task('Started', [sub('e', 20, { spentMin: 5 })], { createdAt: new Date(2026, 11, 1).toISOString() });
    const done = task('Done', [sub('f', 20, { done: true })], { completedAt: 'x', deadline: new Date(2026, 11, 1).toISOString() });
    s.tasks = [missed, tooBig, stalled, fresh, started, done];
    s.plan = { generatedAt: '', horizonStart: '', horizonEnd: '', blocks: [], unscheduled: [{ taskId: tooBig.id, subtaskId: 'b', title: '', minutes: 20, reason: 'no-time-before-deadline' }] };
    expect(looseEnds(s, NOW).map((l) => [l.task.title, l.reason])).toEqual([
      ['Missed', 'deadline-passed'],
      ['Too big', 'will-not-fit'],
      ['Stalled', 'stalled'],
    ]);
  });
});

describe('reviewDue', () => {
  it('is due when never done, after 6 days, or on a Sunday not yet reviewed', () => {
    let s = initialState();
    expect(reviewDue(s, NOW)).toBe(false); // nothing to review
    s = reducer(s, { type: 'addInbox', item: { id: 'i', text: 'call mom', at: '' } });
    expect(reviewDue(s, NOW)).toBe(true);
    s = reducer(s, { type: 'finishReview', at: NOW.toISOString() });
    expect(reviewDue(s, NOW)).toBe(false);
    expect(reviewDue(s, new Date(2026, 11, 18))).toBe(false); // Friday, 5 days later
    expect(reviewDue(s, new Date(2026, 11, 19, 12))).toBe(true); // 6 days later
    s = reducer(s, { type: 'finishReview', at: new Date(2026, 11, 17).toISOString() });
    expect(reviewDue(s, new Date(2026, 11, 20, 9))).toBe(true); // next Sunday
  });
});

describe('inbox reducer', () => {
  it('adds and removes items, and survives hydration', () => {
    let s = reducer(initialState(), { type: 'addInbox', item: { id: 'a', text: 'buy stamps', at: 'T' } });
    s = reducer(s, { type: 'addInbox', item: { id: 'b', text: 'email TA', at: 'T' } });
    s = reducer(s, { type: 'removeInbox', id: 'a' });
    expect(s.inbox.map((i) => i.text)).toEqual(['email TA']);
  });
});
