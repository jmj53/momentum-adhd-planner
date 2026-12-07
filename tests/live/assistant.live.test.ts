// Checks that the real model's answers fit the app's expectations, not just the
// schema: realistic step counts and estimates, a short concrete first step,
// properly formed if-then plans, and settings changes that match the request.
import { describe, expect, it } from 'vitest';
import { applyFeedbackChanges, ClaudeAssistant } from '../../src/lib/ai';
import { DEFAULT_SETTINGS } from '../../src/lib/types';

declare const process: { env: Record<string, string | undefined> };
const key = process.env.ANTHROPIC_API_KEY ?? '';
const model = process.env.MOMENTUM_MODEL ?? 'claude-opus-5-5';
const d = key ? describe : describe.skip;

const TASKS = [
  { title: 'Write a 5-page history essay on the causes of WW1', expect: 'writing' },
  { title: 'Study for organic chemistry midterm (chapters 1-6)', expect: 'study' },
  { title: 'Clean my apartment before my parents visit', expect: 'chores' },
];

d(`live assistant (${model})`, () => {
  const a = new ClaudeAssistant(key, model, fetch);

  for (const t of TASKS) {
    it(`breaks down: ${t.title}`, async () => {
      const b = await a.breakDown({ title: t.title, now: new Date(), focusBlockMin: 25, deadline: new Date(Date.now() + 5 * 86400_000).toISOString() });
      expect(b.subtasks.length).toBeGreaterThanOrEqual(2);
      expect(b.subtasks.length).toBeLessThanOrEqual(8);
      for (const s of b.subtasks) expect(s.estimateMin).toBeGreaterThanOrEqual(5);
      const total = b.subtasks.reduce((x, s) => x + s.estimateMin, 0);
      expect(total).toBeGreaterThan(20);
      expect(total).toBeLessThan(24 * 60);
      expect(b.firstStep.split(/\s+/).length).toBeLessThanOrEqual(25);
      expect(b.ifThenOptions.length).toBeGreaterThanOrEqual(1);
      for (const p of b.ifThenOptions) expect(p).toMatch(/^If .+, then I will .+/i);
      expect(b.category).toBe(t.expect);
      console.log(JSON.stringify(b, null, 2));
    });
  }

  it('gives a smaller step when stuck', async () => {
    const u = await a.getUnstuck({ taskTitle: 'History essay', subtaskTitle: 'Draft introduction', firstStep: 'Open the doc', feeling: 'I feel overwhelmed and keep checking my phone' });
    expect(u.tinyStep.length).toBeGreaterThan(5);
    expect(u.suggestedMinutes).toBeGreaterThanOrEqual(5);
    expect(u.suggestedMinutes).toBeLessThanOrEqual(15);
  });

  it('turns "no work Friday after 5" into a Friday blocked window', async () => {
    const r = await a.interpretFeedback({ feedback: 'Please never schedule work on Friday after 5pm', settings: DEFAULT_SETTINGS, planSummary: '(sample)', now: new Date() });
    const next = applyFeedbackChanges(DEFAULT_SETTINGS, r.changes, () => 'x');
    const fri = next.blockedWindows.filter((w) => w.day === 5);
    expect(fri.length).toBe(1);
    expect(fri[0].start).toBe('17:00');
    expect(next.maxFocusMinPerDay).toBe(DEFAULT_SETTINGS.maxFocusMinPerDay);
  });

  it('turns "days are too packed" into a lower daily limit', async () => {
    const r = await a.interpretFeedback({ feedback: 'My days feel way too packed, I burn out', settings: DEFAULT_SETTINGS, planSummary: '(sample)', now: new Date() });
    const next = applyFeedbackChanges(DEFAULT_SETTINGS, r.changes, () => 'x');
    expect(next.maxFocusMinPerDay).toBeLessThan(DEFAULT_SETTINGS.maxFocusMinPerDay);
  });
});
