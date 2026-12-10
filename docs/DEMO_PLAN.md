# Demo plan: video walkthrough (about 7 minutes)

The project is graded on **ambition**, **how complete the validation is**, and **how clear the demo is**. The video should hit all three: the personal problem and the research (why), the app working on real data (what), and the tests running (proof).

## Before recording

- [ ] `npm install`, then `npm run build && npx vite preview --port 4173` (production build, so the service worker and install prompt work).
- [ ] Decide: record with the free built-in assistant (no key), with Claude (paste your key in Settings), or show both. Showing both is a nice beat: add the same task twice and compare.
- [ ] In Settings, press **Load demo data**. This gives two weeks of history (writing runs ~1.6× long, reading is accurate) and a week of tasks and classes.
- [ ] Have a real assignment ready to add live (something from one of your current classes).
- [ ] Have a small `.ics` export of your real calendar ready (or use the demo's classes).
- [ ] Terminal open in the project folder, font size large.
- [ ] Browser zoom ~125%. Close other tabs and notifications.

Recording: OBS or the Windows Game Bar (Win+Alt+R) for the screen; record voice separately if easier. Keep each segment as its own clip so retakes are cheap.

## Script

### 1. The problem (0:00–0:45)
**Show:** the README title, or just you talking.
**Say:** I have ADHD. My pattern: I can't estimate how long work will take, so I can't split it into sittings, so I put it off and do it all at once and end up wrecked. The original proposal was a reminders app. Before building, I researched what actually helps.

### 2. What the research said (0:45–1:45)
**Show:** `docs/RESEARCH.md` summary table, scroll slowly.
**Say:** three to four highlights, each tied to a feature:
- Time estimation is impaired in ADHD and the error differs per person → the app *learns my* error instead of a fixed buffer.
- If-then plans (implementation intentions) improved self-control in ADHD studies → every task gets a tiny first step and an if-then plan.
- Exercise improves executive function short-term → movement before the hardest block.
- Delayed sleep is common → a protected wind-down.
- A 2026 study found productivity tools help with finishing, not with starting, estimating, or emotions → that's what Momentum focuses on, with no streaks and no guilt.
Mention what was cut and why: body doubling (weak evidence), Canvas and app blocking (time).

### 2b. The tutorial (optional, about 20 seconds)
**Show:** click **Tutorial** in the top bar and step through 3–4 popups (Today's next step, the if-then plan, the Week grid).
**Say:** new users get this tour on first launch. Each popup explains how the feature works, why it's there, and links the research finding behind it. It runs on sample data and puts the user's own data back afterwards. Press Skip and carry on.

### 3. Adding a real task (1:45–3:00)
**Show:** Tasks → + New task. Type a real assignment, set a deadline, add a note. Press **Break it down for me**.
**Say:** this works for free with the built-in assistant; with an API key it uses Claude. (Optionally show Settings → the "Using the built-in assistant" line.)
**Point out:** concrete steps with estimates, the under-2-minute first step, the if-then options (pick one), the kind encouragement line. Point at the line "Based on your history (×1.4), Momentum will plan …" — the estimates are adjusted by the learned multiplier. Edit one step to show you stay in control. Save.

### 4. The week plan (3:00–4:00)
**Show:** Week tab.
**Point out:** classes as Busy blocks (imported from .ics; show Settings → Import briefly), work spread across days instead of one marathon, a movement block before a hard block, wind-down every night, the daily focus total per day.
**Point out:** the calendar grid (blocks drawn on a time axis, red now line); toggle to List to show the alternative.
**Then:** type feedback, e.g. "Keep Wednesday evenings free, I have work" → Update my plan. Show the reply and the plan changing. Show the new no-work time in Settings.

### 5. Focus mode and learning (4:00–5:15)
**Show:** Today → the next block card (first step and if-then plan visible) → **Just 5 minutes** (explain: starting is the hardest part).
**Show:** the ring timer. Press **I'm stuck**, type "I don't know where to start", show the smaller step.
**Then:** press **Finished this step** (if needed, explain you're finishing early for the demo). Show the summary: your estimate, actual, signed difference, and the multiplier changing.
**Show:** the "How was your focus?" rating (explain: after 5 ratings, hard work moves to your best hours). Inside Focus mode, open "Distracting thought? Park it" and park one thought without leaving the timer.
**Show:** Insights (the button in the top bar opens it as a pop-up): multipliers per category, "Is the learning helping?" (raw error vs. corrected error from replaying history), and the trend chart where the corrected line sits below your raw guesses.

### 5b. Weekly review (about 45 seconds; trim section 3 if short on time)
**Show:** Today → "Time for your weekly review" banner → Start review. Walk the four steps: wins (kind wording, no streaks), a loose end (move its deadline or drop it), the parked thought from Focus mode becoming a task, next week's load chart → Start the week. Mention the research link: a regular planning routine is the core of CBT for adult ADHD.
**Optional:** flip the theme toggle in the top bar.

### 5c. Journal (about 20 seconds)
**Show:** the Journal tab. Write a date and a few lines, keep typing past the bottom so the writing continues on the next page, turn the page, and bookmark it.
**Say:** not every thought is a task. This is a private notebook in the app I already have open, so it's always with me. It never leaves the device.

### 5d. The design (optional, about 20 seconds)
**Show:** Today with the big green Start button, then the gear → Settings → Appearance → Motion.
**Say:** the look came from a second research pass (docs/DESIGN.md). Adults with ADHD are slowed most by eye-catching things unrelated to the task, so each screen has one obvious next action in the only accent color, there are four tabs instead of five, nothing turns red when a plan slips, and all motion can be switched off.

### 6. How it's validated (5:15–6:30)
**Show:** terminal.
- `npm test` → 175 tests pass. Open `tests/unit/scheduler.test.ts`, scroll to the property-based section: "for thousands of random weeks: no overlaps, no work during class or wind-down, deadlines met, caps respected, no work lost".
- Tell the bug story: the .ics round-trip property test found a real escaping bug on its third random case (docs/VALIDATION.md).
- `npm run test:e2e` → 32 pass (16 flows × desktop and phone), including one that runs everything with no API key and checks the browser made zero outside requests. Optionally run one headed: `npx playwright test -g "focus session" --headed --project=desktop` so viewers see the browser drive itself.
- Mention the live checks against the real Claude API (`npm run test:live`) that check answer quality, and that `npm run test:all` runs everything in one command.

### 7. Wrap-up (6:30–7:00)
**Show:** the app on your phone (installed), or the GitHub repo page.
**Say:** what you'd add next (live Google Calendar sync, Canvas import, notifications, a few weeks of self-study data in Insights), and what you learned building it with coding agents (writing tests first for the scheduler, property tests catching what examples miss, mocking the AI at the network level).

## Backup plan

If the API is slow or down while recording: clear the key in Settings and use the free built-in assistant, which answers instantly. The demo data already contains the learning history.

## Submission checklist

- [ ] Video uploaded (YouTube unlisted or IU Kaltura), link added to the top of README.md
- [ ] Repo pushed to GitHub
- [ ] Repo link submitted on Canvas
