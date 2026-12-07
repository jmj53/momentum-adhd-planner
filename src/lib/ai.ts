// Claude-powered assistant features.
//
// The rest of the app talks to the `Assistant` interface, so tests can swap in
// a fake. `ClaudeAssistant` calls the Anthropic API directly from the browser
// with the user's own key (single-user, local-first app; see README "Security").
//
// Every model output is validated with zod (structured outputs) and then
// sanitized by pure functions below, which are unit-tested.

import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod/v4';
import { parseHHMM } from './time';
import { CATEGORIES, type BlockedWindow, type Category, type Energy, type Settings } from './types';

// ---------- Schemas ----------

export const BreakdownSchema = z.object({
  category: z.enum(CATEGORIES),
  energy: z.enum(['low', 'medium', 'high']),
  subtasks: z.array(z.object({ title: z.string(), estimateMin: z.number() })),
  firstStep: z.string(),
  ifThenOptions: z.array(z.string()),
  encouragement: z.string(),
});
export type Breakdown = z.infer<typeof BreakdownSchema>;

export const UnstuckSchema = z.object({
  tinyStep: z.string(),
  reframe: z.string(),
  suggestedMinutes: z.number(),
});
export type Unstuck = z.infer<typeof UnstuckSchema>;

export const FeedbackSchema = z.object({
  reply: z.string(),
  changes: z.object({
    maxFocusMinPerDay: z.number().nullable(),
    maxPerTaskPerDay: z.number().nullable(),
    focusBlockMin: z.number().nullable(),
    breakMin: z.number().nullable(),
    workStart: z.string().nullable(),
    workEnd: z.string().nullable(),
    includeMovement: z.boolean().nullable(),
    addBlockedWindows: z.array(
      z.object({ day: z.number(), start: z.string(), end: z.string(), label: z.string() }),
    ),
    removeBlockedWindowLabels: z.array(z.string()),
  }),
});
export type FeedbackResult = z.infer<typeof FeedbackSchema>;

// ---------- Inputs ----------

export interface BreakdownInput {
  title: string;
  notes?: string;
  deadline?: string;
  now: Date;
  focusBlockMin: number;
}

export interface UnstuckInput {
  taskTitle: string;
  subtaskTitle: string;
  firstStep: string;
  feeling: string;
}

export interface FeedbackInput {
  feedback: string;
  settings: Settings;
  planSummary: string;
  now: Date;
}

export interface Assistant {
  breakDown(input: BreakdownInput): Promise<Breakdown>;
  getUnstuck(input: UnstuckInput): Promise<Unstuck>;
  interpretFeedback(input: FeedbackInput): Promise<FeedbackResult>;
}

// ---------- Prompts ----------

const SHARED_STYLE = `You are Momentum, a planning assistant for an adult with ADHD.
Write in plain, warm, non-judgmental language. Never shame, lecture, or use guilt.
Be brief: short sentences, no filler.`;

export const BREAKDOWN_SYSTEM = `${SHARED_STYLE}

Your job: break one task into a short list of concrete subtasks the user can schedule.

Guidelines, based on what helps people with ADHD start and finish work:
- 2 to 8 subtasks, in the order they should be done. Each starts with a concrete verb and names a visible result ("Draft intro paragraph", not "Work on essay").
- estimateMin: an honest estimate of how long a typical student would take, in minutes, 10 to 120 each. Do not pad; the app learns this user's personal correction factor and adjusts.
- firstStep: a tiny physical action that takes under 2 minutes and needs no decision (for example "Open the assignment PDF and read the first question").
- ifThenOptions: 2 or 3 if-then plans for likely obstacles, each exactly in the form "If <situation>, then I will <response>." (for example "If I reach for my phone, then I will put it in the other room.").
- energy: how mentally demanding the task is overall (low, medium, high).
- category: the best fit from the allowed list.
- encouragement: one short, specific, kind sentence. No exclamation-point hype.`;

export const UNSTUCK_SYSTEM = `${SHARED_STYLE}

The user is stuck and can't start a work session. Help them start, not finish.
- tinyStep: an even smaller first action than the one they have, doable in under 2 minutes, physical and specific.
- reframe: one or two sentences that lower the stakes (for example, that they only need to do 5 minutes and can stop after).
- suggestedMinutes: a short starter session length, 5 to 15.`;

