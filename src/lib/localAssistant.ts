// Built-in assistant that runs entirely in the browser: free, offline, no API key.
//
// It implements the same `Assistant` interface as ClaudeAssistant using rules
// and templates instead of a language model:
// - breakDown: detects the kind of task from keywords, reads sizes like
//   "5-page", "1500 words", or "chapters 3-6", and fills a step template
//   written from the research (concrete verbs, tiny first step, if-then plans).
// - getUnstuck: matches what's in the way (overwhelmed, bored, tired, ...)
//   to a smaller first step and a stakes-lowering reframe.
// - interpretFeedback: parses plain sentences like "no work Friday after 5pm",
//   "days are too packed", or "40 minute blocks" into setting changes.
//
// Outputs go through the same sanitizers as Claude's, so the rest of the app
// can't tell the difference. Claude is an optional upgrade for messier input.

import {
  sanitizeBreakdown,
  sanitizeUnstuck,
  type Assistant,
  type Breakdown,
  type BreakdownInput,
  type FeedbackInput,
  type FeedbackResult,
  type Unstuck,
  type UnstuckInput,
} from './ai';
import type { Category, Energy } from './types';

// ---------- Task classification ----------

const KEYWORDS: [Category, RegExp][] = [
  ['study', /\b(study|studying|exam|tests?|quiz|midterms?|finals?(?= exam| review|s)|final exam|review|practice problems?|flashcards?|prep(are)? for)\b/i],
  ['writing', /\b(essay|paper|report|write|writing|draft|blog|letter|reflection|response|thesis|cover letter|summary|journal|article review|lab report|discussion post)\b/i],
  ['coding', /\b(code|coding|program|programming|script|app|website|bug|debug|implement|repo|api|function|class project|software|deploy|leetcode|homework \d+ \(code\))\b/i],
  ['reading', /\b(read|reading|chapters?|textbook|book|article|pages)\b/i],
  ['chores', /\b(clean|cleaning|laundry|dishes|groceries|grocery|cook|cooking|tidy|vacuum|organi[sz]e (my )?(room|desk|closet)|trash|meal prep|wash)\b/i],
  ['admin', /\b(email|form|apply|application|register|registration|pay|bill|taxes|fafsa|call|appointment|schedule|renew|submit form|paperwork|insurance)\b/i],
];

export function classify(title: string, notes = ''): Category {
  const text = `${title} ${notes}`;
  // Title wins over notes; earlier patterns win ties (an "essay exam" is study).
  for (const src of [title, text]) {
    for (const [cat, re] of KEYWORDS) if (re.test(src)) return cat;
  }
  return 'other';
}

export function energyFor(category: Category, title: string): Energy {
  if (/\b(final|midterm|thesis|project|exam)\b/i.test(title)) return 'high';
  if (category === 'writing' || category === 'coding' || category === 'study') return 'high';
  if (category === 'chores' || category === 'admin') return 'low';
  return 'medium';
}

// ---------- Size hints ----------

export interface SizeHints {
  pages?: number;
  words?: number;
  chapters?: number[];
  items?: string[];
}

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20 };
const num = (s: string) => NUMBER_WORDS[s.toLowerCase()] ?? Number(s);

export function sizeHints(title: string, notes = ''): SizeHints {
  const text = `${title} ${notes}`;
  const h: SizeHints = {};
  const pages = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)[\s-]*pages?\b/i.exec(text);
  if (pages) h.pages = num(pages[1]);
  const words = /\b(\d[\d,]*)\s*(?:-\s*)?words?\b/i.exec(text);
  if (words) h.words = Number(words[1].replace(/,/g, ''));
  const chRange = /\bch(?:apters?|s?\.?)\s*(\d+)\s*(?:-|–|to|through|thru)\s*(\d+)/i.exec(text);
  const chList = /\bch(?:apters?|s?\.?)\s*(\d+(?:\s*(?:,|and|&)\s*\d+)+)/i.exec(text);
  const chOne = /\bch(?:apter|\.)?\s*(\d+)\b/i.exec(text);
  if (chRange) {
    const a = Number(chRange[1]);
    const b = Number(chRange[2]);
    if (b >= a && b - a < 30) h.chapters = Array.from({ length: b - a + 1 }, (_, i) => a + i);
  } else if (chList) {
    h.chapters = chList[1].split(/\s*(?:,|and|&)\s*/).map(Number).filter((n) => n > 0);
  } else if (chOne) {
    h.chapters = [Number(chOne[1])];
  }
  // "laundry and clean desk", "dishes, trash, vacuum"
  const listy = title.split(/\s*(?:,|&|\band\b|\+)\s*/i).map((s) => s.trim()).filter((s) => s.length > 1);
  if (listy.length >= 2) h.items = listy;
  return h;
}

