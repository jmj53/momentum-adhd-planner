// The weekly planner. Pure and deterministic: same input -> same plan.
//
// Research mapping (docs/RESEARCH.md):
// - Chunks are sized from a learned personal correction factor (finding 1).
// - Far deadlines become near-term chunks, starting early, with a per-task daily
//   cap so big work is spread over several sittings (findings 3, 5).
// - A movement block is placed right before the day's most demanding block (7).
// - Nothing is scheduled in the wind-down window before bed (8).
// - Breaks after each block, longer every third block (10).
// - Load is levelled across the week (soft daily cap) and demanding work goes
//   to the hours the user rates their focus best, once there is enough data.

import { adjustEstimate, categoryFactor, type Observation } from './estimation';
import { addDays, atMinutes, MIN, parseHHMM, startOfDay } from './time';
import type { BusyEvent, Energy, Plan, PlanBlock, Settings, Task, UnscheduledChunk } from './types';

export interface Chunk {
  taskId: string;
  subtaskId: string;
  title: string;
  minutes: number;
  deadline?: number; // epoch ms
  energy: Energy;
  /** Sort key that preserves task and subtask order. */
  order: number;
}

export type Interval = [number, number]; // [start, end) epoch ms

/** Remove [s, e) from a sorted list of disjoint intervals. */
export function subtract(intervals: Interval[], s: number, e: number): Interval[] {
  const out: Interval[] = [];
  for (const [a, b] of intervals) {
    if (e <= a || s >= b) {
      out.push([a, b]);
      continue;
    }
    if (s > a) out.push([a, s]);
    if (e < b) out.push([e, b]);
  }
  return out;
}

/** Split each unfinished subtask into focus-sized chunks. */
export function chunkTasks(tasks: Task[], obs: Observation[], focusLen: number): Chunk[] {
  const chunks: Chunk[] = [];
  const open = tasks.filter((t) => !t.completedAt);
  open.forEach((task, ti) => {
    const factor = categoryFactor(obs, task.category).factor;
    task.subtasks.forEach((s, si) => {
      if (s.done) return;
      const adjusted = adjustEstimate(s.estimateMin, factor);
      // If they've already spent more than expected, schedule a short wrap-up block.
      const remaining = Math.max(adjusted - s.spentMin, 10);
      const n = Math.max(1, Math.ceil(remaining / focusLen));
      const size = Math.max(5, Math.round(remaining / n / 5) * 5);
      for (let k = 0; k < n; k++) {
        chunks.push({
          taskId: task.id,
          subtaskId: s.id,
          title: n > 1 ? `${task.title}: ${s.title} (${k + 1}/${n})` : `${task.title}: ${s.title}`,
          minutes: size,
          deadline: task.deadline ? new Date(task.deadline).getTime() : undefined,
          energy: task.energy,
          order: ti * 10_000 + si * 100 + k,
        });
      }
    });
  });
  return chunks;
}

export function sortChunks(chunks: Chunk[]): Chunk[] {
  return [...chunks].sort((a, b) => {
    const da = a.deadline ?? Infinity;
    const db = b.deadline ?? Infinity;
    if (da !== db) return da - db;
    return a.order - b.order;
  });
}

interface DayFrame {
  date: Date;
  /** Free time where focus work may go. */
  free: Interval[];
  /** Wider window (wake .. wind-down) used for movement blocks. */
  wide: Interval[];
  windDown: Interval | null;
  focusMin: number;
  perTask: Map<string, number>;
  focusCount: number;
}

export interface PlanInput {
  now: Date;
  days: number;
  tasks: Task[];
  observations: Observation[];
  busy: BusyEvent[];
  settings: Settings;
  /** Focus block length to use (may be learned). Defaults to settings.focusBlockMin. */
  focusLen?: number;
  /** Learned focus quality per hour of day (0..1, length 24). Demanding work goes to the best hours. */
  hourScores?: number[] | null;
}

