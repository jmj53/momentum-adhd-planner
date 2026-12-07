// Minimal iCalendar (RFC 5545) import/export.
//
// Import: reads VEVENTs from an .ics file exported by Google Calendar, Outlook,
// or Apple Calendar and expands simple recurrence (DAILY/WEEKLY with INTERVAL,
// BYDAY, COUNT, UNTIL, EXDATE) into busy intervals inside a time window.
// All-day events are ignored because they rarely block specific hours.
// TZID times are treated as local wall-clock time (fine for a single-timezone user).
//
// Export: writes plan blocks as VEVENTs in UTC so any calendar can import them.

import { DAY } from './time';
import type { BusyEvent, PlanBlock } from './types';

interface RawEvent {
  uid: string;
  summary: string;
  start: Date;
  end: Date;
  allDay: boolean;
  rrule?: Record<string, string>;
  exdates: number[];
  status?: string;
}

/** Undo RFC 5545 line folding (CRLF followed by a space or tab). */
export function unfold(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}

export function parseIcsDate(value: string): { date: Date; allDay: boolean } {
  const v = value.trim();
  let m = /^(\d{4})(\d{2})(\d{2})$/.exec(v);
  if (m) return { date: new Date(+m[1], +m[2] - 1, +m[3]), allDay: true };
  m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(v);
  if (!m) throw new Error(`Unsupported date "${value}"`);
  const [, y, mo, d, h, mi, s, z] = m;
  const date = z
    ? new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s))
    : new Date(+y, +mo - 1, +d, +h, +mi, +s);
  return { date, allDay: false };
}

function parseDuration(v: string): number {
  const m = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim());
  if (!m) return 0;
  const [, w, d, h, mi, s] = m.map((x) => Number(x ?? 0));
  return ((((w * 7 + d) * 24 + h) * 60 + mi) * 60 + s) * 1000;
}

function unescapeText(v: string): string {
  // Single pass, so an escaped backslash followed by "n" is not read as a newline.
  return v.replace(/\\([\\;,nN])/g, (_m, c: string) => (c === 'n' || c === 'N' ? ' ' : c));
}

export function parseEvents(text: string): RawEvent[] {
  const lines = unfold(text);
  const events: RawEvent[] = [];
  let cur: Partial<RawEvent> & { durationMs?: number } | null = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      cur = { exdates: [], summary: '(busy)' };
      continue;
    }
    if (line === 'END:VEVENT') {
      if (cur?.start) {
        const end = cur.end ?? new Date(cur.start.getTime() + (cur.durationMs ?? (cur.allDay ? DAY : 0)));
        events.push({
          uid: cur.uid ?? `ev${events.length}`,
          summary: cur.summary ?? '(busy)',
          start: cur.start,
          end,
          allDay: !!cur.allDay,
          rrule: cur.rrule,
          exdates: cur.exdates ?? [],
          status: cur.status,
        });
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const head = line.slice(0, idx);
    const value = line.slice(idx + 1);
    const name = head.split(';')[0].toUpperCase();
    switch (name) {
      case 'UID':
        cur.uid = value;
        break;
      case 'SUMMARY':
        cur.summary = unescapeText(value);
        break;
      case 'STATUS':
        cur.status = value.toUpperCase();
        break;
      case 'DTSTART': {
        const p = parseIcsDate(value);
        cur.start = p.date;
        cur.allDay = p.allDay;
        break;
      }
      case 'DTEND':
        cur.end = parseIcsDate(value).date;
        break;
      case 'DURATION':
        cur.durationMs = parseDuration(value);
        break;
      case 'RRULE':
        cur.rrule = Object.fromEntries(value.split(';').map((kv) => kv.split('=') as [string, string]));
        break;
      case 'EXDATE':
        for (const v of value.split(',')) cur.exdates!.push(parseIcsDate(v).date.getTime());
        break;
    }
  }
  return events;
}

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** Expand an event into occurrences that overlap [from, to). */
export function expand(ev: RawEvent, from: Date, to: Date): { start: Date; end: Date }[] {
  const dur = ev.end.getTime() - ev.start.getTime();
  const out: { start: Date; end: Date }[] = [];
  const push = (s: Date) => {
    if (ev.exdates.includes(s.getTime())) return;
    const e = new Date(s.getTime() + dur);
    if (e > from && s < to) out.push({ start: s, end: e });
  };
  if (!ev.rrule) {
    push(ev.start);
    return out;
  }
  const freq = ev.rrule.FREQ;
  const interval = Math.max(1, Number(ev.rrule.INTERVAL ?? 1));
  const count = ev.rrule.COUNT ? Number(ev.rrule.COUNT) : Infinity;
  const until = ev.rrule.UNTIL ? parseIcsDate(ev.rrule.UNTIL).date : null;
  if (freq !== 'DAILY' && freq !== 'WEEKLY') {
    push(ev.start); // unsupported frequency: keep the first occurrence only
    return out;
  }
  const byDay = freq === 'WEEKLY' && ev.rrule.BYDAY
    ? ev.rrule.BYDAY.split(',').map((d) => DAY_CODES.indexOf(d.slice(-2))).filter((d) => d >= 0)
    : [ev.start.getDay()];
  let produced = 0;
  // Walk day by day from the series start; stop at the window end, UNTIL, or COUNT.
  for (let i = 0; i < 3660 && produced < count; i++) {
    const s = new Date(ev.start);
    s.setDate(s.getDate() + i);
    if (s >= to) break;
    if (until && s > until) break;
    let matches: boolean;
    if (freq === 'DAILY') {
      matches = i % interval === 0;
    } else {
      // Weeks counted from the week (Sunday-based) containing DTSTART.
      const weekIdx = Math.floor((i + ev.start.getDay()) / 7);
      matches = weekIdx % interval === 0 && byDay.includes(s.getDay());
    }
    if (!matches) continue;
    produced++;
    push(s);
  }
  return out;
}

/** Import busy events from .ics text within [from, to). */
export function importIcs(text: string, from: Date, to: Date): BusyEvent[] {
  const busy: BusyEvent[] = [];
  for (const ev of parseEvents(text)) {
    if (ev.allDay || ev.status === 'CANCELLED') continue;
    for (const occ of expand(ev, from, to)) {
      busy.push({
        id: `ics_${ev.uid}_${occ.start.getTime()}`,
        title: ev.summary,
        start: occ.start.toISOString(),
        end: occ.end.toISOString(),
        source: 'ics',
      });
    }
  }
  return busy.sort((a, b) => a.start.localeCompare(b.start));
}

function toUtcStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function escapeText(v: string): string {
  return v.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/** Fold lines longer than 75 octets (approximated by characters). */
export function fold(line: string): string {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) parts.push(' ' + line.slice(i, i + 74));
  return parts.join('\r\n');
}

export function exportIcs(blocks: PlanBlock[], now = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Momentum//ADHD Planner//EN', 'CALSCALE:GREGORIAN'];
  for (const b of blocks) {
    if (b.kind === 'break') continue; // breaks would clutter the calendar
    lines.push(
      'BEGIN:VEVENT',
      `UID:${b.id}-${toUtcStamp(b.start)}@momentum`,
      `DTSTAMP:${toUtcStamp(now.toISOString())}`,
      `DTSTART:${toUtcStamp(b.start)}`,
      `DTEND:${toUtcStamp(b.end)}`,
      fold(`SUMMARY:${escapeText(b.title)}`),
      `CATEGORIES:${b.kind.toUpperCase()}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