// ---------- Templates ----------

type Step = [string, number];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const groupPairs = <T>(xs: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += size) out.push(xs.slice(i, i + size));
  return out;
};
const chLabel = (g: number[]) => (g.length === 1 ? `chapter ${g[0]}` : `chapters ${g[0]}–${g[g.length - 1]}`);

function writingSteps(h: SizeHints): Step[] {
  const pages = h.pages ?? (h.words ? Math.max(1, Math.round(h.words / 300)) : 3);
  const bodyMin = Math.max(30, pages * 25);
  const parts = Math.ceil(bodyMin / 50);
  const body: Step[] =
    parts <= 1
      ? [['Draft the body paragraphs', bodyMin]]
      : Array.from({ length: parts }, (_, i) => [`Draft body section ${i + 1} of ${parts}`, Math.round(bodyMin / parts / 5) * 5] as Step);
  return [
    ['Collect sources and notes in one place', 20],
    ['Outline the main points', 20],
    ['Draft the introduction', 20],
    ...body,
    ['Draft the conclusion', 15],
    ['Revise and proofread', Math.max(20, pages * 8)],
  ];
}

function studySteps(h: SizeHints): Step[] {
  const review: Step[] = h.chapters?.length
    ? groupPairs(h.chapters, 2).map((g) => [`Review ${chLabel(g)} and write key points`, 45] as Step)
    : [['Review notes and slides, mark weak spots', 45]];
  return [
    ['List the topics that will be covered', 15],
    ...review,
    ['Do practice problems on the weak spots', 45],
    ['Go over mistakes from the practice problems', 30],
    ['Make a one-page summary sheet', 25],
  ];
}

function readingSteps(h: SizeHints): Step[] {
  if (h.chapters?.length) {
    return [...h.chapters.slice(0, 10).map((c) => [`Read chapter ${c}`, 40] as Step), ['Write a short summary of the main ideas', 15]];
  }
  if (h.pages && h.pages > 25) {
    const parts = Math.ceil(h.pages / 20);
    return [...Array.from({ length: parts }, (_, i) => [`Read pages part ${i + 1} of ${parts} (about 20 pages)`, 30] as Step), ['Write a short summary of the main ideas', 15]];
  }
  return [['Skim headings and summary', 10], ['Read closely and take notes', 40], ['Write three key takeaways', 15]];
}

function codingSteps(): Step[] {
  return [
    ['Re-read the requirements and list what "done" means', 15],
    ['Plan the approach in a few bullet points', 20],
    ['Implement the core feature', 60],
    ['Test and fix bugs', 45],
    ['Clean up and submit', 20],
  ];
}

function choreSteps(h: SizeHints, title: string): Step[] {
  if (h.items && h.items.length >= 2) return h.items.slice(0, 8).map((i) => [cap(i), 20] as Step);
  return [['Gather what you need', 5], [cap(title), 30], ['Put everything away', 10]];
}

function adminSteps(title: string): Step[] {
  if (/\bemail\b/i.test(title)) return [['Write down the one thing the email must say', 5], ['Draft the email', 15], ['Reread once and send', 5]];
  return [['Gather the information and documents needed', 15], [cap(title), 25], ['Double-check and submit', 10]];
}