function buildDay(date: Date, now: number, input: PlanInput): DayFrame {
  const s = input.settings;
  const wake = parseHHMM(s.wakeTime);
  const bedM = parseHHMM(s.bedTime);
  const bed = (bedM <= wake ? atMinutes(addDays(date, 1), bedM) : atMinutes(date, bedM)).getTime();
  const windDownStart = bed - s.windDownMin * MIN;

  const ws = parseHHMM(s.workStart);
  const weM = parseHHMM(s.workEnd);
  const workStart = Math.max(atMinutes(date, ws).getTime(), atMinutes(date, wake).getTime());
  const workEnd = (weM <= ws ? atMinutes(addDays(date, 1), weM) : atMinutes(date, weM)).getTime();

  const nowRounded = Math.ceil(now / (5 * MIN)) * (5 * MIN);
  const start = Math.max(workStart, nowRounded);
  const end = Math.min(workEnd, windDownStart);
  const wideStart = Math.max(atMinutes(date, wake).getTime() + 15 * MIN, nowRounded);

  let free: Interval[] = start < end ? [[start, end]] : [];
  let wide: Interval[] = wideStart < windDownStart ? [[wideStart, windDownStart]] : [];

  const buf = s.transitionBufferMin * MIN;
  for (const ev of input.busy) {
    const a = new Date(ev.start).getTime();
    const b = new Date(ev.end).getTime();
    free = subtract(free, a - buf, b + buf);
    wide = subtract(wide, a, b);
  }
  for (const w of s.blockedWindows) {
    // A window on weekday `day` may belong to this date or (after midnight) the previous one.
    for (const offset of [0, -1]) {
      const d = addDays(date, offset);
      if (d.getDay() !== w.day) continue;
      const ws2 = parseHHMM(w.start);
      const we2 = parseHHMM(w.end);
      const a = atMinutes(d, ws2).getTime();
      const b = (we2 <= ws2 ? atMinutes(addDays(d, 1), we2) : atMinutes(d, we2)).getTime();
      free = subtract(free, a, b);
      wide = subtract(wide, a, b);
    }
  }
  const windDown: Interval | null = bed > now ? [Math.max(windDownStart, now), bed] : null;
  return { date, free, wide, windDown, focusMin: 0, perTask: new Map(), focusCount: 0 };
}

