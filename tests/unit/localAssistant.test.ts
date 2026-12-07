import fc from 'fast-check';
import { applyFeedbackChanges, sanitizeBreakdown } from '../../src/lib/ai';
import {
  classify,
  findDays,
  findRange,
  LocalAssistant,
  localBreakdown,
  localFeedback,
  localUnstuck,
  parseClock,
  sizeHints,
} from '../../src/lib/localAssistant';
import { settings } from './fixtures';

const NOW = new Date(2026, 11, 7, 9);
const bd = (title: string, notes?: string, deadline?: Date) =>
  localBreakdown({ title, notes, now: NOW, focusBlockMin: 25, deadline: deadline?.toISOString() });
const fb = (feedback: string, s = settings()) => localFeedback({ feedback, settings: s, planSummary: '', now: NOW });
const apply = (feedback: string, s = settings()) => applyFeedbackChanges(s, fb(feedback, s).changes, () => 'id');

describe('classify', () => {
  it.each([
    ['Write a 5-page history essay', 'writing'],
    ['Study for organic chemistry midterm', 'study'],
    ['Calc final exam review', 'study'],
    ['Read chapters 5-6 for Psych', 'reading'],
    ['CS 310 final project: implement search API', 'coding'],
    ['Clean my apartment', 'chores'],
    ['Laundry and dishes', 'chores'],
    ['Email professor about extension', 'admin'],
    ['Fill out FAFSA', 'admin'],
    ['Plan birthday party', 'other'],
  ])('%s -> %s', (title, cat) => {
    expect(classify(title)).toBe(cat);
  });
});

describe('sizeHints', () => {
  it('reads pages, words, chapters, and lists', () => {
    expect(sizeHints('5-page essay').pages).toBe(5);
    expect(sizeHints('five page paper').pages).toBe(5);
    expect(sizeHints('reflection', '1,500 words').words).toBe(1500);
    expect(sizeHints('Read chapters 3-6').chapters).toEqual([3, 4, 5, 6]);
    expect(sizeHints('Read ch. 2, 4 and 7').chapters).toEqual([2, 4, 7]);
    expect(sizeHints('Read chapter 9').chapters).toEqual([9]);
    expect(sizeHints('Laundry, dishes and vacuum').items).toEqual(['Laundry', 'dishes', 'vacuum']);
  });
});

describe('localBreakdown', () => {
  it('scales an essay by length', () => {
    const short = bd('Write a 2-page reflection');
    const long = bd('Write a 10-page research paper');
    const total = (b: typeof short) => b.subtasks.reduce((a, s) => a + s.estimateMin, 0);
    expect(short.category).toBe('writing');
    expect(total(long)).toBeGreaterThan(total(short) + 120);
    expect(long.subtasks.some((s) => /body section 1 of/.test(s.title))).toBe(true);
    expect(long.energy).toBe('high');
  });

  it('makes one step per chapter for reading and groups chapters for studying', () => {
    expect(bd('Read chapters 5-7').subtasks.filter((s) => /^Read chapter/.test(s.title))).toHaveLength(3);
    expect(bd('Study for exam on chapters 1-6').subtasks.filter((s) => /^Review chapters/.test(s.title))).toHaveLength(3);
  });

  it('turns a list of chores into one step each', () => {
    const b = bd('Laundry, dishes and take out trash');
    expect(b.subtasks.map((s) => s.title)).toEqual(['Laundry', 'Dishes', 'Take out trash']);
    expect(b.energy).toBe('low');
  });

  it('always gives a first step and well-formed if-then plans', () => {
    const b = bd('Write essay');
    expect(b.firstStep).toContain('Write essay');
    for (const p of b.ifThenOptions) expect(p).toMatch(/^If .+, then I will .+\.$/);
  });

  it('mentions a close deadline', () => {
    expect(bd('Essay', undefined, new Date(2026, 11, 8, 9)).encouragement).toMatch(/deadline is close/);
  });

  it('returns already-sanitized output for any input (property)', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), fc.string({ maxLength: 200 }), (title, notes) => {
        const b = localBreakdown({ title, notes, now: NOW, focusBlockMin: 25 });
        expect(sanitizeBreakdown(b)).toEqual(b);
        expect(b.subtasks.length).toBeGreaterThanOrEqual(1);
        expect(b.subtasks.length).toBeLessThanOrEqual(10);
        expect(b.firstStep.length).toBeGreaterThan(0);
      }),
    );
  });
});

describe('localUnstuck', () => {
  const u = (feeling: string) => localUnstuck({ taskTitle: 'Essay', subtaskTitle: 'Draft intro', firstStep: 'Open the doc', feeling });
  it('matches what is in the way', () => {
    expect(u("I'm so overwhelmed").tinyStep).toMatch(/very next action/);
    expect(u("I don't know where to start").tinyStep).toMatch(/what you already know/);
    expect(u('this is boring').tinyStep).toMatch(/music/);
    expect(u('too tired').tinyStep).toMatch(/water/);
    expect(u('keep checking my phone').tinyStep).toMatch(/another room/);
    expect(u("it won't be good enough").suggestedMinutes).toBe(10);
    expect(u('').tinyStep).toBe("Open the doc. That's it for now.");
  });
});