function otherSteps(title: string): Step[] {
  return [['Write down what "finished" looks like', 10], [`Work on: ${title} (part 1)`, 30], [`Work on: ${title} (part 2)`, 30], ['Wrap up and check it off', 15]];
}

const FIRST_STEPS: Record<Category, (title: string) => string> = {
  writing: (t) => `Open a blank document and type the title "${t}"`,
  study: () => 'Put your notes on the desk and open to the first topic',
  reading: () => 'Open to the first page and read just the first paragraph',
  coding: () => 'Open the project and run it once',
  chores: () => 'Set a 2-minute timer and pick up one thing',
  admin: () => 'Open the form or email and read the first line',
  other: () => 'Write one sentence about what finished looks like',
};

const IF_THEN: Record<Category, string[]> = {
  writing: ['If I get stuck on wording, then I will write a rough version and move on.', 'If I want to research one more thing, then I will leave a [TODO] note and keep writing.'],
  study: ['If a problem stumps me for 10 minutes, then I will mark it and move on.', 'If I start rereading without learning, then I will close the book and quiz myself.'],
  reading: ['If my mind wanders, then I will write down one question about the page.', 'If I reread the same paragraph twice, then I will stand up and read it out loud.'],
  coding: ['If I am stuck on a bug for 15 minutes, then I will write down what I tried and ask for help.', 'If I want to refactor something unrelated, then I will add a TODO and keep going.'],
  chores: ['If I feel too tired, then I will do just 10 minutes and stop.', 'If I find something to sort through, then I will put it in a box for later.'],
  admin: ['If I need information I don\'t have, then I will write down the question and send it right away.', 'If I feel like putting it off, then I will do just the first field now.'],
  other: ['If I feel overwhelmed, then I will do only the very next small action.', 'If I start doing something else, then I will come back to the first step.'],
};
const PHONE = 'If I reach for my phone, then I will put it in another room.';

export function localBreakdown(input: BreakdownInput): Breakdown {
  const category = classify(input.title, input.notes);
  const h = sizeHints(input.title, input.notes);
  const steps =
    category === 'writing' ? writingSteps(h)
    : category === 'study' ? studySteps(h)
    : category === 'reading' ? readingSteps(h)
    : category === 'coding' ? codingSteps()
    : category === 'chores' ? choreSteps(h, input.title)
    : category === 'admin' ? adminSteps(input.title)
    : otherSteps(input.title);
  const n = steps.length;
  const soon = input.deadline && new Date(input.deadline).getTime() - input.now.getTime() < 36 * 3600_000;
  const encouragement = soon
    ? `The deadline is close, so start with step 1 today. ${n} steps, one at a time.`
    : `${n} small steps. You only need to do the first one to get moving.`;
  return sanitizeBreakdown({
    category,
    energy: energyFor(category, input.title),
    subtasks: steps.map(([title, estimateMin]) => ({ title, estimateMin })),
    firstStep: FIRST_STEPS[category](input.title.trim()),
    ifThenOptions: [PHONE, ...IF_THEN[category]],
    encouragement,
  });
}

// ---------- Getting unstuck ----------

