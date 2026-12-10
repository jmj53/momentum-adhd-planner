import { expect, test } from '@playwright/test';
import { TOUR_STEPS } from '../../src/lib/tour';
import { addEssayTask, BREAKDOWN, mockClaude, MONDAY_9AM, openTab, setApiKey } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: MONDAY_9AM });
  await page.goto('/');
});

test('first run shows a welcome card that opens the task editor', async ({ page }) => {
  await expect(page.getByRole('heading', { name: "Let's get one thing moving" })).toBeVisible();
  await page.getByRole('button', { name: 'Add a task' }).click();
  await expect(page.getByLabel('What do you need to do?')).toBeVisible();
});

test('AI breaks a task into steps, and the steps are scheduled before the deadline', async ({ page }) => {
  const api = await mockClaude(page);
  await setApiKey(page);
  await addEssayTask(page);

  // The request carried the task and asked for structured JSON.
  expect(api.bodies).toHaveLength(1);
  expect(JSON.stringify(api.bodies[0].messages)).toContain('History essay');
  expect(api.bodies[0].model).toBe('claude-opus-5-5');

  await expect(page.getByRole('heading', { name: 'History essay' })).toBeVisible();
  for (const s of BREAKDOWN.subtasks) await expect(page.getByText(s.title, { exact: true })).toBeVisible();

  await openTab(page, 'Today');
  const now = page.getByTestId('now-card');
  await expect(now).toContainText('Outline main arguments');
  await expect(now).toContainText('Open a blank doc and type the essay title');
  await expect(now).toContainText('If I reach for my phone');

  await openTab(page, 'Week');
  await expect(page.getByTestId('day')).toHaveCount(7);
  // Hard task: a movement block is scheduled before it.
  await expect(page.locator('.block.kind-movement').first()).toBeVisible();
  // 145 min of work spread over more than one day (120 min per task per day cap).
  const daysWithFocus = await page.getByTestId('day').filter({ has: page.locator('.block.kind-focus') }).count();
  expect(daysWithFocus).toBeGreaterThanOrEqual(2);
  await expect(page.getByText("Some work didn't fit")).toHaveCount(0);
});

test('focus session teaches the app how long things take', async ({ page }) => {
  await mockClaude(page);
  await setApiKey(page);
  await addEssayTask(page);
  await openTab(page, 'Today');

  await page.getByRole('button', { name: /^Start \d/ }).click();
  await expect(page.getByRole('heading', { name: 'Outline main arguments' })).toBeVisible();
  await expect(page.getByTestId('clock')).toHaveText('25:00');

  // It takes 40 minutes instead of the estimated 25.
  await page.clock.fastForward('40:00');
  await expect(page.getByText("Time's up")).toBeVisible();
  await expect(page.getByTestId('clock')).toHaveText('+15:00');
  await page.getByRole('button', { name: 'Finished this step' }).click();

  await expect(page.getByRole('heading', { name: 'Step done.' })).toBeVisible();
  await expect(page.getByTestId('error-pct')).toHaveText('+60%');
  await expect(page.getByText(/writing time multiplier went from ×1\.00 to ×1\.\d\d/)).toBeVisible();
  await page.getByRole('button', { name: 'Back to today' }).click();

  await openTab(page, 'Insights');
  await expect(page.getByTestId('factor-writing')).toHaveText(/×1\.\d\d/);
  await expect(page.getByText('guessed 25 min, took 40 min')).toBeVisible();
});

test('"Just 5 minutes" and "I\'m stuck" help with starting', async ({ page }) => {
  await mockClaude(page);
  await setApiKey(page);
  await addEssayTask(page);
  await openTab(page, 'Today');
  await page.getByRole('button', { name: 'Just 5 minutes' }).click();
  await expect(page.getByTestId('clock')).toHaveText('5:00');

  await page.getByRole('button', { name: "I'm stuck" }).click();
  await page.getByLabel("What's in the way?").fill("I don't know where to begin");
  await page.getByRole('button', { name: 'Help me start' }).click();
  await expect(page.getByText('Write one sentence about what the essay is about')).toBeVisible();
  await expect(page.getByText('You only need five minutes')).toBeVisible();

  await page.clock.fastForward('03:00');
  await page.getByRole('button', { name: 'Stop for now' }).click();
  await expect(page.getByRole('heading', { name: 'Progress saved.' })).toBeVisible();
  await page.getByRole('button', { name: 'Locked in' }).click();
  await page.getByRole('button', { name: 'Back to today' }).click();
  await openTab(page, 'Tasks');
  await expect(page.getByText('3 min / 25 min')).toBeVisible();
});