describe('time parsing', () => {
  it('parses clock times with sensible am/pm guesses', () => {
    expect(parseClock('5', undefined, 'pm')).toBe('17:00');
    expect(parseClock('5')).toBe('17:00');
    expect(parseClock('9')).toBe('09:00');
    expect(parseClock('12', undefined, 'am')).toBe('00:00');
    expect(parseClock('10', '30', 'p.m.')).toBe('22:30');
    expect(parseClock('25')).toBeNull();
  });
  it('finds ranges and days', () => {
    expect(findRange('after 5pm')).toMatchObject({ start: '17:00', end: '23:59' });
    expect(findRange('before 10')).toMatchObject({ start: '00:00', end: '10:00' });
    expect(findRange('between 2 and 4pm')).toMatchObject({ start: '14:00', end: '16:00' });
    expect(findRange('friday evenings')).toMatchObject({ start: '17:00' });
    expect(findRange('friday')).toBeNull();
    expect(findDays('weekends and wednesday')).toEqual([0, 3, 6]);
    expect(findDays('tues and thurs')).toEqual([2, 4]);
  });
});

describe('localFeedback', () => {
  it('"never schedule work on Friday after 5pm" -> one Friday 17:00 window, nothing else', () => {
    const s = apply('Please never schedule work on Friday after 5pm');
    expect(s.blockedWindows).toHaveLength(1);
    expect(s.blockedWindows[0]).toMatchObject({ day: 5, start: '17:00', end: '23:59' });
    expect(s.maxFocusMinPerDay).toBe(settings().maxFocusMinPerDay);
  });

  it('a day with no time blocks the whole day; weekends block two days', () => {
    expect(apply('Keep Sundays free').blockedWindows[0]).toMatchObject({ day: 0, start: '00:00', end: '23:59' });
    expect(apply('no work on weekends').blockedWindows.map((w) => w.day)).toEqual([0, 6]);
  });

  it('a time with no day changes the daily work window', () => {
    expect(apply('no work after 9pm').workEnd).toBe('21:00');
    expect(apply("don't schedule anything before 10am").workStart).toBe('10:00');
    expect(apply('start work at 11').workStart).toBe('11:00');
  });

  it('adjusts load, block length, breaks, and movement', () => {
    expect(apply('My days feel way too packed').maxFocusMinPerDay).toBeLessThan(settings().maxFocusMinPerDay);
    expect(apply("I'm falling behind").maxFocusMinPerDay).toBeGreaterThan(settings().maxFocusMinPerDay);
    expect(apply('I focus better in 40 minute blocks').focusBlockMin).toBe(40);
    expect(apply('shorter sessions please').focusBlockMin).toBe(15);
    expect(apply('10 minute breaks').breakMin).toBe(10);
    expect(apply('skip the exercise blocks').includeMovement).toBe(false);
  });

  it('handles several requests in one message', () => {
    const s = apply('Keep Friday evenings free. Also 40 minute blocks.');
    expect(s.blockedWindows).toHaveLength(1);
    expect(s.focusBlockMin).toBe(40);
  });

  it('removes existing no-work times', () => {
    const s0 = apply('Keep Friday evenings free');
    expect(apply('remove the Friday one', s0).blockedWindows).toEqual([]);
    expect(apply('clear all no-work times', s0).blockedWindows).toEqual([]);
  });

  it('says so when it does not understand, and changes nothing', () => {
    const r = fb('purple monkey dishwasher');
    expect(r.reply).toMatch(/couldn't turn that/);
    expect(applyFeedbackChanges(settings(), r.changes, () => 'x')).toEqual(settings());
  });

  it('never produces settings out of range (property)', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 120 }), (text) => {
        const s = apply(text);
        expect(s.maxFocusMinPerDay).toBeGreaterThanOrEqual(60);
        expect(s.focusBlockMin).toBeGreaterThanOrEqual(10);
        expect(s.focusBlockMin).toBeLessThanOrEqual(90);
        for (const w of s.blockedWindows) expect(w.start < w.end).toBe(true);
      }),
    );
  });
});

describe('LocalAssistant', () => {
  it('implements the Assistant interface without network access', async () => {
    const a = new LocalAssistant();
    expect((await a.breakDown({ title: 'Read chapter 3', now: NOW, focusBlockMin: 25 })).category).toBe('reading');
    expect((await a.getUnstuck({ taskTitle: 'a', subtaskTitle: 'b', firstStep: 'c', feeling: '' })).suggestedMinutes).toBe(5);
    expect((await a.interpretFeedback({ feedback: 'too packed', settings: settings(), planSummary: '', now: NOW })).reply).toMatch(/^Done/);
  });
});