export function localUnstuck(input: UnstuckInput): Unstuck {
  const f = input.feeling.toLowerCase();
  const step = input.subtaskTitle.trim();
  const first = input.firstStep.trim().replace(/\.$/, '');
  let tinyStep: string;
  let reframe: string;
  let minutes = 5;
  if (/overwhelm|too much|too big|so much|huge|panic|anxious|stress/.test(f)) {
    tinyStep = `Write down only the very next action for "${step}". Nothing else.`;
    reframe = "You don't have to do the whole thing. One small action is the whole job right now.";
  } else if (/where to (start|begin)|how to (start|begin)|don.?t know|confus|unclear|lost|no idea/.test(f)) {
    tinyStep = `Write three bullet points of what you already know about "${step}".`;
    reframe = 'Not knowing where to start is normal. Writing down what you know usually shows the first move.';
  } else if (/bor(ed|ing)|dull|tedious|don.?t want|meh|unmotivated/.test(f)) {
    tinyStep = `Put on music you like, set a 5-minute timer, and ${first.charAt(0).toLowerCase() + first.slice(1)}.`;
    reframe = 'It only has to be five minutes. Boring tasks shrink once you start.';
  } else if (/tired|exhaust|sleepy|no energy|drained/.test(f)) {
    tinyStep = `Stand up, drink a glass of water, then ${first.charAt(0).toLowerCase() + first.slice(1)}.`;
    reframe = 'Low energy is fine for a short, easy start. Stop after the timer if you need to.';
  } else if (/phone|distract|social|youtube|tiktok|instagram|games?|notification/.test(f)) {
    tinyStep = `Put your phone in another room, then ${first.charAt(0).toLowerCase() + first.slice(1)}.`;
    reframe = 'Distance beats willpower. Out of reach is out of mind.';
  } else if (/perfect|good enough|bad at|not good|fail|wrong/.test(f)) {
    tinyStep = `Spend 5 minutes making a deliberately rough version of "${step}".`;
    reframe = 'A messy draft you can fix beats a perfect one that doesn\'t exist.';
    minutes = 10;
  } else {
    tinyStep = `${first}. That's it for now.`;
    reframe = 'Just start the timer and do the first step. You can stop after five minutes.';
  }
  return sanitizeUnstuck({ tinyStep, reframe, suggestedMinutes: minutes });
}

// ---------- Schedule feedback ----------

const DAY_NAMES: [RegExp, number[]][] = [
  [/\bweekends?\b/, [0, 6]],
  [/\bweekdays?\b/, [1, 2, 3, 4, 5]],
  [/\bsun(day)?s?\b/, [0]],
  [/\bmon(day)?s?\b/, [1]],
  [/\btue(s|sday)?s?\b/, [2]],
  [/\bwed(nesday)?s?\b/, [3]],
  [/\bthu(r|rs|rsday)?s?\b/, [4]],
  [/\bfri(day)?s?\b/, [5]],
  [/\bsat(urday)?s?\b/, [6]],
];
const DAY_LABEL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function findDays(text: string): number[] {
  const days = new Set<number>();
  for (const [re, ds] of DAY_NAMES) if (re.test(text)) ds.forEach((d) => days.add(d));
  return [...days].sort();
}

const hh = (h: number, m = 0) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

/** "5pm" -> 17:00, "10:30" -> 10:30, bare "5" -> 17:00 (afternoon guess for 1-7). */
export function parseClock(hour: string, minute?: string, ampm?: string): string | null {
  let h = Number(hour);
  const m = minute ? Number(minute) : 0;
  if (!Number.isFinite(h) || h > 23 || m > 59) return null;
  const ap = ampm?.toLowerCase().replace(/\./g, '');
  if (ap === 'pm' && h < 12) h += 12;
  else if (ap === 'am' && h === 12) h = 0;
  else if (!ap && h >= 1 && h <= 7) h += 12;
  return hh(h, m);
}

const CLOCK = String.raw`(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?`;

/** Find a time range in text: "after 5pm", "before 10", "between 2 and 4pm", "evenings". */
export function findRange(text: string): { start: string; end: string; phrase: string } | null {
  let m = new RegExp(String.raw`(?:between|from)\s+${CLOCK}\s*(?:and|to|-|–)\s*${CLOCK}`, 'i').exec(text);
  if (m) {
    const endAp = m[6];
    const s = parseClock(m[1], m[2], m[3] ?? endAp);
    const e = parseClock(m[4], m[5], m[6]);
    if (s && e && s < e) return { start: s, end: e, phrase: `${s}–${e}` };
  }
  m = new RegExp(String.raw`\b(?:after|past)\s+${CLOCK}`, 'i').exec(text);
  if (m) {
    const s = parseClock(m[1], m[2], m[3]);
    if (s) return { start: s, end: '23:59', phrase: `after ${s}` };
  }
  m = new RegExp(String.raw`\b(?:before|until|till)\s+${CLOCK}`, 'i').exec(text);
  if (m) {
    const e = parseClock(m[1], m[2], m[3] ?? (Number(m[1]) <= 11 ? 'am' : undefined));
    if (e) return { start: '00:00', end: e, phrase: `before ${e}` };
  }
  if (/\b(evening|evenings|night|nights|tonight)\b/i.test(text)) return { start: '17:00', end: '23:59', phrase: 'evening' };
  if (/\b(morning|mornings)\b/i.test(text)) return { start: '00:00', end: '12:00', phrase: 'morning' };
  if (/\b(afternoon|afternoons)\b/i.test(text)) return { start: '12:00', end: '17:00', phrase: 'afternoon' };
  return null;
}

