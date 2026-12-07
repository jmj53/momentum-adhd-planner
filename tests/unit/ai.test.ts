import {
  applyFeedbackChanges,
  AssistantError,
  ClaudeAssistant,
  sanitizeBreakdown,
  sanitizeUnstuck,
  type FeedbackResult,
} from '../../src/lib/ai';
import { settings } from './fixtures';

const noChanges: FeedbackResult['changes'] = {
  maxFocusMinPerDay: null, maxPerTaskPerDay: null, focusBlockMin: null, breakMin: null,
  workStart: null, workEnd: null, includeMovement: null, addBlockedWindows: [], removeBlockedWindowLabels: [],
};
let idn = 0;
const makeId = () => `w${++idn}`;

describe('sanitizeBreakdown', () => {
  it('clamps estimates, trims text, and caps list sizes', () => {
    const out = sanitizeBreakdown({
      category: 'writing',
      energy: 'high',
      subtasks: [{ title: '  Outline ', estimateMin: 2 }, { title: '', estimateMin: 30 }, { title: 'Draft', estimateMin: 999 }, { title: 'Edit', estimateMin: 33 }],
      firstStep: '  Open doc ',
      ifThenOptions: ['a', '', 'b', 'c', 'd'],
      encouragement: ' You got this. ',
    });
    expect(out.subtasks).toEqual([{ title: 'Outline', estimateMin: 5 }, { title: 'Draft', estimateMin: 240 }, { title: 'Edit', estimateMin: 35 }]);
    expect(out.firstStep).toBe('Open doc');
    expect(out.ifThenOptions).toEqual(['a', 'b', 'c']);
  });

  it('falls back safely on empty or invalid output', () => {
    const out = sanitizeBreakdown({ category: 'nope' as never, energy: 'x' as never, subtasks: [], firstStep: ' ', ifThenOptions: [], encouragement: '' });
    expect(out.category).toBe('other');
    expect(out.energy).toBe('medium');
    expect(out.subtasks).toHaveLength(1);
    expect(out.firstStep.length).toBeGreaterThan(0);
  });
});

describe('sanitizeUnstuck', () => {
  it('keeps the starter session between 5 and 15 minutes', () => {
    expect(sanitizeUnstuck({ tinyStep: ' x ', reframe: 'y', suggestedMinutes: 60 }).suggestedMinutes).toBe(15);
    expect(sanitizeUnstuck({ tinyStep: 'x', reframe: 'y', suggestedMinutes: 1 }).suggestedMinutes).toBe(5);
    expect(sanitizeUnstuck({ tinyStep: ' x ', reframe: 'y', suggestedMinutes: NaN }).tinyStep).toBe('x');
  });
});

describe('applyFeedbackChanges', () => {
  it('changes nothing when told nothing', () => {
    const s = settings();
    expect(applyFeedbackChanges(s, noChanges, makeId)).toEqual(s);
  });

  it('applies valid changes and clamps out-of-range ones', () => {
    const s = applyFeedbackChanges(settings(), { ...noChanges, maxFocusMinPerDay: 1000, focusBlockMin: 42, workStart: '10:00', workEnd: 'late', includeMovement: false }, makeId);
    expect(s.maxFocusMinPerDay).toBe(480);
    expect(s.focusBlockMin).toBe(40);
    expect(s.workStart).toBe('10:00');
    expect(s.workEnd).toBe('22:00');
    expect(s.includeMovement).toBe(false);
  });

  it('adds valid blocked windows and removes by label', () => {
    let s = applyFeedbackChanges(settings(), {
      ...noChanges,
      addBlockedWindows: [
        { day: 5, start: '18:00', end: '23:00', label: 'Friday night off' },
        { day: 9, start: '18:00', end: '23:00', label: 'bad day' },
        { day: 1, start: '25:00', end: '23:00', label: 'bad time' },
        { day: 1, start: '10:00', end: '10:00', label: 'empty' },
      ],
    }, makeId);
    expect(s.blockedWindows.map((w) => w.label)).toEqual(['Friday night off']);
    s = applyFeedbackChanges(s, { ...noChanges, removeBlockedWindowLabels: ['FRIDAY NIGHT OFF'] }, makeId);
    expect(s.blockedWindows).toEqual([]);
  });
});

describe('ClaudeAssistant', () => {
  const reply = (obj: unknown, stop = 'end_turn') =>
    new Response(JSON.stringify({
      id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: stop, stop_sequence: null,
      content: [{ type: 'text', text: JSON.stringify(obj) }],
      usage: { input_tokens: 1, output_tokens: 1 },
    }), { status: 200, headers: { 'content-type': 'application/json' } });

  it('requires an API key', () => {
    expect(() => new ClaudeAssistant('', 'claude-opus-5-5')).toThrow(AssistantError);
  });

  it('sends a structured request and sanitizes the parsed answer', async () => {
    let body: Record<string, unknown> = {};
    const fakeFetch = (async (_url: unknown, init?: RequestInit) => {
      body = JSON.parse(String(init?.body));
      return reply({ category: 'study', energy: 'medium', subtasks: [{ title: 'Read ch 1', estimateMin: 47 }], firstStep: 'Open book', ifThenOptions: ['If x, then I will y.'], encouragement: 'Nice.' });
    }) as typeof fetch;
    const a = new ClaudeAssistant('sk-test', 'claude-opus-5-5', fakeFetch);
    const out = await a.breakDown({ title: 'Study for exam', now: new Date(2026, 11, 7), focusBlockMin: 25 });
    expect(out.subtasks).toEqual([{ title: 'Read ch 1', estimateMin: 45 }]);
    expect(body.model).toBe('claude-opus-5-5');
    expect((body.output_config as { format: { type: string } }).format.type).toBe('json_schema');
    expect(JSON.stringify(body.messages)).toContain('Study for exam');
  });

  it('rejects output that does not match the schema', async () => {
    const bad = new ClaudeAssistant('sk', 'm', (async () => reply({ nope: true })) as typeof fetch);
    await expect(bad.getUnstuck({ taskTitle: 'a', subtaskTitle: 'b', firstStep: 'c', feeling: '' })).rejects.toMatchObject({ kind: 'bad-output' });
  });

  it('maps a refusal and API errors to friendly AssistantErrors', async () => {
    const refusing = new ClaudeAssistant('sk', 'm', (async () => reply({}, 'refusal')) as typeof fetch);
    await expect(refusing.getUnstuck({ taskTitle: 'a', subtaskTitle: 'b', firstStep: 'c', feeling: '' })).rejects.toMatchObject({ kind: 'refusal' });
    const unauthorized = new ClaudeAssistant('sk', 'm', (async () => new Response(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'bad' } }), { status: 401, headers: { 'content-type': 'application/json' } })) as typeof fetch);
    await expect(unauthorized.getUnstuck({ taskTitle: 'a', subtaskTitle: 'b', firstStep: 'c', feeling: '' })).rejects.toMatchObject({ kind: 'auth' });
    const offline = new ClaudeAssistant('sk', 'm', (async () => { throw new TypeError('failed to fetch'); }) as typeof fetch);
    await expect(offline.interpretFeedback({ feedback: 'x', settings: settings(), planSummary: '', now: new Date() })).rejects.toBeInstanceOf(AssistantError);
  });
});
