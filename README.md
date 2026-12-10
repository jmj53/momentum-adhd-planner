# Momentum: an ADHD productivity assistant

Momentum is a planner for people with ADHD who procrastinate because they can't tell how long things will take. It breaks big tasks into small steps, schedules those steps into your real week around your classes, sleep, and movement, and **learns your personal time-estimation error** from every focus session so the next plan is more realistic.

It started as a reminders app proposal. After [researching what actually helps people with ADHD get work done](docs/RESEARCH.md), the design moved toward the three things mainstream tools don't help with: **starting** tasks, **estimating** time, and the **shame spiral** after a missed plan.

> **Demo:** see [docs/DEMO_PLAN.md](docs/DEMO_PLAN.md) for the walkthrough script. Video link: _add after recording_.

## What it does

| Problem (from the research) | What Momentum does |
|---|---|
| Time blindness: estimates are off, and by a different amount for each person | Learns a per-category **time multiplier** from your estimate vs actual time, and plans future work with it. Insights shows whether the correction is helping. |
| Big, distant deadlines don't feel real (delay aversion) | AI breaks tasks into concrete steps; the scheduler spreads them over several days (max per task per day) and starts early. |
| Hard to start | Every task has a **tiny first step** and an **if-then plan** ("If I reach for my phone, then I will…"). "Just 5 minutes" button. "I'm stuck" asks Claude for an even smaller step. |
| Time is invisible | Focus mode: a big shrinking ring timer, the current step, and nothing else. |
| Exercise helps focus short-term | A movement block is scheduled right before the day's most demanding block. |
| Late body clock, poor sleep | Fixed wake time and a protected wind-down window; no work is ever scheduled in it. |
| Missed plans pile up into guilt | No streaks, no red "overdue" walls. Unfinished work is quietly rescheduled. Kind wording throughout. |
| Working memory overload: stray thoughts derail focus | **Quick capture** button on every screen, and "Park a thought" inside Focus mode. Thoughts go to an inbox to sort later. |
| Planning routines are the core of CBT for adult ADHD | A **weekly review** (about 5 minutes): see your wins, decide on loose ends (missed deadlines, work that won't fit, tasks untouched for a week), empty the inbox, and check next week. Today shows a banner when it's due. |
| Everyone focuses better at different times | Rate each session (Scattered / Okay / Locked in). After 5 ratings, demanding steps go in your best hours. Work is levelled across the week instead of front-loaded. |
| Thoughts about life that aren't tasks, with nothing to write them on | A private **Journal** tab that works like a paper notebook: lined, fixed-size pages you date yourself, writing that carries on to the next page when one fills up, page-turn animation (two-page spread on wide screens, swipe on phones), and labeled bookmarks you can jump back to. It never leaves the device and is never sent to the assistant; it is included in backups. |
| Schedules need adjusting | Tell the assistant in plain words ("keep Friday evenings free", "days are too packed") and it changes the settings and re-plans. |

**Free by default.** Everything works without an API key or internet connection: a built-in assistant breaks tasks down from templates (it reads sizes like "5-page", "1500 words", or "chapters 3-6"), suggests smaller steps when you're stuck, and understands schedule feedback like "no work Friday after 5pm" or "days are too packed". Adding an Anthropic API key in Settings switches to Claude, which handles unusual tasks and free-form feedback better.

A **Tutorial** button in the top bar runs a guided tour (30 short steps) of every screen on sample data, explaining how each feature works and which research finding it comes from; your own data is restored when it ends. New users are offered it on first launch.

**Designed for ADHD attention.** A warm, paper-like look with one green accent reserved for the action to take now, four bottom tabs (Today, Tasks, Week, Journal) with Settings behind a gear in the top bar, readable type at explicit sizes, every text color passing WCAG AA contrast, and a Motion setting that turns all animation off. The choices and the research behind them are in [docs/DESIGN.md](docs/DESIGN.md).

Other features: a calendar-style Week grid (or a list), import your calendar (.ics from Google, Outlook, or Apple), export the plan back as .ics, an estimate-accuracy trend chart, backups, light/dark/system theme, installable on a phone (PWA), works offline except for Claude.

## Quick start

Requires Node.js 20+.

```bash
npm install
npm run dev          # http://localhost:5173
```

Then open **Settings** (the gear in the top-right corner):

1. **Sleep and work hours.** Set wake time, bedtime, and when you're willing to work.
2. **Calendar.** Export your calendar as `.ics` (Google Calendar: Settings → Import & export → Export) and import it.
3. **Optional: API key.** To use Claude instead of the free built-in assistant, create a key at [console.anthropic.com](https://console.anthropic.com) → API Keys and paste it into Settings. It is stored only in your browser and sent only to Anthropic. Clear it to go back to the free assistant.
4. Or press **Load demo data** to explore with sample tasks and two weeks of history.

To install on a phone, host the build (see Deploying below), open the site in your phone's browser, and choose "Add to Home Screen".

## How the time learning works

For every finished step, Momentum records your estimate and the real time from the focus timer. For each category (writing, coding, study, …):

```
multiplier = exp( weighted average of log(actual / estimate) )
```

- Log ratios make "took twice as long" and "took half as long" cancel evenly.
- Recent steps count more (half-life of 10 steps), since habits change.
- With little data, a category borrows your overall multiplier, and the overall multiplier is pulled toward 1.0, so one weird session can't wreck the plan.
- The multiplier is limited to ×0.5 – ×4.

The scheduler multiplies each step's estimate by it, splits the result into focus blocks (whose length also adapts to how long you really stay focused), and places them earliest-deadline-first into free time. Insights replays your history to show the average error of your raw guesses vs. the corrected ones.

Code: [`src/lib/estimation.ts`](src/lib/estimation.ts), [`src/lib/scheduler.ts`](src/lib/scheduler.ts).

## Validation

Correctness is checked at four levels. Details, including what each test proves and a bug the tests caught, are in [docs/VALIDATION.md](docs/VALIDATION.md).

| Level | Tool | What it covers |
|---|---|---|
| Unit tests | Vitest | Estimation math, scheduler rules, calendar parsing, state, AI output sanitizing, built-in assistant rules |
| Property-based tests | fast-check | Scheduler invariants over thousands of random weeks (no overlaps, no work during classes or wind-down, deadlines met, caps respected, no work lost), ICS export → import round trip, multiplier bounds, built-in assistant never produces invalid output for any text |
| Component tests | Testing Library | Screens rendered with a fake assistant |
| End-to-end tests | Playwright | Full user flows in a real browser on desktop and phone sizes, with the Claude API mocked at the network level and a controlled clock |
| Live AI checks | Vitest + real API | The real model's output is sensible (step counts, if-then format, feedback mapped to the right setting) |

```bash
npm test               # unit + property + component tests
npm run test:coverage  # same, with coverage report
npm run test:e2e       # Playwright (builds the app first)
npm run test:all       # typecheck + all of the above
ANTHROPIC_API_KEY=sk-ant-... npm run test:live   # optional, calls the real API (costs a few cents)
```

Tests are run locally with `npm run test:all`. A CI workflow ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs the same checks, but only when started by hand from the Actions tab, because IU's GitHub server has no hosted runners to run it automatically.

## Project structure

```
src/
  lib/            pure logic, no React (fully unit-tested)
    estimation.ts   time-multiplier learning, backtest, adaptive focus length
    scheduler.ts    weekly planner
    ics.ts          calendar import/export (RFC 5545 subset)
    ai.ts           Claude prompts, schemas, output sanitizing
    localAssistant.ts  free built-in assistant (rules and templates, no network)
    state.ts        reducer + persistence
    timer.ts        focus timer math
    review.ts       weekly review: wins, loose ends, when it's due
    grid.ts         Week grid layout math
    journal.ts      journal page layout: overflow to the next page, bookmarks
    tour.ts         tutorial steps, research citations, popup placement
    demo.ts         sample data
  screens/        Today, Tasks, Focus, Week, Journal, Insights (pop-up), Settings, Review
  components/     tutorial overlay, capture button, feedback box, icons, block row
  store.tsx       React context: state, auto-replan, assistant
tests/
  unit/           Vitest unit, property, and component tests
  e2e/            Playwright end-to-end tests
  live/           optional checks against the real Claude API
docs/
  RESEARCH.md     research summary and how it shaped the design
  VALIDATION.md   validation strategy and results
  DEMO_PLAN.md    demo video script
```

## Deploying

`npm run build` produces a static site in `dist/` that can be hosted on any static host (GitHub Pages on github.com, Netlify, and so on). Hosting it over HTTPS lets you install it on a phone with "Add to Home Screen".

## Security and privacy

- All data lives in your browser's localStorage. With no API key, nothing ever leaves your device. With a key, only the text of a task, step, or schedule request is sent to Anthropic when you use an assistant feature.
- The API key is called from the browser (`dangerouslyAllowBrowser`). That is acceptable here because it's a single-user app holding the user's own key on their own device. Don't host a copy with a key baked in, and don't use this pattern for a multi-user app (that needs a small server that holds the key).
- Backups never include the API key.

## Limitations and future work

- Calendar sync is by .ics file import, not live Google Calendar sync (live sync needs a Google Cloud OAuth app).
- No Canvas integration or app blocking yet (both from the original proposal); body doubling was left out because the evidence is weak.
- Time zones: calendar times with a TZID are treated as local time, which is fine for one user in one zone.
- Notifications for upcoming blocks would help but need a push setup.

## Credits

Built for the Agentic Programming final project (Fall 2026) with Claude Code. Research sources are listed in [docs/RESEARCH.md](docs/RESEARCH.md).
