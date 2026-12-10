import type { Page, Route } from '@playwright/test';

/** Monday Dec 7 2026, 9:00 AM in the test timezone (America/Indiana/Indianapolis, UTC-5). */
export const MONDAY_9AM = new Date('2026-12-07T09:00:00-05:00');

export const BREAKDOWN = {
  category: 'writing',
  energy: 'high',
  subtasks: [
    { title: 'Outline main arguments', estimateMin: 25 },
    { title: 'Draft introduction', estimateMin: 30 },
    { title: 'Draft body paragraphs', estimateMin: 90 },
  ],
  firstStep: 'Open a blank doc and type the essay title',
  ifThenOptions: [
    'If I reach for my phone, then I will put it in the other room.',
    'If I get stuck on wording, then I will write a rough version and move on.',
  ],
  encouragement: 'Three small steps; the outline is the hardest part and it is first.',
};

export const UNSTUCK = {
  tinyStep: 'Write one sentence about what the essay is about',
  reframe: 'You only need five minutes. You can stop after that.',
  suggestedMinutes: 5,
};

export const FEEDBACK = {
  reply: 'Done. Friday evenings are now free.',
  changes: {
    maxFocusMinPerDay: null, maxPerTaskPerDay: null, focusBlockMin: null, breakMin: null,
    workStart: null, workEnd: null, includeMovement: null,
    addBlockedWindows: [{ day: 5, start: '17:00', end: '23:59', label: 'Friday evening off' }],
    removeBlockedWindowLabels: [],
  },
};

export interface ApiLog {
  bodies: Record<string, unknown>[];
}

/** Intercept calls to the Anthropic API and answer like Claude would. */
export async function mockClaude(page: Page, opts: { status?: number } = {}): Promise<ApiLog> {
  const log: ApiLog = { bodies: [] };
  await page.route('https://api.anthropic.com/**', async (route: Route) => {
    const body = route.request().postDataJSON() as { system: string };
    log.bodies.push(body);
    if (opts.status && opts.status !== 200) {
      return route.fulfill({ status: opts.status, contentType: 'application/json', body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) });
    }
    const sys = String(body.system);
    const payload = sys.includes('break one task') ? BREAKDOWN : sys.includes('is stuck') ? UNSTUCK : FEEDBACK;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'end_turn', stop_sequence: null,
        content: [{ type: 'text', text: JSON.stringify(payload) }],
        usage: { input_tokens: 10, output_tokens: 10 },
      }),
    });
  });
  return log;
}

export async function setApiKey(page: Page) {
  await openTab(page, 'Settings');
  await page.getByLabel('Anthropic API key (optional)').fill('sk-ant-test-not-real');
}

export async function openTab(page: Page, name: 'Today' | 'Tasks' | 'Week' | 'Journal' | 'Insights' | 'Settings') {
  // Insights (a pop-up) and Settings (the gear) open from the top bar; the rest are bottom tabs.
  if (name === 'Insights' || name === 'Settings') await page.getByRole('banner').getByRole('button', { name, exact: true }).click();
  else await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click();
}

/** Create the essay task through the AI breakdown flow. */
export async function addEssayTask(page: Page) {
  await openTab(page, 'Tasks');
  await page.getByRole('button', { name: '+ New task' }).click();
  await page.getByLabel('What do you need to do?').fill('History essay');
  await page.getByLabel('Deadline (optional)').fill('2026-12-11T17:00');
  await page.getByRole('button', { name: 'Break it down for me' }).click();
  await page.getByLabel('Step 1', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Save task' }).click();
}