test('schedule feedback in plain language updates settings and the plan', async ({ page }) => {
  const api = await mockClaude(page);
  await setApiKey(page);
  await addEssayTask(page);
  await openTab(page, 'Week');
  await page.getByLabel('Schedule feedback').fill('Keep Friday evenings free');
  await page.getByRole('button', { name: 'Update my plan' }).click();
  await expect(page.getByText('Done. Friday evenings are now free.')).toBeVisible();
  expect(JSON.stringify(api.bodies.at(-1)!.messages)).toContain('Keep Friday evenings free');

  await openTab(page, 'Settings');
  await expect(page.getByText('Friday evening off: Friday 17:00–23:59')).toBeVisible();
});

test('imported calendar events block time', async ({ page }) => {
  await mockClaude(page);
  await setApiKey(page);
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0',
    'BEGIN:VEVENT', 'UID:class1', 'DTSTART:20261207T090000', 'DTEND:20261207T120000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE', 'SUMMARY:Biology lecture', 'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  await page.getByLabel('Import .ics file').setInputFiles({ name: 'cal.ics', mimeType: 'text/calendar', buffer: Buffer.from(ics) });
  await expect(page.getByText(/Imported 4 calendar events/)).toBeVisible();

  await addEssayTask(page);
  await openTab(page, 'Week');
  const today = page.getByTestId('day').first();
  await expect(today).toContainText('Biology lecture');
  // First focus block today starts after class + 10 min buffer.
  await expect(today.locator('.block.kind-focus').first().locator('.time')).toHaveText(/^12:10/);
});

test('with no API key, the free built-in assistant does everything and makes no network calls', async ({ page }) => {
  const calls: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost')) calls.push(r.url()); });

  await openTab(page, 'Settings');
  await expect(page.getByTestId('assistant-mode')).toHaveText(/built-in assistant/);

  // Break down a task
  await openTab(page, 'Tasks');
  await page.getByRole('button', { name: '+ New task' }).click();
  await page.getByLabel('What do you need to do?').fill('Write a 5-page history essay');
  await page.getByLabel('Deadline (optional)').fill('2026-12-11T17:00');
  await page.getByRole('button', { name: 'Break it down for me' }).click();
  await expect(page.getByLabel('Step 2', { exact: true })).toHaveValue('Outline the main points');
  await expect(page.getByLabel('Type')).toHaveValue('writing');
  await page.getByRole('button', { name: 'Save task' }).click();
  await expect(page.getByRole('heading', { name: 'Write a 5-page history essay' })).toBeVisible();

  // Get unstuck
  await page.getByRole('button', { name: 'Focus now' }).click();
  await page.getByRole('button', { name: "I'm stuck" }).click();
  await page.getByLabel("What's in the way?").fill("I don't know where to start");
  await page.getByRole('button', { name: 'Help me start' }).click();
  await expect(page.getByText(/Write three bullet points of what you already know/)).toBeVisible();
  await page.getByRole('button', { name: 'Stop for now' }).click();

  // Schedule feedback
  await openTab(page, 'Week');
  await page.getByLabel('Schedule feedback').fill('Never schedule work on Friday after 5pm');
  await page.getByRole('button', { name: 'Update my plan' }).click();
  await expect(page.getByText(/kept Friday after 17:00 free/)).toBeVisible();
  await openTab(page, 'Settings');
  await expect(page.getByText('Friday after 17:00 off: Friday 17:00–23:59')).toBeVisible();

  expect(calls).toEqual([]);
});

test('a rejected API key gives a friendly message', async ({ page }) => {
  await mockClaude(page, { status: 401 });
  await setApiKey(page);
  await expect(page.getByTestId('assistant-mode')).toHaveText(/Using Claude/);
  await openTab(page, 'Tasks');
  await page.getByRole('button', { name: '+ New task' }).click();
  await page.getByLabel('What do you need to do?').fill('Laundry');
  await page.getByRole('button', { name: 'Break it down for me' }).click();
  await expect(page.getByRole('alert')).toContainText('Your API key was rejected');
});

