# Research: What Helps People with ADHD Get Work Done

This document summarizes the research used to design **Momentum**, an ADHD productivity assistant. Each finding is followed by the design decision it drives. Where the evidence is weak or mostly anecdotal, the doc says so, and the feature is built to be adjustable instead of fixed.

## Summary

| # | Finding | Strength of evidence | Design decision |
|---|---------|---------------------|-----------------|
| 1 | Time estimation and time perception are impaired in ADHD ("time blindness") | Moderate (meta-analyses, mostly children; mixed in adults) | Learn the user's personal estimate-vs-actual ratio and correct future plans with it; show time visibly |
| 2 | Feedback on timing errors improves estimate accuracy | Moderate (lab timing studies) | After every session, show "you guessed X, it took Y" and how the correction factor changes |
| 3 | Steep delay discounting / delay aversion drives procrastination | Moderate–strong for discounting; small for procrastination link | Break distant deadlines into near-term chunks with immediate, visible wins (progress, streak-free points) |
| 4 | Implementation intentions ("If it is X, then I will Y") improve inhibition, delay of gratification, and task performance in ADHD | Moderate (several controlled studies, mostly children) | Every scheduled chunk has an if-then plan and a concrete first step |
| 5 | CBT for adult ADHD works largely through concrete compensatory skills: one calendar + one task list, prioritizing, breaking tasks down | Strong (RCTs, e.g. Safren et al. 2010) | One place for tasks and calendar; required "break it down" step; daily planning ritual |
| 6 | Externalizing time and cues at the "point of performance" | Theory-driven (Barkley); widely used clinically | Big visual countdown timer, a "Now" screen that shows only the current task |
| 7 | Acute moderate exercise improves executive function short-term | Moderate (meta-analyses in children; small adult pool) | Schedule short movement blocks, preferably before hard work blocks |
| 8 | Delayed circadian rhythm is common in adult ADHD; coached sleep-timing changes help | Moderate (RCTs of chronotherapy + coaching) | Protect a wind-down window and fixed wake time; never schedule work into it |
| 9 | Standard productivity tools fit ADHD poorly; they help with finishing but not with starting, estimating, or emotions | Emerging (qualitative HCI, 2026) | Focus on task initiation, estimation, and low-shame design; minimal setup |
| 10 | Fixed Pomodoro vs flexible sessions | Weak (no controlled ADHD studies) | Default focus length adapts to the user; user can extend when in flow |
| 11 | Body doubling | Weak/mixed (small HCI studies) | Out of scope for v1; noted as future work |

## Findings in detail