const NO_CHANGES = (): FeedbackResult['changes'] => ({
  maxFocusMinPerDay: null, maxPerTaskPerDay: null, focusBlockMin: null, breakMin: null,
  workStart: null, workEnd: null, includeMovement: null, addBlockedWindows: [], removeBlockedWindowLabels: [],
});

export function localFeedback(input: FeedbackInput): FeedbackResult {
  const s = input.settings;
  const changes = NO_CHANGES();
  const said: string[] = [];
  // Each sentence is handled on its own so "Friday evenings free. Shorter blocks." both apply.
  const sentences = input.feedback.toLowerCase().split(/[.;!\n]+|\bbut\b|\balso\b/).map((x) => x.trim()).filter(Boolean);

  for (const t of sentences) {
    // Removing no-work times
    if (/\b(remove|delete|clear|drop|undo|get rid of)\b/.test(t)) {
      const all = /\ball\b/.test(t);
      const labels = s.blockedWindows.filter((w) => all || t.includes(w.label.toLowerCase()) || findDays(t).includes(w.day)).map((w) => w.label);
      if (labels.length) {
        changes.removeBlockedWindowLabels.push(...labels);
        said.push(`removed ${[...new Set(labels)].join(', ')}`);
        continue;
      }
    }

    // Movement on/off
    if (/\b(no|skip|stop|remove|don.?t want|without)\b.*\b(exercise|movement|workouts?|walks?|move blocks?)\b/.test(t)) {
      changes.includeMovement = false;
      said.push('stopped scheduling movement blocks');
      continue;
    }
    if (/\b(add|more|want|include|schedule)\b.*\b(exercise|movement|workouts?|walks?)\b/.test(t)) {
      changes.includeMovement = true;
      said.push('turned movement blocks on');
      continue;
    }

    // Block length
    const blockLen = /(\d{2,3})\s*-?\s*(?:min(?:ute)?s?)\b.*\b(blocks?|sessions?|chunks?|focus)|\b(?:focus|blocks?|sessions?|work)\b[^\d]*(\d{2,3})\s*-?\s*min/.exec(t);
    if (blockLen && !/break/.test(t)) {
      const v = Number(blockLen[1] ?? blockLen[3]);
      changes.focusBlockMin = v;
      said.push(`set focus blocks to ${v} minutes`);
      continue;
    }
    if (/\bshorter\b.*\b(blocks?|sessions?|chunks?)\b/.test(t)) {
      changes.focusBlockMin = s.focusBlockMin - 10;
      said.push('made focus blocks 10 minutes shorter');
      continue;
    }
    if (/\blonger\b.*\b(blocks?|sessions?|chunks?)\b/.test(t)) {
      changes.focusBlockMin = s.focusBlockMin + 10;
      said.push('made focus blocks 10 minutes longer');
      continue;
    }

    // Breaks
    const breakLen = /(\d{1,2})\s*-?\s*min(?:ute)?s?\s*breaks?|breaks?\s*(?:of|to|be)?\s*(\d{1,2})\s*min/.exec(t);
    if (breakLen) {
      const v = Number(breakLen[1] ?? breakLen[2]);
      changes.breakMin = v;
      said.push(`set breaks to ${v} minutes`);
      continue;
    }
    if (/\b(longer|more|bigger)\b.*\bbreaks?\b/.test(t)) {
      changes.breakMin = s.breakMin + 5;
      said.push('made breaks 5 minutes longer');
      continue;
    }

    // Overall load
    if (/\b(too (packed|much|full|busy|long|many)|overwhelm|burn(ed|t)? ?out|exhaust|tired|lighter|less work|fewer)\b/.test(t)) {
      changes.maxFocusMinPerDay = Math.max(60, s.maxFocusMinPerDay - 60);
      changes.maxPerTaskPerDay = Math.max(30, s.maxPerTaskPerDay - 30);
      said.push(`lowered your daily focus limit to ${changes.maxFocusMinPerDay} minutes`);
      continue;
    }
    if (/\b(more work|not enough|fall(ing)? behind|behind|too little|more time|heavier)\b/.test(t)) {
      changes.maxFocusMinPerDay = Math.min(480, s.maxFocusMinPerDay + 60);
      said.push(`raised your daily focus limit to ${changes.maxFocusMinPerDay} minutes`);
      continue;
    }

    // Work window ("start at 10", "nothing before 10am", "stop by 9pm")
    const days = findDays(t);
    const startAt = new RegExp(String.raw`\b(?:start|begin)\w*\s+(?:work\w*\s+)?(?:at|after|around)\s+${CLOCK}`).exec(t);
    if (startAt && days.length === 0) {
      const v = parseClock(startAt[1], startAt[2], startAt[3] ?? (Number(startAt[1]) <= 11 ? 'am' : undefined));
      if (v) {
        changes.workStart = v;
        said.push(`work now starts at ${v}`);
        continue;
      }
    }
    const stopBy = new RegExp(String.raw`\b(?:stop|finish|done|end|quit)\w*\s+(?:work\w*\s+)?(?:at|by|before|around)\s+${CLOCK}`).exec(t);
    if (stopBy && days.length === 0) {
      const v = parseClock(stopBy[1], stopBy[2], stopBy[3]);
      if (v) {
        changes.workEnd = v;
        said.push(`work now ends by ${v}`);
        continue;
      }
    }

    // No-work windows
    const wantsFree = /\b(no work|free|off|don.?t (schedule|want|put)|never|avoid|nothing|keep .* (free|open|clear)|busy|not available|can.?t work|day off)\b/.test(t);
    if (wantsFree) {
      const range = findRange(t);
      if (days.length === 0 && range) {
        // No day named: change the daily window instead.
        if (range.start === '00:00') changes.workStart = range.end;
        else changes.workEnd = range.start;
        said.push(range.start === '00:00' ? `work now starts at ${range.end}` : `work now ends by ${range.start}`);
        continue;
      }
      if (days.length > 0) {
        const r = range ?? { start: '00:00', end: '23:59', phrase: 'all day' };
        for (const d of days) {
          const label = r.phrase === 'all day' ? `${DAY_LABEL[d]} off` : `${DAY_LABEL[d]} ${r.phrase} off`;
          changes.addBlockedWindows.push({ day: d, start: r.start, end: r.end, label });
        }
        said.push(`kept ${days.map((d) => DAY_LABEL[d]).join(', ')} ${r.phrase === 'all day' ? 'free all day' : `${r.phrase} free`}`);
        continue;
      }
    }
  }

  const reply = said.length
    ? `Done: I ${said.join('; ')}. The plan has been rebuilt.`
    : "I couldn't turn that into a schedule change. Try something like \"no work Friday after 5pm\", \"days are too packed\", \"40 minute blocks\", or \"start work at 10\". You can also change any setting directly in Settings.";
  return { reply, changes };
}

export class LocalAssistant implements Assistant {
  async breakDown(input: BreakdownInput): Promise<Breakdown> {
    return localBreakdown(input);
  }
  async getUnstuck(input: UnstuckInput): Promise<Unstuck> {
    return localUnstuck(input);
  }
  async interpretFeedback(input: FeedbackInput): Promise<FeedbackResult> {
    return localFeedback(input);
  }
}
