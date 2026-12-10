import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/App';
import type { Assistant } from '../../src/lib/ai';
import { demoState } from '../../src/lib/demo';
import { initialState, TOUR_BACKUP_KEY } from '../../src/lib/state';
import { TOUR_STEPS } from '../../src/lib/tour';
import type { AppState } from '../../src/lib/types';
import { planSummary } from '../../src/screens/Week';
import { StoreProvider } from '../../src/store';
import { sub, task } from './fixtures';

const NOW = new Date(2026, 11, 7, 8, 0);

const fakeAssistant: Assistant = {
  breakDown: async () => ({
    category: 'study', energy: 'medium', subtasks: [{ title: 'Read notes', estimateMin: 20 }, { title: 'Do practice set', estimateMin: 40 }],
    firstStep: 'Open the notes', ifThenOptions: ['If I get bored, then I will stand up and keep reading.'], encouragement: 'Small and doable.',
  }),
  getUnstuck: async () => ({ tinyStep: 'Read one line', reframe: 'Five minutes is plenty.', suggestedMinutes: 5 }),
  interpretFeedback: async () => ({
    reply: 'Shorter days from now on.',
    changes: { maxFocusMinPerDay: 120, maxPerTaskPerDay: null, focusBlockMin: null, breakMin: null, workStart: null, workEnd: null, includeMovement: null, addBlockedWindows: [], removeBlockedWindowLabels: [] },
  }),
};

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: () => null, get length() { return m.size; } };
}

function renderApp(state: AppState, now = () => NOW) {
  return render(
    <StoreProvider initial={state} assistantFactory={() => fakeAssistant} now={now} storage={memoryStorage()}>
      <App />
    </StoreProvider>,
  );
}

const gear = () => within(screen.getByRole('banner')).getByRole('button', { name: 'Settings' });
const tab = (name: string) => within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name });

describe('App with demo data', () => {
  it('shows the next focus block with its first step on Today', () => {
    renderApp(demoState(NOW));
    const card = screen.getByTestId('now-card');
    expect(card).toHaveTextContent('First step:');
    expect(within(card).getByRole('button', { name: /^Start / })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Rest of today' })).toBeInTheDocument();
  });

  it('shows learned multipliers and the backtest on Insights', async () => {
    renderApp(demoState(NOW));
    await userEvent.click(screen.getByRole('button', { name: 'Insights' }));
    expect(screen.getByTestId('factor-writing').textContent).toMatch(/×1\.[3-9]/);
    expect(screen.getByTestId('corrected-error')).toBeInTheDocument();
  });

  it('shows seven days and busy events on Week, and applies feedback', async () => {
    renderApp(demoState(NOW));
    await userEvent.click(tab('Week'));
    expect(screen.getAllByTestId('day')).toHaveLength(7);
    expect(screen.getAllByText('CS 310 lecture').length).toBeGreaterThan(0);
    await userEvent.type(screen.getByLabelText('Schedule feedback'), 'Days are too long');
    await userEvent.click(screen.getByRole('button', { name: 'Update my plan' }));
    expect(await screen.findByText('Shorter days from now on.')).toBeInTheDocument();
    await userEvent.click(gear());
    expect(screen.getByLabelText('Max focus per day (min)')).toHaveValue(120);
  });

  it('has four bottom tabs; Settings opens from the gear in the top bar', async () => {
    renderApp(demoState(NOW));
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('button').map((b) => b.textContent)).toEqual(['Today', 'Tasks', 'Week', 'Journal']);
    await userEvent.click(gear());
    expect(screen.getByRole('heading', { name: 'Settings', level: 1 })).toBeInTheDocument();
    expect(gear()).toHaveAttribute('aria-current', 'page');
    await userEvent.click(tab('Today'));
    expect(gear()).not.toHaveAttribute('aria-current');
  });

  it('applies the Motion setting to the page', async () => {
    renderApp(demoState(NOW));
    await userEvent.click(gear());
    await userEvent.selectOptions(screen.getByLabelText('Motion'), 'reduce');
    expect(document.documentElement.dataset.motion).toBe('reduce');
    await userEvent.selectOptions(screen.getByLabelText('Motion'), 'system');
    expect(document.documentElement.dataset.motion).toBeUndefined();
  });
});

