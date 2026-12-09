import researchDoc from '../../docs/RESEARCH.md?raw';
import { initialState, loadState, STORAGE_KEY, TOUR_BACKUP_KEY } from '../../src/lib/state';
import { FINDINGS, findingUrl, headingSlug, placePopup, TOUR_STEPS, tourState } from '../../src/lib/tour';

const NOW = new Date(2026, 11, 7, 9, 0);

const appSources = import.meta.glob<string>('../../src/**/*.tsx', { query: '?raw', import: 'default', eager: true });

describe('tour steps', () => {
  it('have unique ids and real text', () => {
    expect(new Set(TOUR_STEPS.map((s) => s.id)).size).toBe(TOUR_STEPS.length);
    for (const s of TOUR_STEPS) {
      expect(s.title.length).toBeGreaterThan(3);
      expect(s.body.length).toBeGreaterThan(20);
      // Popups stay short enough to read at a glance.
      expect(s.body.length + (s.why?.length ?? 0)).toBeLessThan(520);
    }
  });

  it('every highlight target exists as a data-tour attribute in the app', () => {
    const src = Object.values(appSources).join('\n');
    expect(src).toContain('data-tour=');
    const anchors = new Set([...src.matchAll(/data-tour=(?:"([\w-]+)"|\{[^}]*'([\w-]+)')/g)].map((m) => m[1] ?? m[2]));
    for (const s of TOUR_STEPS) if (s.target) expect(anchors, `missing data-tour="${s.target}"`).toContain(s.target);
  });

  it('covers every tab and full-screen view', () => {
    const views = new Set(TOUR_STEPS.map((s) => s.view));
    for (const v of ['today', 'tasks', 'new-task', 'week', 'review', 'focus', 'journal', 'insights', 'settings']) expect(views).toContain(v);
  });

  it('starts with a centered welcome and ends on the Tutorial button', () => {
    expect(TOUR_STEPS[0].target).toBeNull();
    expect(TOUR_STEPS.at(-1)!.target).toBe('tutorial-button');
  });

  it('only cites findings that exist, with headings matching docs/RESEARCH.md', () => {
    const doc = researchDoc;
    const headings = [...doc.matchAll(/^### (\d+)\. (.+)$/gm)].map((m) => [Number(m[1]), m[2]] as const);
    expect(headings.length).toBe(Object.keys(FINDINGS).length);
    for (const [n, h] of headings) expect(FINDINGS[n].heading).toBe(h);
    for (const s of TOUR_STEPS) for (const n of s.research ?? []) expect(FINDINGS[n], `finding ${n}`).toBeDefined();
  });

  it('builds GitHub heading anchors', () => {
    expect(headingSlug("3. Delay aversion: far-off rewards don't motivate")).toBe('3-delay-aversion-far-off-rewards-dont-motivate');
    expect(headingSlug('4. If-then plans (implementation intentions)')).toBe('4-if-then-plans-implementation-intentions');
    expect(findingUrl(1)).toMatch(/RESEARCH\.md#1-time-blindness-is-real-but-it-varies-by-person$/);
  });
});

describe('tour sample data', () => {
  it('has open tasks, history and inbox items so every screen has content', () => {
    const s = tourState(NOW, { apiKey: 'k', theme: 'dark' });
    expect(s.tasks.some((t) => !t.completedAt)).toBe(true);
    expect(s.sessions.length).toBeGreaterThan(5);
    expect(s.inbox.length).toBeGreaterThan(0);
    expect(s.busy.length).toBeGreaterThan(0);
    expect(s.settings.theme).toBe('dark');
    expect(s.settings.apiKey).toBe('k');
  });
});

describe('loadState with a tutorial backup', () => {
  it('prefers the backup, because the saved state is sample data from an unfinished tour', () => {
    const real = { ...initialState(), inbox: [{ id: 'i1', text: 'my real thought', at: NOW.toISOString() }] };
    const store = new Map<string, string>([
      [STORAGE_KEY, JSON.stringify(tourState(NOW, {}))],
      [TOUR_BACKUP_KEY, JSON.stringify(real)],
    ]);
    const s = loadState({ getItem: (k) => store.get(k) ?? null });
    expect(s.inbox.map((i) => i.text)).toEqual(['my real thought']);
    expect(s.tasks).toHaveLength(0);
  });
});

describe('placePopup', () => {
  const vp = { width: 400, height: 800 };
  const pop = { width: 300, height: 200 };

  it('centers when there is no target', () => {
    expect(placePopup(null, pop, vp)).toEqual({ top: 300, left: 50, side: 'center' });
  });

  it('goes below the target when it fits', () => {
    const p = placePopup({ top: 100, left: 50, width: 300, height: 100 }, pop, vp);
    expect(p).toMatchObject({ side: 'below', top: 212 });
  });

  it('goes above when there is no room below', () => {
    const p = placePopup({ top: 600, left: 50, width: 300, height: 100 }, pop, vp);
    expect(p).toMatchObject({ side: 'above', top: 388 });
  });

  it('pins to the bottom for a target taller than the screen allows', () => {
    const p = placePopup({ top: 50, left: 0, width: 400, height: 700 }, pop, vp);
    expect(p).toMatchObject({ side: 'bottom', top: 588 });
  });

  it('never leaves the screen horizontally', () => {
    expect(placePopup({ top: 100, left: 380, width: 20, height: 20 }, pop, vp).left).toBe(88);
    expect(placePopup({ top: 100, left: 0, width: 20, height: 20 }, pop, vp).left).toBe(12);
  });
});
