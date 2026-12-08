import { exportData, hydrate, initialState, loadState, reducer, saveState, STORAGE_KEY } from '../../src/lib/state';
import { sub, task } from './fixtures';

describe('reducer', () => {
  it('adds, updates, and deletes tasks (and removes their plan blocks)', () => {
    const t = task('A', [sub('x', 30)]);
    let s = reducer(initialState(), { type: 'addTask', task: t });
    s = reducer(s, { type: 'setPlan', plan: { generatedAt: '', horizonStart: '', horizonEnd: '', unscheduled: [], blocks: [{ id: 'b', kind: 'focus', start: '', end: '', title: '', taskId: t.id }] } });
    s = reducer(s, { type: 'updateTask', task: { ...t, title: 'B' } });
    expect(s.tasks[0].title).toBe('B');
    s = reducer(s, { type: 'deleteTask', id: t.id });
    expect(s.tasks).toEqual([]);
    expect(s.plan!.blocks).toEqual([]);
  });

  it('marks a task complete when every subtask is done, and reopens it', () => {
    const t = task('A', [sub('x', 30), sub('y', 30)]);
    let s = reducer(initialState(), { type: 'addTask', task: t });
    s = reducer(s, { type: 'setSubtaskDone', taskId: t.id, subtaskId: t.subtasks[0].id, done: true, at: 'T1' });
    expect(s.tasks[0].completedAt).toBeUndefined();
    s = reducer(s, { type: 'setSubtaskDone', taskId: t.id, subtaskId: t.subtasks[1].id, done: true, at: 'T2' });
    expect(s.tasks[0].completedAt).toBe('T2');
    expect(s.tasks[0].subtasks[1].completedAt).toBe('T2');
    s = reducer(s, { type: 'setSubtaskDone', taskId: t.id, subtaskId: t.subtasks[1].id, done: false, at: 'T3' });
    expect(s.tasks[0].completedAt).toBeUndefined();
  });

  it('adds session time to the subtask', () => {
    const t = task('A', [sub('x', 30)]);
    let s = reducer(initialState(), { type: 'addTask', task: t });
    const session = { id: 'f', taskId: t.id, subtaskId: t.subtasks[0].id, plannedMin: 25, actualMin: 20, start: '', end: '' };
    s = reducer(s, { type: 'logSession', session });
    s = reducer(s, { type: 'logSession', session: { ...session, id: 'g' } });
    expect(s.tasks[0].subtasks[0].spentMin).toBe(40);
    expect(s.sessions).toHaveLength(2);
  });

  it('replaces imported calendar events but keeps manual ones', () => {
    let s = reducer(initialState(), { type: 'addBusy', event: { id: 'm', title: 'Work', start: '', end: '', source: 'manual' } });
    s = reducer(s, { type: 'replaceIcsBusy', events: [{ id: 'i1', title: 'C', start: '', end: '', source: 'ics' }] });
    s = reducer(s, { type: 'replaceIcsBusy', events: [{ id: 'i2', title: 'D', start: '', end: '', source: 'ics' }] });
    expect(s.busy.map((b) => b.id)).toEqual(['m', 'i2']);
    s = reducer(s, { type: 'removeBusy', id: 'm' });
    expect(s.busy.map((b) => b.id)).toEqual(['i2']);
  });

  it('updates settings, feedback log, and onboarding', () => {
    let s = reducer(initialState(), { type: 'updateSettings', patch: { focusBlockMin: 40 } });
    s = reducer(s, { type: 'addFeedback', from: 'user', text: 'hi', at: 'T' });
    s = reducer(s, { type: 'finishOnboarding' });
    expect(s.settings.focusBlockMin).toBe(40);
    expect(s.settings.breakMin).toBe(5);
    expect(s.feedbackLog).toEqual([{ at: 'T', from: 'user', text: 'hi' }]);
    expect(s.onboarded).toBe(true);
  });
});

describe('persistence', () => {
  it('round-trips through storage', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const s = reducer(initialState(), { type: 'addTask', task: task('A', [sub('x', 30)]) });
    saveState(storage, s);
    expect(mem.has(STORAGE_KEY)).toBe(true);
    expect(loadState(storage)).toEqual(s);
  });

  it('recovers from corrupt or foreign data', () => {
    expect(loadState({ getItem: () => '{not json' })).toEqual(initialState());
    expect(hydrate({ version: 99 })).toEqual(initialState());
    expect(hydrate(null)).toEqual(initialState());
    const partial = hydrate({ version: 1, tasks: 'bad', settings: { focusBlockMin: 30 } });
    expect(partial.tasks).toEqual([]);
    expect(partial.settings.focusBlockMin).toBe(30);
    expect(partial.settings.wakeTime).toBe('08:00');
  });

  it('never throws when storage fails', () => {
    expect(() => saveState({ setItem: () => { throw new Error('full'); } }, initialState())).not.toThrow();
    expect(loadState({ getItem: () => { throw new Error('blocked'); } })).toEqual(initialState());
  });

  it('strips the API key from exports', () => {
    const s = reducer(initialState(), { type: 'updateSettings', patch: { apiKey: 'sk-ant-secret' } });
    expect(exportData(s)).not.toContain('sk-ant-secret');
  });
});

describe('rateSession', () => {
  it('stores a focus rating on the session', () => {
    let s = reducer(initialState(), { type: 'logSession', session: { id: 'x', taskId: 't', subtaskId: 's', plannedMin: 25, actualMin: 25, start: '', end: '' } });
    s = reducer(s, { type: 'rateSession', id: 'x', focus: 3 });
    expect(s.sessions[0].focus).toBe(3);
  });
});