export const FEEDBACK_SYSTEM = `${SHARED_STYLE}

The user is giving feedback on their weekly schedule. Turn it into setting changes.
Only change what the feedback asks for; use null for anything that should stay the same and empty arrays when nothing is added or removed.
Settings you can change:
- maxFocusMinPerDay (60-480): total focused work minutes per day.
- maxPerTaskPerDay (30-300): max minutes on one task per day.
- focusBlockMin (10-90): length of one focus block.
- breakMin (3-30): break after each block.
- workStart, workEnd ("HH:MM" 24-hour): the window when work can be scheduled.
- includeMovement (true/false): whether to schedule movement blocks.
- addBlockedWindows: weekly times with no work. day is 0=Sunday..6=Saturday, start/end are "HH:MM" 24-hour. Use one entry per day.
- removeBlockedWindowLabels: labels of existing blocked windows to remove.
reply: one or two sentences telling the user what you changed. If the request can't be done with these settings, say so kindly and change nothing.`;

// ---------- Sanitizers (pure, tested) ----------

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round5 = (x: number) => Math.round(x / 5) * 5;

export function sanitizeBreakdown(b: Breakdown): Breakdown {
  const subtasks = b.subtasks
    .filter((s) => s.title.trim().length > 0)
    .slice(0, 10)
    .map((s) => ({ title: s.title.trim(), estimateMin: clamp(round5(Number(s.estimateMin) || 25), 5, 240) }));
  return {
    category: (CATEGORIES as readonly string[]).includes(b.category) ? b.category : 'other',
    energy: (['low', 'medium', 'high'] as const).includes(b.energy) ? b.energy : 'medium',
    subtasks: subtasks.length ? subtasks : [{ title: 'Work on it', estimateMin: 30 }],
    firstStep: b.firstStep.trim() || 'Open what you need for this task.',
    ifThenOptions: b.ifThenOptions.map((s) => s.trim()).filter(Boolean).slice(0, 3),
    encouragement: b.encouragement.trim(),
  };
}

export function sanitizeUnstuck(u: Unstuck): Unstuck {
  return {
    tinyStep: u.tinyStep.trim(),
    reframe: u.reframe.trim(),
    suggestedMinutes: clamp(Math.round(Number(u.suggestedMinutes) || 5), 5, 15),
  };
}

function validTime(s: string | null): s is string {
  if (!s) return false;
  try {
    parseHHMM(s);
    return true;
  } catch {
    return false;
  }
}

/** Apply model-proposed changes to settings, ignoring anything out of range. */
export function applyFeedbackChanges(settings: Settings, changes: FeedbackResult['changes'], makeId: () => string): Settings {
  const next: Settings = { ...settings };
  if (changes.maxFocusMinPerDay != null) next.maxFocusMinPerDay = clamp(round5(changes.maxFocusMinPerDay), 60, 480);
  if (changes.maxPerTaskPerDay != null) next.maxPerTaskPerDay = clamp(round5(changes.maxPerTaskPerDay), 30, 300);
  if (changes.focusBlockMin != null) next.focusBlockMin = clamp(round5(changes.focusBlockMin), 10, 90);
  if (changes.breakMin != null) next.breakMin = clamp(Math.round(changes.breakMin), 3, 30);
  if (validTime(changes.workStart)) next.workStart = changes.workStart;
  if (validTime(changes.workEnd)) next.workEnd = changes.workEnd;
  if (changes.includeMovement != null) next.includeMovement = changes.includeMovement;
  const remove = new Set(changes.removeBlockedWindowLabels.map((l) => l.toLowerCase()));
  let windows: BlockedWindow[] = settings.blockedWindows.filter((w) => !remove.has(w.label.toLowerCase()));
  for (const w of changes.addBlockedWindows) {
    if (!Number.isInteger(w.day) || w.day < 0 || w.day > 6) continue;
    if (!validTime(w.start) || !validTime(w.end) || w.start === w.end) continue;
    windows = [...windows, { id: makeId(), day: w.day, start: w.start, end: w.end, label: w.label.trim() || 'No work' }];
  }
  next.blockedWindows = windows;
  return next;
}

