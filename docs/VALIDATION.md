# Validation

How we know Momentum works. The approach: keep every decision the app makes in **pure functions** (no React, no network, no clock), so they can be tested exhaustively, and test the UI and AI integration separately with fakes.

## Summary of results

| Suite | Count | Result |
|---|---|---|
| Unit + property + component (Vitest) | 112 tests, 9 files | All pass |
| End-to-end (Playwright) | 10 flows × 2 devices (desktop, Pixel 7) = 20 | All pass |
| Typecheck (TypeScript strict) | whole project | Clean |
| Live AI checks | 6 tests | Run by the user with their own API key |

Line coverage from the Vitest run: logic modules 91–100% (`scheduler.ts` 100%, `ics.ts` 100%, `timer.ts` 100%, `state.ts` 98%, `estimation.ts` 96%, `ai.ts` 95%); 86% overall. Settings-screen paths (file import, API key entry) are covered by the Playwright tests instead.

Reproduce:

```bash
npm run test:all
```

## 1. Scheduler: property-based invariants

The scheduler is the riskiest code: lots of edge cases (classes, deadlines, bedtimes after midnight, partially done work, caps). Instead of guessing examples, [`tests/unit/scheduler.test.ts`](../tests/unit/scheduler.test.ts) uses **fast-check** to generate random weeks: up to 6 tasks with random step sizes, deadlines, and difficulty; up to 10 random calendar events; random wake/bed times, focus lengths, caps, and current time. For 150 random weeks per property (re-randomized every run), it checks:

| Invariant | Why it matters |
|---|---|
| No two scheduled blocks overlap | A plan you can actually follow |
| Focus and break blocks never overlap a calendar event | Never double-booked over class or work |
| Nothing is scheduled in the past | Re-planning mid-day works |
| Every focus block ends before its task's deadline | The plan is trustworthy |
| Daily focus total ≤ daily cap, and per-task per-day ≤ per-task cap | Prevents the exhausting single-marathon pattern from the proposal |
| Work is conserved: scheduled minutes + reported-unscheduled minutes = total work | No task silently disappears |
| Chunks of a step stay in order | Part 2/3 never comes before part 1/3 |

Plus example tests for specific behaviors: work spread over ≥3 days, earliest deadline first, 10-minute buffer after class, no work in wind-down, movement right before the hardest block, blocked windows from feedback respected, bedtime after midnight, deterministic output.

## 2. Time-learning model

[`tests/unit/estimation.test.ts`](../tests/unit/estimation.test.ts) checks the math does what the research needs:

- No history → multiplier 1.0, confidence 0.
- A user who always takes 1.5× → multiplier converges near 1.5 with high confidence.
- One extreme session can't jump the multiplier to that extreme (shrinkage).
- Over- and under-estimates cancel symmetrically (log scale).
- An empty category borrows the user's overall multiplier.
- Recent behavior outweighs old behavior.
- Property: for any random history, the multiplier stays in [0.5, 4] and confidence in [0, 1).
- **Backtest**: replaying a consistent user's history, each prediction using only earlier data, the corrected error is lower than the raw-guess error. The Insights screen runs the same backtest on the real user's data, so the user can see whether the learning is helping them.

## 3. Calendar import/export

[`tests/unit/ics.test.ts`](../tests/unit/ics.test.ts): UTC, floating, and all-day dates; line folding; escaped characters; weekly classes with `BYDAY` and `UNTIL`; `COUNT`, `INTERVAL`, `EXDATE`; biweekly events; cancelled and all-day events skipped; events overlapping the window edge.

**Property:** any random set of plan blocks exported to .ics and imported again comes back with identical times and titles.

### A bug the property test caught

The round-trip property failed on its third random case: a title containing a literal backslash followed by `N`. The importer unescaped `\n` first and `\\` second, so the escaped backslash was read as a newline. It was fixed with a single-pass unescape ([`src/lib/ics.ts`](../src/lib/ics.ts) `unescapeText`). Hand-written examples would very likely have missed this.

## 4. AI integration

The model is never trusted blindly. Three layers:

1. **Structured outputs.** Every request sends a JSON schema (zod) through `output_config.format`, so the API constrains the shape of the answer.
2. **Validation.** The response is parsed and checked against the schema again; a refusal, invalid JSON, or wrong shape becomes a friendly error instead of a crash.
3. **Sanitizing.** Pure functions clamp what the model proposes before it touches state: estimates to 5–240 min, at most 10 steps, unknown categories to "other", starter sessions to 5–15 min, settings to safe ranges, blocked windows with an invalid day or time dropped.

