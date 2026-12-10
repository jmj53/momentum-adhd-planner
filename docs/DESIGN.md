# Visual design

Momentum's look ("Warm paper") comes from a research pass on how interfaces should be laid out for adults with ADHD. The full report, with every claim graded by strength of evidence, is [reports/ADHD friendly UI design.md](../reports/ADHD%20friendly%20UI%20design.md). This page lists what was decided and why.

## The rule behind it

Adults with ADHD are slowed down most by **eye-catching things that have nothing to do with the task**, and a clear, dominant main task protects attention (Forster 2013; Tran et al., CHI 2024). So the goal is not "as empty as possible" but **one obvious next action per screen, and nothing decorative competing with it**. The other strong finding is emotional: much higher emotional reactivity (g ≈ 1.2) means a missed plan must never look or sound like a failure.

## Decisions

| Area | What Momentum does | Why |
|---|---|---|
| Palette | Cream background (`#f6f1e7`), ink text (`#2b2a26`), one deep-green accent (`#0f6e56`) used only for the action to take now. Warm dark mode (`#1b1915`, accent `#5dc8a2`). | One accent keeps the "do this now" button the most salient thing on screen. Matches the paper journal. |
| Contrast | Every text color passes WCAG AA 4.5:1 on both the page and card backgrounds, in both themes (table below). | The old blue accent measured 4.34:1 on white and failed. |
| No red for slipped work | No "overdue" or "missed". Unfinished work is quietly rescheduled. The Week "now" line uses the accent, not red. Red is kept for destructive buttons (Delete, Erase). | Emotional dysregulation; participants in ADHD studies preferred neutral wording and soft colors over red markers. |
| Navigation | 4 bottom tabs (Today, Tasks, Week, Journal). Settings is a gear in the top bar, next to Insights (a pop-up), Tutorial and the theme toggle. | W3C COGA: five or fewer main choices; Material: 3 to 5 bottom tabs. Settings and Insights are visited rarely. |
| Today | The "now" card has a full green border, a larger title, and a full-width Start button at least 48px tall. | The main feature should be much bigger than anything else (COGA). |
| Type | System sans-serif for interface text at 16px with 1.5 line height; a serif (Georgia) for headings and the journal; no text that people need to read below 12px; no italics or all-caps for emphasis. | Readability research (mostly dyslexia and general readers): sans-serif body, 1.5 spacing, avoid italics. Serif headings give the paper feel without affecting body text. |
| Journal | 18px writing on 30px lines (1.67 line height), cream paper, page turn shortened from 650 ms to 380 ms. | Readability gains up to about 18px; transitions should stay within about 200 to 400 ms. |
| Motion | New **Motion** setting (Settings → Appearance): match device, reduce (no animations at all), or full. | WCAG 2.3.3: interaction-triggered motion must be possible to turn off. |
| Focus ring | The ring moves once a minute instead of sweeping continuously, and a quiet line appears in the last five minutes ("A good moment to find a stopping point"). | Continuous peripheral motion pulls attention; a warning before a transition helps time blindness. |
| Insights wording | "How far off your raw guesses usually are" instead of "Average error". | Frame estimate gaps as learning, not as mistakes. |
| Tutorial | Unchanged: 30 steps. | Kept thorough for the course demo. The research suggests a shorter path to the first focus block, so this may be revisited later. |

## Contrast (WCAG relative luminance)

| Color | Light: on page / on card | Dark: on page / on card |
|---|---|---|
| Text | 12.8 / 14.1 | 14.5 / 13.0 |
| Muted text | 5.6 / 6.2 | 7.7 / 6.9 |
| Accent (links, labels) | 5.5 / 6.1 | 8.6 / 7.7 |
| Button label on accent | 6.2 (white on green) | 8.3 (dark on mint) |
| Journal ink on paper | 14.0 | 11.9 |

## What the research could not settle

There is almost no controlled study of palettes, dark mode, tab counts or timer designs with adults who have ADHD. Most specific numbers above come from accessibility guidelines (WCAG, W3C COGA), dyslexia research, or studies of general users. They are reasonable defaults, not proven ADHD effects.
