import fc from 'fast-check';
import { bookmarks, normalize, reflow, splitToFit, spreadStart, withBlank } from '../../src/lib/journal';
import { exportData, hydrate, initialState, reducer } from '../../src/lib/state';
import type { JournalPage } from '../../src/lib/types';

/** Stand-in for the DOM measurement: a page holds at most `n` characters. */
const maxChars = (n: number) => (s: string) => s.length <= n;
const pages = (...texts: string[]): JournalPage[] => texts.map((text, i) => ({ id: `p${i}`, text }));
/** All the writing, ignoring where page breaks fell. */
const words = (ps: JournalPage[]) => ps.map((p) => p.text).join(' ').split(/\s+/).filter(Boolean);

describe('splitToFit', () => {
  it('keeps text that fits', () => {
    expect(splitToFit('short', maxChars(10))).toEqual({ head: 'short', tail: '', tailStart: 5 });
  });

  it('breaks between words, dropping the space at the break', () => {
    expect(splitToFit('one two three', maxChars(9))).toEqual({ head: 'one two', tail: 'three', tailStart: 8 });
  });

  it('breaks at a line break', () => {
    expect(splitToFit('Monday\nIt snowed today', maxChars(8))).toEqual({ head: 'Monday', tail: 'It snowed today', tailStart: 7 });
  });

  it('breaks inside a word only when one word is longer than a page', () => {
    expect(splitToFit('abcdefghij', maxChars(4))).toEqual({ head: 'abcd', tail: 'efghij', tailStart: 4 });
  });

  it('always makes progress, even if nothing fits', () => {
    expect(splitToFit('abc', () => false).head).toBe('a');
  });
});

describe('reflow', () => {
  it('moves overflow onto a new page', () => {
    const r = reflow(pages('aaa bbb ccc'), 0, maxChars(7));
    expect(r.pages.map((p) => p.text)).toEqual(['aaa bbb', 'ccc']);
  });

  it('puts carried text before the next page\'s writing, on its own line', () => {
    const r = reflow(pages('aaa bbb ccc', 'later'), 0, maxChars(9));
    expect(r.pages.map((p) => p.text)).toEqual(['aaa bbb', 'ccc\nlater']);
  });

  it('cascades through full pages', () => {
    const r = reflow(pages('aa bb cc dd', 'ee ff'), 0, maxChars(5));
    expect(r.pages.every((p) => p.text.length <= 5)).toBe(true);
    expect(words(r.pages)).toEqual(['aa', 'bb', 'cc', 'dd', 'ee', 'ff']);
  });

  it('follows the caret onto the next page when typing at the end', () => {
    const r = reflow(pages('aaa bbb ccc'), 0, maxChars(7), { page: 0, pos: 11 });
    expect(r.caret).toEqual({ page: 1, pos: 3 });
  });

  it('keeps the caret in place when editing earlier on the page', () => {
    const r = reflow(pages('aaa bbb ccc'), 0, maxChars(7), { page: 0, pos: 2 });
    expect(r.caret).toEqual({ page: 0, pos: 2 });
  });

  it('keeps bookmarks on their page', () => {
    const ps = pages('aaa bbb ccc', 'x');
    ps[1].bookmark = 'Later';
    const r = reflow(ps, 0, maxChars(7));
    expect(r.pages[1].bookmark).toBe('Later');
  });

  it('never loses or reorders writing, and every page fits (property)', () => {
    const text = fc.array(fc.oneof(fc.stringMatching(/^[a-z]{1,8}$/), fc.constant('\n')), { maxLength: 80 }).map((w) => w.join(' '));
    fc.assert(
      fc.property(fc.array(text, { minLength: 1, maxLength: 5 }), fc.integer({ min: 9, max: 40 }), (texts, size) => {
        const before = pages(...texts);
        const after = normalize(before, maxChars(size));
        expect(after.every((p) => p.text.length <= size)).toBe(true);
        expect(words(after)).toEqual(words(before));
      }),
      { numRuns: 300 },
    );
  });
});

describe('journal helpers', () => {
  it('lists bookmarks in book order', () => {
    const ps = pages('a', 'b', 'c');
    ps[2].bookmark = 'Third';
    ps[0].bookmark = 'First';
    expect(bookmarks(ps)).toEqual([{ index: 0, label: 'First' }, { index: 2, label: 'Third' }]);
  });

  it('always offers one blank page to write on next', () => {
    expect(withBlank([])).toHaveLength(1);
    expect(withBlank(pages('written'))).toHaveLength(2);
    expect(withBlank(pages('written', ''))).toHaveLength(2);
  });

  it('finds the start of a two-page spread', () => {
    expect(spreadStart(5, true)).toBe(4);
    expect(spreadStart(4, true)).toBe(4);
    expect(spreadStart(5, false)).toBe(5);
  });
});

describe('journal in app state', () => {
  it('is saved by the reducer, included in backups, and survives hydrate', () => {
    const s = reducer(initialState(), { type: 'setJournal', pages: [{ id: 'p1', text: 'Dear diary', bookmark: 'Start' }] });
    const restored = hydrate(JSON.parse(exportData(s)));
    expect(restored.journal).toEqual([{ id: 'p1', text: 'Dear diary', bookmark: 'Start' }]);
  });

  it('drops malformed pages and handles old data with no journal', () => {
    expect(hydrate({ ...initialState(), journal: [{ id: 'ok', text: 'fine' }, null, { text: 5 }] }).journal).toEqual([{ id: 'ok', text: 'fine' }]);
    const { journal: _omit, ...old } = initialState();
    expect(hydrate(old).journal).toEqual([]);
  });
});