describe('Tasks flow', () => {
  it('uses the assistant to fill in steps, then saves', async () => {
    renderApp(initialState());
    await userEvent.click(screen.getByRole('button', { name: 'Add a task' }));
    await userEvent.type(screen.getByLabelText('What do you need to do?'), 'Quiz prep');
    await userEvent.click(screen.getByRole('button', { name: 'Break it down for me' }));
    expect(await screen.findByDisplayValue('Read notes')).toBeInTheDocument();
    expect(screen.getByText('Small and doable.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save task' }));
    expect(screen.getByRole('heading', { name: 'Quiz prep' })).toBeInTheDocument();
    expect(screen.getByText('Do practice set')).toBeInTheDocument();
  });

  it('warns kindly when work does not fit before a deadline', async () => {
    const s = initialState();
    s.tasks = [task('Huge thing', [sub('Everything', 900)], { deadline: new Date(2026, 11, 7, 14).toISOString() })];
    renderApp(s);
    await userEvent.click(tab('Week'));
    expect(screen.getByRole('heading', { name: "Some work didn't fit" })).toBeInTheDocument();
    expect(screen.getByText(/not a you problem/)).toBeInTheDocument();
  });
});

describe('Focus mode', () => {
  it('counts down, logs the session, and shows signed feedback', async () => {
    let t = NOW.getTime();
    const s = initialState();
    s.tasks = [task('Essay', [sub('Outline', 20)], { category: 'writing' })];
    renderApp(s, () => new Date(t));
    await userEvent.click(tab('Tasks'));
    await userEvent.click(screen.getByRole('button', { name: 'Focus now' }));
    expect(screen.getByTestId('clock')).toHaveTextContent('25:00');
    t += 30 * 60_000; // 30 minutes pass
    await act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
    expect(screen.getByText(/Time's up/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Finished this step' }));
    expect(screen.getByTestId('error-pct')).toHaveTextContent('+50%');
  });

  it('offers a smaller first step when stuck', async () => {
    const s = initialState();
    s.tasks = [task('Essay', [sub('Outline', 20)])];
    renderApp(s);
    await userEvent.click(tab('Tasks'));
    await userEvent.click(screen.getByRole('button', { name: 'Focus now' }));
    await userEvent.click(screen.getByRole('button', { name: "I'm stuck" }));
    await userEvent.click(screen.getByRole('button', { name: 'Help me start' }));
    expect(await screen.findByText('Read one line')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Restart with 5 min' }));
    expect(screen.getByTestId('clock')).toHaveTextContent('5:00');
  });
});

describe('planSummary', () => {
  it('describes the plan for the feedback prompt', () => {
    expect(planSummary(null)).toBe('(no plan)');
    const text = planSummary({ generatedAt: '', horizonStart: '', horizonEnd: '', blocks: [{ id: 'a', kind: 'focus', start: NOW.toISOString(), end: new Date(NOW.getTime() + 25 * 60_000).toISOString(), title: 'Essay' }, { id: 'b', kind: 'break', start: '', end: '', title: 'Break' }], unscheduled: [{ taskId: 't', subtaskId: 's', title: 'Big', minutes: 30, reason: 'no-time-in-horizon' }] });
    expect(text).toContain('focus: Essay');
    expect(text).not.toContain('Break');
    expect(text).toContain('Did not fit: Big');
  });
});

