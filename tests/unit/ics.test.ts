import fc from 'fast-check';
import { exportIcs, expand, fold, importIcs, parseEvents, parseIcsDate, unfold } from '../../src/lib/ics';
import type { PlanBlock } from '../../src/lib/types';

const wrap = (body: string) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${body}\r\nEND:VCALENDAR\r\n`;
const from = new Date(2026, 11, 7);
const to = new Date(2026, 11, 14);

describe('parseIcsDate', () => {
  it('parses UTC, floating, and all-day dates', () => {
    expect(parseIcsDate('20261207T150000Z').date.toISOString()).toBe('2026-12-07T15:00:00.000Z');
    expect(parseIcsDate('20261207T100000').date.getHours()).toBe(10);
    expect(parseIcsDate('20261207')).toMatchObject({ allDay: true });
    expect(() => parseIcsDate('nope')).toThrow();
  });
});

describe('importIcs', () => {
  it('reads a simple event with folded summary and escapes', () => {
    const text = wrap('BEGIN:VEVENT\r\nUID:1\r\nDTSTART:20261208T150000Z\r\nDTEND:20261208T161500Z\r\nSUMMARY:CS 101\\, Lab\r\n  section 2\r\nEND:VEVENT');
    const ev = importIcs(text, from, to);
    expect(ev).toHaveLength(1);
    expect(ev[0].title).toBe('CS 101, Lab section 2');
    expect(ev[0].start).toBe('2026-12-08T15:00:00.000Z');
    expect(ev[0].end).toBe('2026-12-08T16:15:00.000Z');
  });

  it('expands weekly classes with BYDAY inside the window only', () => {
    const text = wrap('BEGIN:VEVENT\r\nUID:c\r\nDTSTART;TZID=America/Indiana/Indianapolis:20260901T093000\r\nDTEND;TZID=America/Indiana/Indianapolis:20260901T104500\r\nRRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20261212T000000Z\r\nSUMMARY:Algorithms\r\nEND:VEVENT');
    const ev = importIcs(text, from, to);
    expect(ev.map((e) => new Date(e.start).getDate())).toEqual([8, 10]);
    expect(new Date(ev[0].start).getHours()).toBe(9);
    expect(new Date(ev[0].start).getMinutes()).toBe(30);
  });

  it('honors COUNT, INTERVAL, and EXDATE', () => {
    const daily = wrap('BEGIN:VEVENT\r\nUID:d\r\nDTSTART:20261207T120000\r\nDURATION:PT30M\r\nRRULE:FREQ=DAILY;INTERVAL=2;COUNT=3\r\nEXDATE:20261209T120000\r\nEND:VEVENT');
    expect(importIcs(daily, from, to).map((e) => new Date(e.start).getDate())).toEqual([7, 11]);
    const biweekly = wrap('BEGIN:VEVENT\r\nUID:w\r\nDTSTART:20261130T120000\r\nDTEND:20261130T130000\r\nRRULE:FREQ=WEEKLY;INTERVAL=2\r\nEND:VEVENT');
    expect(importIcs(biweekly, new Date(2026, 10, 29), new Date(2026, 11, 28)).map((e) => new Date(e.start).getDate())).toEqual([30, 14]);
  });

  it('skips all-day and cancelled events', () => {
    const text = wrap('BEGIN:VEVENT\r\nUID:a\r\nDTSTART;VALUE=DATE:20261208\r\nSUMMARY:Holiday\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:b\r\nDTSTART:20261208T150000Z\r\nDTEND:20261208T160000Z\r\nSTATUS:CANCELLED\r\nEND:VEVENT');
    expect(importIcs(text, from, to)).toEqual([]);
  });

  it('ignores garbage outside events', () => {
    expect(importIcs('hello\nworld', from, to)).toEqual([]);
  });

  it('includes an event that started before the window but overlaps it', () => {
    const text = wrap('BEGIN:VEVENT\r\nUID:o\r\nDTSTART:20261206T230000\r\nDTEND:20261207T010000\r\nEND:VEVENT');
    expect(importIcs(text, from, to)).toHaveLength(1);
  });
});

describe('exportIcs', () => {
  const blocks: PlanBlock[] = [
    { id: 'b1', kind: 'focus', start: '2026-12-08T15:00:00.000Z', end: '2026-12-08T15:25:00.000Z', title: 'Essay; draft, intro' },
    { id: 'b2', kind: 'break', start: '2026-12-08T15:25:00.000Z', end: '2026-12-08T15:30:00.000Z', title: 'Break' },
  ];

  it('writes valid VEVENTs in UTC and skips breaks', () => {
    const out = exportIcs(blocks, new Date('2026-12-07T00:00:00Z'));
    expect(out).toContain('DTSTART:20261208T150000Z');
    expect(out).toContain('SUMMARY:Essay\\; draft\\, intro');
    expect(out.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(out.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('round-trips through import (property)', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            startMin: fc.integer({ min: 0, max: 6 * 24 * 60 }),
            len: fc.integer({ min: 5, max: 180 }),
            title: fc.string({ maxLength: 120 }).filter((s) => !/[\r\n]/.test(s)),
          }),
          { maxLength: 15 },
        ),
        (items) => {
          const bs: PlanBlock[] = items.map((it, i) => {
            const s = new Date(from.getTime() + it.startMin * 60_000);
            return { id: `x${i}`, kind: 'focus', start: s.toISOString(), end: new Date(s.getTime() + it.len * 60_000).toISOString(), title: it.title };
          });
          const back = importIcs(exportIcs(bs), from, to);
          expect(back.map((b) => [b.start, b.end]).sort()).toEqual(bs.map((b) => [b.start, b.end]).sort());
          expect(back.map((b) => b.title).sort()).toEqual(bs.map((b) => b.title || '').sort());
        },
      ),
    );
  });
});

describe('fold/unfold', () => {
  it('folds long lines and unfolds them back', () => {
    const long = 'SUMMARY:' + 'x'.repeat(200);
    const folded = fold(long);
    expect(folded.split('\r\n').every((l) => l.length <= 75)).toBe(true);
    expect(unfold(folded)).toEqual([long]);
  });
});

describe('expand', () => {
  it('keeps only the first occurrence for unsupported frequencies', () => {
    const [ev] = parseEvents(wrap('BEGIN:VEVENT\r\nUID:m\r\nDTSTART:20261208T120000\r\nDTEND:20261208T130000\r\nRRULE:FREQ=MONTHLY\r\nEND:VEVENT'));
    expect(expand(ev, from, new Date(2027, 5, 1))).toHaveLength(1);
  });
});