[`tests/unit/ai.test.ts`](../tests/unit/ai.test.ts) covers the sanitizers and runs `ClaudeAssistant` against a fake `fetch` to check the real request (model, JSON-schema format, task text included) and error mapping (refusal, bad output, 401, network failure).

**Live checks** ([`tests/live/assistant.live.test.ts`](../tests/live/assistant.live.test.ts)) call the real API and check the *quality* of answers, not just the shape: 2–8 steps with sensible totals, a short first step, if-then plans in the exact "If …, then I will …" form, correct category for three sample tasks, a 5–15 min starter when stuck, "no work Friday after 5pm" producing exactly one Friday 17:00 window without touching other settings, and "days are too packed" lowering the daily limit.

```bash
ANTHROPIC_API_KEY=sk-ant-... npm run test:live
```

## 5. Built-in assistant (no API key)

[`tests/unit/localAssistant.test.ts`](../tests/unit/localAssistant.test.ts) checks the free rule-based assistant:

- Task type detection on 10 realistic titles (including traps like "CS 310 final project", which is coding, not an exam).
- Size reading: "5-page", "five page", "1,500 words", "chapters 3-6", "ch. 2, 4 and 7", and lists like "laundry, dishes and vacuum".
- Breakdowns scale with size (a 10-page paper gets 2+ hours more than a 2-page one; one step per chapter).
- If-then plans always in the "If …, then I will …." form.
- "I'm stuck" responses matched to what's in the way (overwhelmed, don't know where to start, bored, tired, phone, perfectionism).
- Schedule feedback: the same cases as the live Claude checks ("never schedule work on Friday after 5pm" → exactly one Friday 17:00 window and nothing else; "too packed" lowers the daily limit), plus weekends, whole days, daily start/end times, block and break lengths, movement on/off, several requests in one message, removing no-work times, and a clear "couldn't understand" reply that changes nothing.
- **Properties:** for any random text, the breakdown is already in sanitized form, and feedback never produces out-of-range settings or empty time windows.

An end-to-end test runs the whole flow with no API key (break down, get unstuck, schedule feedback) and asserts the browser made **zero** requests outside the app.

## 6. User interface

**Component tests** ([`tests/unit/ui.test.tsx`](../tests/unit/ui.test.tsx)) render the whole app with demo data, a fixed clock, and a fake assistant: Today's next-block card, Insights multipliers, Week with busy events, feedback changing settings, the add-task flow, the "didn't fit" notice, Focus mode logging +50% error, and the "I'm stuck" flow.

**End-to-end tests** ([`tests/e2e/app.spec.ts`](../tests/e2e/app.spec.ts)) run the production build in Chromium at desktop and phone sizes. The Claude API is intercepted at the network level (so the real SDK, request, and parsing code run), and Playwright's clock control makes time deterministic:

1. First run → welcome card → task editor.
2. AI breakdown → steps appear → Today shows first step and if-then plan → Week spreads work over ≥2 days with a movement block and nothing unscheduled.
3. Focus session that runs 40 min on a 25-min estimate → "Time's up" → summary shows +60% → writing multiplier goes up → Insights shows "guessed 25 min, took 40 min".
4. "Just 5 minutes" → "I'm stuck" → smaller step shown → 3 minutes logged against the step.
5. Plain-language schedule feedback → assistant reply shown → new blocked window in Settings.
6. Imported .ics with a weekly class → class shown on Week → first focus block starts at 12:10, after class plus the 10-minute buffer.
7. No API key: breakdown, "I'm stuck", and schedule feedback all work with the built-in assistant and zero external network requests. A rejected (401) key gives a friendly message.
8. Manual task entry without AI, required first step enforced, data survives reload, completed tasks move to Finished.
9. Plan exports to a valid .ics download.

## 7. Manual checks done during development

- Visual check of every screen in light and dark mode with demo data.
- Phone layout (Pixel 7 size) via the e2e phone project.
- Production build serves and registers the service worker.
- One real Claude request from the browser ("Study for biology final on chapters 7-10") returned a sensible 7-step breakdown in about 10 seconds.

## What is not validated

- Long-term effect on a real user's productivity (would need a multi-week self-study; the Insights backtest is the built-in way to track it).
- Calendar files with unusual recurrence rules (monthly, `BYSETPOS`): only the first occurrence is imported, and this is documented.
