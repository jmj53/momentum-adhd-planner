// Layout math for the Week calendar grid (kept pure so it can be unit tested).

import { parseHHMM } from './time';

export interface GridItem {
  id: string;
  start: string;
  end: string;
}

/** Minutes since local midnight of `day` for an ISO time, clipped to [0, 1440]. */
export function minuteOfDay(iso: string, day: Date): number {
  const m = (new Date(iso).getTime() - day.getTime()) / 60_000;
  return Math.max(0, Math.min(1440, m));
}

/**
 * Visible hour range for the grid: from wake time (or the earliest item) to
 * bedtime (or the latest item), rounded out to whole hours.
 */
export function visibleRange(wakeTime: string, bedTime: string, items: { day: Date; item: GridItem }[]): { startMin: number; endMin: number } {
  const wake = parseHHMM(wakeTime);
  let bed = parseHHMM(bedTime);
  if (bed <= wake) bed = 1440; // bedtime after midnight: show to the end of the day
  let lo = wake;
  let hi = bed;
  for (const { day, item } of items) {
    const s = minuteOfDay(item.start, day);
    const e = minuteOfDay(item.end, day);
    if (e <= s) continue;
    lo = Math.min(lo, s);
    hi = Math.max(hi, e);
  }
  return { startMin: Math.floor(lo / 60) * 60, endMin: Math.min(1440, Math.ceil(hi / 60) * 60) };
}

/** Top offset and height (both as % of the visible range) for one item in a day column. */
export function place(item: GridItem, day: Date, range: { startMin: number; endMin: number }): { top: number; height: number } | null {
  const s = Math.max(range.startMin, minuteOfDay(item.start, day));
  const e = Math.min(range.endMin, minuteOfDay(item.end, day));
  if (e <= s) return null;
  const span = range.endMin - range.startMin;
  return { top: ((s - range.startMin) / span) * 100, height: ((e - s) / span) * 100 };
}