test('tasks can be added by hand without the assistant, and data survives a reload', async ({ page }) => {
  await openTab(page, 'Tasks');
  await page.getByRole('button', { name: '+ New task' }).click();
  await page.getByLabel('What do you need to do?').fill('Clean room');
  await page.getByRole('button', { name: '+ Add step' }).click();
  await page.getByLabel('Step 1', { exact: true }).fill('Pick up clothes');
  await page.getByRole('button', { name: 'Save task' }).click();
  await expect(page.getByRole('alert')).toContainText('tiny first step');
  await page.getByLabel('Tiny first step (under 2 minutes)').fill('Put on music');
  await page.getByRole('button', { name: 'Save task' }).click();
  await expect(page.getByRole('heading', { name: 'Clean room' })).toBeVisible();

  await page.reload();
  await openTab(page, 'Tasks');
  await expect(page.getByRole('heading', { name: 'Clean room' })).toBeVisible();
  await page.getByRole('checkbox').first().click(); // the task moves to Finished, so check() can't re-verify it
  await expect(page.getByRole('heading', { name: 'Clean room' })).toHaveCount(0);
  await page.getByRole('button', { name: /Show finished/ }).click();
  await expect(page.getByRole('heading', { name: 'Clean room' })).toBeVisible();
});

test('the plan exports to a calendar file', async ({ page }) => {
  await mockClaude(page);
  await setApiKey(page);
  await addEssayTask(page);
  await openTab(page, 'Week');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export to calendar' }).click()]);
  expect(download.suggestedFilename()).toBe('momentum-plan.ics');
  const text = await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString());
  expect(text).toContain('BEGIN:VCALENDAR');
  expect(text).toContain('SUMMARY:History essay: Outline main arguments');
});

test('capture a thought, then sort it in the weekly review', async ({ page }) => {
  await addEssayTask(page);
  await openTab(page, 'Today');

  await page.getByRole('button', { name: 'Quick capture' }).click();
  await page.getByLabel('Capture a thought').fill('Book dentist appointment');
  await page.getByLabel('Capture a thought').press('Enter');
  await expect(page.getByText('Saved to inbox.')).toBeVisible();

  await expect(page.getByTestId('review-banner')).toContainText('1 thought waiting');
  await page.getByTestId('review-banner').getByRole('button', { name: 'Start review' }).click();
  await expect(page.getByTestId('win-message')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Add as task' }).click();
  await expect(page.getByText('Inbox is empty. Nice.')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Start the week' }).click();

  await expect(page.getByTestId('review-banner')).toHaveCount(0);
  await openTab(page, 'Tasks');
  await expect(page.getByRole('heading', { name: 'Book dentist appointment' })).toBeVisible();
  // The review is remembered across reloads.
  await page.reload();
  await expect(page.getByTestId('review-banner')).toHaveCount(0);
});

test('week grid shows the plan on a time axis and the theme can be switched', async ({ page }) => {
  await addEssayTask(page);
  await openTab(page, 'Week');
  const today = page.getByTestId('day').first();
  await expect(today).toHaveClass(/wgrid-col/);
  await expect(today.getByLabel(/^Now,/)).toBeAttached();
  const block = page.locator('.gblock.kind-focus').first();
  await expect(block).toBeVisible();
  // Blocks are positioned by time: the 9 AM line sits above the first block of a later hour.
  const [first, second] = await page.locator('.gblock.kind-focus').evaluateAll((els) => els.slice(0, 2).map((e) => ({ top: (e as HTMLElement).offsetTop, col: e.parentElement })));
  if (second && first.col === second.col) expect(second.top).toBeGreaterThan(first.top);

  await page.getByRole('button', { name: /^Theme:/ }).click(); // system -> light
  await page.getByRole('button', { name: /^Theme:/ }).click(); // light -> dark
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // Colors fade over 0.2s, so poll until the dark background has settled.
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(27, 25, 21)');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('the tutorial highlights every feature on sample data, then restores your data', async ({ page }) => {
  // Some real data of the user's own: one captured thought.
  await page.getByRole('button', { name: 'Quick capture' }).click();
  await page.getByLabel('Capture a thought').fill('My own thought');
  await page.getByLabel('Capture a thought').press('Enter');
  await page.getByRole('button', { name: 'Quick capture' }).click();

  await page.getByRole('button', { name: 'Tutorial' }).click();
  const dialog = page.getByTestId('tour').getByRole('dialog');
  const vp = page.viewportSize()!;
  for (let i = 0; i < TOUR_STEPS.length; i++) {
    const step = TOUR_STEPS[i];
    await expect(dialog).toHaveAccessibleName(step.title);
    // The popup is fully on screen.
    const pop = (await dialog.boundingBox())!;
    expect(pop.x).toBeGreaterThanOrEqual(0);
    expect(pop.y).toBeGreaterThanOrEqual(0);
    expect(pop.x + pop.width).toBeLessThanOrEqual(vp.width + 1);
    expect(pop.y + pop.height).toBeLessThanOrEqual(vp.height + 1);
    if (step.target) {
      // The spotlight sits on the feature being explained, and that feature is on screen.
      const spot = page.getByTestId('tour-spot');
      await expect(spot).toBeVisible();
      const targetEl = page.locator(`[data-tour="${step.target}"]`);
      await expect.poll(async () => {
        const [b, t] = [(await spot.boundingBox())!, (await targetEl.boundingBox())!];
        return Math.abs(b.x + 6 - t.x) < 2 && Math.abs(b.y + 6 - t.y) < 2;
      }, { message: step.id }).toBe(true);
      const target = (await targetEl.boundingBox())!;
      expect(target.y, step.id).toBeLessThan(vp.height);
      expect(target.y + target.height, step.id).toBeGreaterThan(0);
    }
    await dialog.getByRole('button', { name: i === TOUR_STEPS.length - 1 ? 'Finish' : 'Next' }).click();
  }
  await expect(dialog).toHaveCount(0);
  await openTab(page, 'Tasks');
  await expect(page.getByText('My own thought')).toBeVisible();
  await expect(page.getByText('Email the TA about the extension')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'CS 310 project milestone' })).toHaveCount(0);
});