### 1. Time blindness is real, but it varies by person
Meta-analyses find that people with ADHD show deficits in time estimation and time production, read by some authors as an "accelerated internal clock" ([PMC6556068](https://pmc.ncbi.nlm.nih.gov/articles/PMC6556068), [PMC5357633](https://pmc.ncbi.nlm.nih.gov/articles/PMC5357633)). Barkley describes a "temporal myopia" toward future events ([PubMed 9276836](https://pubmed.ncbi.nlm.nih.gov/9276836/)). Adult results are mixed and depend heavily on the task ([PMC8293837](https://pmc.ncbi.nlm.nih.gov/articles/PMC8293837)). Students in general misjudge how long academic work will take ([Frontiers 2022](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.925812/pdf)).

**Decision:** Because the error differs a lot between people (and between task types), the app does not use a fixed buffer. It learns a **personal correction factor per task category** from the user's own estimate-vs-actual history and uses it when scheduling. This directly targets the problem in the original proposal: "I can never estimate how long something should take me."

### 2. Feedback on timing errors improves accuracy
In timing experiments, feedback after each trial makes estimates more accurate and precise ([Bader & Wiener 2021, PubMed 33858970](https://www.pubmed.gov/33858970/)), and *signed* feedback (over vs under) is needed to correct bias ([Wearden & Farrar 2007](https://www.keele.ac.uk/media/keeleuniversity/facnatsci/schpsych/weardenpublications/JWactapsychologiaarticle2007.pdf), [PMC12331858](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12331858/)).

**Decision:** After each session the app shows a signed comparison ("you estimated 30 min, it took 45: +50%") and an **Insights** view of estimate accuracy over time.

### 3. Delay aversion: far-off rewards don't motivate
People with ADHD discount delayed rewards more steeply ([PMC11971471](https://pmc.ncbi.nlm.nih.gov/articles/PMC11971471)), and higher discounting is linked to more procrastination ([PMC10070913](https://pmc.ncbi.nlm.nih.gov/articles/PMC10070913/)). Adding stimulation during a delay reduced the preference for immediate rewards ([PubMed 17076754](https://pubmed.ncbi.nlm.nih.gov/17076754/)).

**Decision:** A deadline two weeks away is invisible, so the app turns it into **chunks due today**, each with a progress bar. Finishing a chunk gives immediate feedback. There are **no streaks that break**: missing a day doesn't wipe progress, because shame-driven designs work against emotional regulation (finding 9).

### 4. If-then plans (implementation intentions)
Children with ADHD who formed if-then plans reached typical levels of response inhibition on a Go/NoGo task, improved delay of gratification, and made fewer errors on working-memory tasks ([Gawrilow & Gollwitzer 2008](https://www.socmot.uni-konstanz.de/publications/implementation-intentions-facilitate-response-inhibition-adhd-children); [Gawrilow, Gollwitzer & Oettingen 2011](https://www.socmot.uni-konstanz.de/sites/default/files/Gawrilow_Gollwitzer_Oettingen_Executive_Function_JSCP_2011.pdf); [2011 delay study](https://www.socmot.uni-konstanz.de/sites/default/files/Gawrilow_Gollwitzer_Oettingen_Delay_2011-2.pdf)). Mental contrasting combined with implementation intentions helped students at risk for ADHD most ([Gawrilow et al. 2013](https://www.socmot.uni-konstanz.de/sites/default/files/Gawrilow_et_al_2012_Mental_contrasting_with_implementation.pdf)).

**Decision:** When a task is added, the app asks for (a) a **tiny first step** ("open the doc and write the title") and (b) an optional **if-then obstacle plan** ("If I want to check my phone, then I'll put it in the other room"). Both are shown at the start of each session.

### 5. CBT skills: one system, prioritize, break it down
In the Safren et al. randomized trial (86 medicated adults), CBT beat relaxation + education; its first module is building a single calendar + task-list system, prioritizing tasks, and problem solving ([PMC2909688](https://pmc.ncbi.nlm.nih.gov/articles/PMC2909688)). Meta-cognitive therapy targeting time management and planning also worked in an RCT ([PubMed 20231319](https://pubmed.ncbi.nlm.nih.gov/20231319/)). A 2025 RCT of a CBT-informed app (N=154) found improvements were partly explained by changes in organization, time management, and planning ([PMC12018340](https://pmc.ncbi.nlm.nih.gov/articles/PMC12018340/)).

**Decision:** The app is the **single** place for tasks and the schedule, with a short **daily plan** step (pick today's top 3) and a required breakdown of large tasks into subtasks.

### 6. Make time visible at the point of performance
Barkley's model holds that ADHD behavior is controlled by the immediate context, so time and goals should be made physical and visible where the work happens ([PubMed 9276836](https://pubmed.ncbi.nlm.nih.gov/9276836/); clinical summaries such as [Simply Psychology](https://www.simplypsychology.org/adhd-future-blindness.html)). This is theory and clinical practice, not a trial.

**Decision:** A **Focus mode** with a large shrinking visual timer (not just digits), the current task, its first step, and its if-then plan, and nothing else on screen.

### 7. Movement before hard work
Meta-analyses find moderate-to-vigorous exercise improves executive functions in children and adolescents with ADHD, both as single sessions and longer programs ([PMC8141166](https://pmc.ncbi.nlm.nih.gov/articles/PMC8141166)); a 2025 adult meta-analysis found acute exercise helps inhibitory control, from a small pool of 14 studies ([PMC11907377](https://pmc.ncbi.nlm.nih.gov/articles/PMC11907377/)).

**Decision:** The scheduler places short **movement blocks** in the week and prefers putting one before the day's hardest work block.

### 8. Sleep: protect a consistent wake time and wind-down
Most adults with ADHD have a delayed circadian rhythm ([PMC8534229](https://pmc.ncbi.nlm.nih.gov/articles/PMC8534229)). A 2022 RCT found that behavioral coaching was needed alongside chronotherapy to actually advance sleep times ([PubMed 36181304](https://pubmed.ncbi.nlm.nih.gov/36181304/)); morning light has the most support ([PubMed 28327443](https://pubmed.ncbi.nlm.nih.gov/28327443/)).

**Decision:** The user sets a target bedtime and wake time. The scheduler **never places work in the wind-down window** before bed, and the app nudges a wind-down. It does not try to be a sleep tracker.

### 9. Mainstream tools help finishing, not starting
A 2026 interview + speed-dating study with 42 adults with ADHD found productivity tools are seen as much less effective by ADHD users, because they focus on completion and offer little support for **task initiation, time estimation, or emotional regulation** ([arXiv 2603.17258](https://arxiv.org/abs/2603.17258)). A CHI '26 paper on students with ADHD points to the same gap ([arXiv 2602.09381](https://arxiv.org/abs/2602.09381)).

**Decision:** These three gaps are the app's core: first steps + "just 5 minutes" start button (initiation), learned estimates (estimation), and kind, non-punishing language with no broken streaks or red overdue walls (emotion). Setup must be minimal.

### 10. Session length: no evidence for a fixed Pomodoro
No controlled studies compare Pomodoro and flexible sessions in ADHD; most guidance is anecdotal.

**Decision:** Default focus block is 25 min, but the app adjusts the default from how long the user actually stays in sessions, and offers "keep going" when time runs out.

### 11. Body doubling: promising but unproven
Small HCI studies report mixed results ([arXiv 2509.12153](https://arxiv.org/abs/2509.12153)). **Out of scope** for this version; listed as future work.

## What changed from the original proposal

| Proposal | Research-driven change |
|----------|------------------------|
| Schedule work in chunks | Kept, and chunk sizes now come from a **learned personal correction factor**, not a guess |
| Schedule breaks, exercise, leisure, chores, sleep | Kept; exercise is placed **before** hard work; sleep is a protected window, not a goal score |
| Feedback on weekly schedule | Kept, plus **per-session** estimate-vs-actual feedback (faster learning loop) |
| Track time to learn | Kept and made central |
| *(not in proposal)* | **Task initiation** support: tiny first step, if-then plans, "just 5 minutes" start |
| *(not in proposal)* | **Low-shame design**: no breaking streaks, kind rescheduling of missed blocks |
| Canvas, app blocking | Deferred: high effort and not where the strongest evidence is |