describe('Quick capture and inbox', () => {
  it('captures a thought from any tab and turns it into a task', async () => {
    renderApp(demoState(NOW));
    await userEvent.click(screen.getByRole('button', { name: 'Quick capture' }));
    await userEvent.type(screen.getByLabelText('Capture a thought'), 'Email the TA{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('Saved to inbox.');

    await userEvent.click(tab('Tasks'));
    const inbox = screen.getByRole('heading', { name: /Inbox/ }).closest('.card') as HTMLElement;
    expect(within(inbox).getByText('Email the TA')).toBeInTheDocument();
    await userEvent.click(within(inbox).getByRole('button', { name: 'Make it a task' }));
    expect(screen.getByLabelText('What do you need to do?')).toHaveValue('Email the TA');
    await userEvent.click(screen.getByRole('button', { name: 'Break it down for me' }));
    await screen.findByText('Small and doable.');
    await userEvent.click(screen.getByRole('button', { name: 'Save task' }));
    expect(screen.queryByRole('heading', { name: /Inbox/ })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Email the TA' })).toBeInTheDocument();
  });

  it('lets you park a thought without leaving focus mode', async () => {
    renderApp(demoState(NOW));
    await userEvent.click(within(screen.getByTestId('now-card')).getByRole('button', { name: /^Start/ }));
    await userEvent.click(screen.getByText('Distracting thought? Park it'));
    await userEvent.type(screen.getByLabelText('Park a thought'), 'Buy printer ink{Enter}');
    expect(screen.getByText('Saved to inbox.')).toBeInTheDocument();
    expect(screen.getByTestId('clock')).toBeInTheDocument(); // still focusing
  });
});

describe('Weekly review', () => {
  it('walks through wins, loose ends, inbox, and next week, then stops nagging', async () => {
    const s = demoState(NOW);
    s.inbox = [{ id: 'i1', text: 'Plan spring schedule', at: NOW.toISOString() }];
    const missed = task('Lab report', [sub('Write it', 30)], { deadline: new Date(2026, 11, 5).toISOString() });
    s.tasks = [...s.tasks, missed];
    renderApp(s);

    await userEvent.click(within(screen.getByTestId('review-banner')).getByRole('button', { name: 'Start review' }));
    expect(screen.getByTestId('win-message').textContent).toMatch(/finished|focus|quiet/);

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    const loose = screen.getAllByTestId('loose-end').find((el) => el.textContent?.includes('Lab report'))!;
    expect(loose).toHaveTextContent('The deadline has passed.');
    await userEvent.click(within(loose).getByRole('button', { name: 'Move deadline' }));
    expect(loose).toHaveTextContent(/New deadline/);

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add as task' }));
    expect(await screen.findByText('Inbox is empty. Nice.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('img', { name: 'Planned focus per day' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start the week' }));

    expect(screen.queryByTestId('review-banner')).not.toBeInTheDocument();
    await userEvent.click(tab('Tasks'));
    expect(screen.getByRole('heading', { name: 'Plan spring schedule' })).toBeInTheDocument();
  });
});

describe('Week grid and appearance', () => {
  it('shows a calendar grid by default with a now line, and can switch to a list', async () => {
    localStorage.removeItem('momentum.weekView');
    renderApp(demoState(NOW));
    await userEvent.click(tab('Week'));
    const cols = screen.getAllByTestId('day');
    expect(cols).toHaveLength(7);
    expect(cols[0].classList.contains('wgrid-col')).toBe(true);
    expect(within(cols[0]).getByLabelText(/^Now,/)).toBeInTheDocument();
    expect(cols.some((c) => c.querySelector('.gblock.kind-focus'))).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'List' }));
    expect(screen.getAllByTestId('day')[0].classList.contains('wgrid-col')).toBe(false);
    expect(localStorage.getItem('momentum.weekView')).toBe('list');
    localStorage.removeItem('momentum.weekView');
  });

  it('cycles the theme from the top bar and applies it to the page', async () => {
    renderApp(demoState(NOW));
    const btn = () => screen.getByRole('button', { name: /^Theme:/ });
    expect(document.documentElement.dataset.theme).toBeUndefined();
    await userEvent.click(btn());
    expect(document.documentElement.dataset.theme).toBe('light');
    await userEvent.click(btn());
    expect(document.documentElement.dataset.theme).toBe('dark');
    await userEvent.click(btn());
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('draws the estimate-accuracy trend chart from demo history', async () => {
    renderApp(demoState(NOW));
    await userEvent.click(screen.getByRole('button', { name: 'Insights' }));
    expect(screen.getByTestId('trend-chart')).toHaveAccessibleName(/raw guesses \d+%, after correction \d+%/);
  });
});

