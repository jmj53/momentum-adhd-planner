import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/App';
import type { Assistant } from '../../src/lib/ai';
import { demoState } from '../../src/lib/demo';
import { initialState } from '../../src/lib/state';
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
    await userEvent.click(tab('Insights'));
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
    await userEvent.click(tab('Settings'));
    expect(screen.getByLabelText('Max focus per day (min)')).toHaveValue(120);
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