// ---------- Claude implementation ----------

export class AssistantError extends Error {
  constructor(message: string, readonly kind: 'no-key' | 'auth' | 'rate' | 'network' | 'refusal' | 'bad-output') {
    super(message);
  }
}

export class ClaudeAssistant implements Assistant {
  private client: Anthropic;
  constructor(apiKey: string, private model: string, fetchImpl?: typeof fetch) {
    if (!apiKey) throw new AssistantError('Add your Anthropic API key in Settings to use the assistant.', 'no-key');
    // Personal, local-only app: the user's own key lives in their own browser.
    this.client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: fetchImpl ? 0 : 2, fetch: fetchImpl });
  }

  private async ask<T extends z.ZodType>(
    system: string,
    user: string,
    schema: T,
    effort: 'low' | 'medium',
  ): Promise<z.infer<T>> {
    try {
      // create() + our own parse, so the stop reason is checked before parsing.
      const res = await this.client.messages.create({
        model: this.model,
        max_tokens: 16000,
        system,
        output_config: { effort, format: zodOutputFormat(schema) },
        messages: [{ role: 'user', content: user }],
      });
      if (res.stop_reason === 'refusal') {
        throw new AssistantError("The assistant couldn't help with that one. Try rewording it.", 'refusal');
      }
      const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        json = undefined;
      }
      const parsed = schema.safeParse(json);
      if (!parsed.success) throw new AssistantError('The assistant gave an unexpected answer. Try again.', 'bad-output');
      return parsed.data as z.infer<T>;
    } catch (e) {
      if (e instanceof AssistantError) throw e;
      if (e instanceof Anthropic.AuthenticationError) throw new AssistantError('Your API key was rejected. Check it in Settings.', 'auth');
      if (e instanceof Anthropic.RateLimitError) throw new AssistantError('Too many requests right now. Wait a minute and try again.', 'rate');
      if (e instanceof Anthropic.APIError) throw new AssistantError(`The assistant had a problem (${e.status ?? 'network'}). Try again.`, 'network');
      throw new AssistantError('Could not reach the assistant. Check your connection.', 'network');
    }
  }

  async breakDown(input: BreakdownInput): Promise<Breakdown> {
    const lines = [
      `Task: ${input.title}`,
      input.notes ? `Notes: ${input.notes}` : '',
      input.deadline ? `Deadline: ${new Date(input.deadline).toString()}` : 'No deadline.',
      `Now: ${input.now.toString()}`,
      `The user's focus blocks are about ${input.focusBlockMin} minutes.`,
    ].filter(Boolean);
    return sanitizeBreakdown(await this.ask(BREAKDOWN_SYSTEM, lines.join('\n'), BreakdownSchema, 'medium'));
  }

  async getUnstuck(input: UnstuckInput): Promise<Unstuck> {
    const msg = `Task: ${input.taskTitle}\nCurrent step: ${input.subtaskTitle}\nTheir planned first step: ${input.firstStep}\nWhat's in the way: ${input.feeling || '(not said)'}`;
    return sanitizeUnstuck(await this.ask(UNSTUCK_SYSTEM, msg, UnstuckSchema, 'low'));
  }

  async interpretFeedback(input: FeedbackInput): Promise<FeedbackResult> {
    const s = input.settings;
    const msg = [
      `Today is ${input.now.toDateString()}.`,
      `Current settings: maxFocusMinPerDay=${s.maxFocusMinPerDay}, maxPerTaskPerDay=${s.maxPerTaskPerDay}, focusBlockMin=${s.focusBlockMin}, breakMin=${s.breakMin}, workStart=${s.workStart}, workEnd=${s.workEnd}, includeMovement=${s.includeMovement}.`,
      `Blocked windows: ${s.blockedWindows.length ? s.blockedWindows.map((w) => `${w.label} (day ${w.day} ${w.start}-${w.end})`).join('; ') : 'none'}.`,
      `Current plan:\n${input.planSummary}`,
      `Feedback: ${input.feedback}`,
    ].join('\n');
    return this.ask(FEEDBACK_SYSTEM, msg, FeedbackSchema, 'low');
  }
}

export type { Category, Energy };