describe('Guided tutorial', () => {
  const realState = (): AppState => ({
    ...initialState(),
    tasks: [task('My real task', [sub('My real step', 30)])],
  });

  it('walks every step on sample data, then restores the real data', async () => {
    const storage = memoryStorage();
    render(
      <StoreProvider initial={realState()} assistantFactory={() => fakeAssistant} now={() => NOW} storage={storage}>
        <App />
      </StoreProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Tutorial/ }));
    const dialog = () => within(screen.getByTestId('tour')).getByRole('dialog');
    expect(dialog()).toHaveAccessibleName(TOUR_STEPS[0].title);
    expect(storage.getItem(TOUR_BACKUP_KEY)).toContain('My real task');

    for (let i = 0; i < TOUR_STEPS.length; i++) {
      const step = TOUR_STEPS[i];
      expect(dialog()).toHaveAccessibleName(step.title);
      expect(dialog()).toHaveTextContent(`${i + 1} of ${TOUR_STEPS.length}`);
      // The tour switched to the right screen, with sample data in it.
      if (step.target) expect(document.querySelector(`[data-tour="${step.target}"]`), step.id).not.toBeNull();
      for (const n of step.research ?? []) expect(within(dialog()).getByRole('link', { name: new RegExp(`finding ${n}:`) })).toHaveAttribute('href', expect.stringContaining('RESEARCH.md#'));
      await userEvent.click(within(dialog()).getByRole('button', { name: i === TOUR_STEPS.length - 1 ? 'Finish' : 'Next' }));
    }

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(storage.getItem(TOUR_BACKUP_KEY)).toBeNull();
    expect(screen.getByTestId('now-card')).toHaveTextContent('My real step');
    await userEvent.click(tab('Tasks'));
    expect(screen.getByRole('heading', { name: 'My real task' })).toBeInTheDocument();
    expect(screen.queryByText('CS 310 project milestone')).toBeNull();
  });

  it('Back, Escape and Skip work, and the app behind the tour is inert', async () => {
    renderApp(realState());
    await userEvent.click(screen.getByRole('button', { name: /Tutorial/ }));
    expect(document.querySelector('.app')).toHaveAttribute('inert');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByRole('dialog')).toHaveAccessibleName(TOUR_STEPS[2].title);
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName(TOUR_STEPS[1].title);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('.app')).not.toHaveAttribute('inert');

    await userEvent.click(screen.getByRole('button', { name: /Tutorial/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Skip tour' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('now-card')).toHaveTextContent('My real step');
  });

  it('offers the tour once on first launch', async () => {
    localStorage.removeItem('momentum.tourOffered');
    const { unmount } = renderApp(initialState());
    const offer = screen.getByRole('region', { name: 'Tour offer' });
    await userEvent.click(within(offer).getByRole('button', { name: 'No thanks' }));
    expect(screen.queryByRole('region', { name: 'Tour offer' })).toBeNull();
    unmount();
    renderApp(initialState());
    expect(screen.queryByRole('region', { name: 'Tour offer' })).toBeNull();
    localStorage.removeItem('momentum.tourOffered');
  });
});

describe('Journal', () => {
  it('replaces the Insights tab; Insights opens as a pop-up from the top bar', async () => {
    renderApp(demoState(NOW));
    expect(within(screen.getByRole('navigation', { name: 'Main' })).queryByRole('button', { name: 'Insights' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Insights' }));
    const sheet = screen.getByRole('dialog', { name: 'Insights' });
    expect(within(sheet).getByTestId('factor-writing')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Insights' })).toBeNull();
  });

  it('writes on pages, bookmarks one, and jumps back to it from the list', async () => {
    localStorage.removeItem('momentum.journalPage');
    renderApp(initialState());
    await userEvent.click(tab('Journal'));
    await userEvent.type(screen.getByLabelText('Journal page 1'), 'December 7{Enter}A quiet morning.');
    expect(screen.getByLabelText('Journal page 1')).toHaveValue('December 7\nA quiet morning.');

    await userEvent.click(screen.getByRole('button', { name: 'Bookmark page 1' }));
    await userEvent.type(screen.getByLabelText('What is this page about?'), 'Quiet mornings{Enter}');
    expect(screen.getByRole('button', { name: /^Bookmark: Quiet mornings/ })).toBeInTheDocument();

    // Turn to page 2 (one page at a time at this screen size) and write there.
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await userEvent.type(screen.getByLabelText('Journal page 2'), 'Second page');
    expect(screen.queryByLabelText('Journal page 1')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: /Bookmarks \(1\)/ }));
    await userEvent.click(screen.getByRole('button', { name: /Quiet mornings/ }));
    expect(screen.getByLabelText('Journal page 1')).toHaveValue('December 7\nA quiet morning.');
    localStorage.removeItem('momentum.journalPage');
  });
});