test('closing the page mid-tutorial still brings your data back', async ({ page }) => {
  await page.getByRole('button', { name: 'Take the tour' }).click();
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Your inbox');
  await expect(page.getByText('Email the TA about the extension')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: "Let's get one thing moving" })).toBeVisible();
  // The first-launch offer was answered, so it does not come back.
  await expect(page.getByRole('region', { name: 'Tour offer' })).toHaveCount(0);
});

test('journal: writing past the bottom of a page continues on the next, bookmarks jump back, and it survives a reload', async ({ page }) => {
  await openTab(page, 'Journal');
  const sentence = 'Some days my head is so full that writing it down is the only way to quiet it. ';
  const page1 = page.getByLabel('Journal page 1');
  await page1.click();
  const text = `December 7
${sentence.repeat(16)}The end.`;
  await page1.pressSequentially(text, { delay: 0 });

  // The writing carried on to the following page(s) (a phone's narrower pages
  // need more of them), and the caret followed it, turning pages as needed.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('momentum.v1')!).journal.map((p: { text: string }) => p.text) as string[]);
  const written = saved.filter((t) => t.trim());
  expect(written.length).toBeGreaterThanOrEqual(2);
  expect(written.at(-1)).toMatch(/The end\.$/);
  await expect(page.getByLabel(`Journal page ${written.length}`)).toBeFocused();
  // No words were lost or reordered across the page breaks.
  expect(written.join(' ').replace(/\s+/g, ' ')).toBe(text.replace(/\s+/g, ' '));

  // Page 1 is full and nothing is hidden past its bottom edge.
  // Turn back to page 1 (each turn animates, so retry until it settles).
  await expect(async () => {
    if (!(await page1.isVisible())) await page.getByRole('button', { name: 'Previous page' }).click({ timeout: 1000 });
    await expect(page1).toBeVisible({ timeout: 1000 });
  }).toPass();
  expect(await page1.evaluate((t: HTMLTextAreaElement) => t.scrollHeight <= t.clientHeight + 1)).toBe(true);

  // Bookmark page 1, go elsewhere, come back through the bookmark list.
  await page.getByRole('button', { name: 'Bookmark page 1' }).click();
  await page.getByLabel('What is this page about?').fill('A full head');
  await page.getByRole('button', { name: 'Save bookmark' }).click();
  await page.reload();
  await openTab(page, 'Journal');
  await page.getByRole('button', { name: /Bookmarks \(1\)/ }).click();
  await page.getByRole('button', { name: 'A full head', exact: true }).click();
  await expect(page.getByLabel('Journal page 1')).toHaveValue(/^December 7\n/);
  await expect(page.getByRole('button', { name: /^Bookmark: A full head/ })).toBeVisible();
});

test('Insights opens as a pop-up from the top bar', async ({ page }) => {
  await openTab(page, 'Insights');
  const sheet = page.getByRole('dialog', { name: 'Insights' });
  await expect(sheet.getByRole('heading', { name: 'Your time multipliers' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Close insights' }).click();
  await expect(sheet).toHaveCount(0);
});