export function buildPlan(input: PlanInput): Plan {
  const { settings: s } = input;
  const now = input.now.getTime();
  const focusLen = input.focusLen ?? s.focusBlockMin;
  const today = startOfDay(input.now);
  const days: DayFrame[] = [];
  for (let i = 0; i < input.days; i++) days.push(buildDay(addDays(today, i), now, input));
  const horizonEnd = addDays(today, input.days).getTime();

  const blocks: (PlanBlock & { energy?: Energy })[] = [];
  const unscheduled: UnscheduledChunk[] = [];
  /** End time of the last placed chunk per subtask, so chunk order is kept. */
  const lastEnd = new Map<string, number>();
  const failedSubtasks = new Set<string>();
  const chunks = sortChunks(chunkTasks(input.tasks, input.observations, focusLen));
  // Level the load: aim for an even share of the week's work per day (a soft
  // cap), and only go up to the hard daily cap when a deadline needs it.
  const totalMin = chunks.reduce((a, c) => a + c.minutes, 0);
  const usableDays = days.filter((d) => d.free.some(([a, b]) => b - a >= 10 * MIN)).length || 1;
  const softCap = Math.min(s.maxFocusMinPerDay, Math.max(60, Math.ceil(totalMin / usableDays / 15) * 15));
  const scores = input.hourScores;

  /** Best start in a day for a chunk: earliest, or the best-scoring hour for demanding work. */
  const findSlot = (day: DayFrame, c: Chunk, notBefore: number): { start: number; intervalEnd: number } | null => {
    const need = c.minutes * MIN;
    const preferHours = !!scores && c.energy !== 'low';
    let best: { start: number; intervalEnd: number; score: number } | null = null;
    for (const [a, b] of day.free) {
      const first = Math.max(a, notBefore);
      const candidates = [first];
      if (preferHours) {
        // Every top of the hour inside the interval is also a candidate start.
        const d = new Date(first);
        d.setMinutes(0, 0, 0);
        for (let t = d.getTime() + 60 * MIN; t + need <= b; t += 60 * MIN) candidates.push(t);
      }
      for (const start of candidates) {
        const end = start + need;
        if (end > b) continue;
        if (c.deadline !== undefined && end > c.deadline) continue;
        const score = preferHours ? scores![new Date(start).getHours()] : 0;
        if (!best || score > best.score + 1e-9) best = { start, intervalEnd: b, score };
        if (!preferHours) return best; // earliest fit wins
      }
    }
    return best;
  };

  for (const c of chunks) {
    // If an earlier chunk of this subtask failed, later ones can't go first.
    if (failedSubtasks.has(c.subtaskId)) {
      unscheduled.push(toUnscheduled(c, horizonEnd));
      continue;
    }
    const notBefore = lastEnd.get(c.subtaskId) ?? 0;
    let choice: { day: DayFrame; start: number; intervalEnd: number } | null = null;
    for (const cap of softCap < s.maxFocusMinPerDay ? [softCap, s.maxFocusMinPerDay] : [s.maxFocusMinPerDay]) {
      for (const day of days) {
        if (day.focusMin + c.minutes > cap) continue;
        if ((day.perTask.get(c.taskId) ?? 0) + c.minutes > s.maxPerTaskPerDay) continue;
        const slot = findSlot(day, c, notBefore);
        if (slot) {
          choice = { day, ...slot };
          break;
        }
      }
      if (choice) break;
    }
    if (!choice) {
      failedSubtasks.add(c.subtaskId);
      unscheduled.push(toUnscheduled(c, horizonEnd));
      continue;
    }
    const { day, start, intervalEnd } = choice;
    const end = start + c.minutes * MIN;
    day.focusCount += 1;
    const breakLen = (day.focusCount % 3 === 0 ? s.longBreakMin : s.breakMin) * MIN;
    const breakEnd = Math.min(end + breakLen, intervalEnd);
    blocks.push({ id: '', kind: 'focus', start: new Date(start).toISOString(), end: new Date(end).toISOString(), title: c.title, taskId: c.taskId, subtaskId: c.subtaskId, energy: c.energy });
    if (breakEnd > end) {
      blocks.push({ id: '', kind: 'break', start: new Date(end).toISOString(), end: new Date(breakEnd).toISOString(), title: 'Break' });
    }
    day.free = subtract(day.free, start, breakEnd);
    day.wide = subtract(day.wide, start, breakEnd);
    day.focusMin += c.minutes;
    day.perTask.set(c.taskId, (day.perTask.get(c.taskId) ?? 0) + c.minutes);
    lastEnd.set(c.subtaskId, end);
  }

  if (s.includeMovement) {
    for (const day of days) {
      const dayFocus = blocks
        .filter((b) => b.kind === 'focus' && startOfDay(new Date(b.start)).getTime() === day.date.getTime())
        .sort((x, y) => x.start.localeCompare(y.start));
      if (dayFocus.length === 0) continue;
      const rank = { high: 0, medium: 1, low: 2 } as const;
      const hardest = [...dayFocus].sort((x, y) => rank[x.energy ?? 'medium'] - rank[y.energy ?? 'medium'])[0];
      const target = new Date(hardest.start).getTime();
      const need = s.movementMin * MIN;
      // Latest free gap ending at or before the hardest block that fits the movement block.
      let slot: Interval | null = null;
      for (const [a, b] of day.wide) {
        const end = Math.min(b, target);
        if (end - a >= need) slot = [end - need, end];
      }
      if (slot) {
        blocks.push({ id: '', kind: 'movement', start: new Date(slot[0]).toISOString(), end: new Date(slot[1]).toISOString(), title: 'Move: walk, stretch, or quick workout' });
        day.wide = subtract(day.wide, slot[0], slot[1]);
      }
    }
  }

  for (const day of days) {
    if (day.windDown) {
      blocks.push({ id: '', kind: 'winddown', start: new Date(day.windDown[0]).toISOString(), end: new Date(day.windDown[1]).toISOString(), title: 'Wind down: screens off, prep for sleep' });
    }
  }

  blocks.sort((x, y) => x.start.localeCompare(y.start) || x.kind.localeCompare(y.kind));
  const finalBlocks: PlanBlock[] = blocks.map(({ energy: _e, ...b }, i) => ({ ...b, id: `blk_${i}` }));
  return {
    generatedAt: input.now.toISOString(),
    horizonStart: input.now.toISOString(),
    horizonEnd: new Date(horizonEnd).toISOString(),
    blocks: finalBlocks,
    unscheduled,
  };
}

function toUnscheduled(c: Chunk, horizonEnd: number): UnscheduledChunk {
  return {
    taskId: c.taskId,
    subtaskId: c.subtaskId,
    title: c.title,
    minutes: c.minutes,
    reason: c.deadline !== undefined && c.deadline <= horizonEnd ? 'no-time-before-deadline' : 'no-time-in-horizon',
  };
}

/** The block happening now, or the next upcoming focus/movement block. */
export function currentAndNext(plan: Plan | null, now: Date): { current?: PlanBlock; next?: PlanBlock } {
  if (!plan) return {};
  const t = now.toISOString();
  const current = plan.blocks.find((b) => b.start <= t && t < b.end && b.kind !== 'winddown');
  const next = plan.blocks.find((b) => b.start > t && (b.kind === 'focus' || b.kind === 'movement'));
  return { current, next };
}
