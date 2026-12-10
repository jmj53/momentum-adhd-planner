# Interface Structure and Cognitive Load for ADHD Users (planner / focus timer / journal app)

Evidence tags used throughout: **[PEER]** peer-reviewed study, **[GUIDE]** official guideline or standard (W3C, platform design system), **[EXPERT]** expert or practitioner opinion (NN/g, CHADD, clinicians), **[ANEC]** anecdote, community or press reporting. "(children)" means the evidence comes from children. "(non-clinical)" means trait-level samples without a diagnosis.

Method note: about 18 search and fetch calls. The W3C COGA document was read directly in several parts. Several peer-reviewed sources were reachable only as abstracts or indexed snippets (PMC served a CAPTCHA page), so exact sample sizes and effect sizes are flagged where they could not be checked.

## Q1. What do HCI and psychology studies say about ADHD, visual clutter, peripheral distraction, working memory and task switching?

### Takeaway
Adults with ADHD are measurably more disrupted by salient, task-irrelevant visual items, such as decorative images placed in the display. Working memory is moderately reduced (d about 0.5). Raising the relevance or "load" of the main task reduces that distraction. Design implication: remove decoration and irrelevant motion from task screens, and make the one current task visually dominant, rather than relying on "calm" blank space alone.

### Cited Findings
- **[PEER, adults]** Forster, Robertson, Jennings, Asherson & Lavie (2013), *Neuropsychology*. Adults with ADHD and age- and IQ-matched controls searched for letters while ignoring salient, irrelevant cartoon images. The distractors "produced a significantly greater interference effect on the search RTs for the adults with ADHD." High perceptual load in the main task cut that interference in the ADHD group as effectively as in controls. The authors frame the paradigm as matching everyday ADHD distraction. Sample size was not verified (abstract only). — [Plugging the Attention Deficit (PMC)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3906797/); [UCL Discovery](https://discovery.ucl.ac.uk/id/eprint/1425379/)
- **[PEER, adults]** Stevens et al. (2012), *JINS*. Adults with ADHD had elevated thresholds for crowded displays, which the authors attribute to perceptual interference rather than a spatial-selection deficit. This is relevant to dense, crowded layouts. Known from the abstract only. — [Increased sensitivity to perceptual interference in adults with ADHD (Cambridge)](https://resolve.cambridge.org/core/journals/journal-of-the-international-neuropsychological-society/article/abs/increased-sensitivity-to-perceptual-interference-in-adults-with-attention-deficit-hyperactivity-disorder/5ED8DDAE20A452827C9772762A3AC9B2)
- **[PEER, non-clinical adults]** Panagiotidi, Overton & Stafford (2017), *Perception* 46(6). Participants with high self-reported ADHD-like traits were more sensitive to far-peripheral visual distractors. At an 80 ms lead, the distractors acted as cues and actually sped up the high-trait group. The authors propose "hyper-responsiveness" of the superior colliculus to peripheral stimuli, but that mechanism was not tested. The direct "peripheral = harmful" effect is therefore not shown; what is shown is heightened sensitivity to the periphery. — [White Rose eprints](https://eprints.whiterose.ac.uk/107199/)
- **[PEER, review]** A recent review notes that eye-tracking is rarely used to study visual search in ADHD, so evidence on gaze and layout is thin. — [PMC12330872](https://pmc.ncbi.nlm.nih.gov/articles/PMC12330872)
- **[PEER, adults, HCI]** Tran et al., CHI 2024, "Discovering Accessible Data Visualizations for People with ADHD." Pictograms in charts significantly slowed the responses of people with ADHD because they diverted attention from the key data. Taken from a search snippet; the full paper was not read. — [ResearchGate record](https://www.researchgate.net/publication/380520785_Discovering_Accessible_Data_Visualizations_for_People_with_ADHD)
- **[PEER, adults, HCI, recent]** Reading-interface study, ACM 2025/26 ("Reading with Diversity in Mind: Pupillometry and Typography…"). Participants with ADHD named advertisements, notifications and continuous scrolling as risks to reading engagement, and 80% preferred to have control over the reading interface design. Taken from a snippet. — [ACM DL](https://dl.acm.org/doi/10.1145/3772363.3799383)
- **[PEER, preprint, adults]** FocusView (arXiv 2025), a customizable video interface for viewers with ADHD. The findings point to reducing the number of options, because customization itself can distract. Taken from a snippet. — [arXiv 2511.01248](https://arxiv.org/pdf/2511.01248)
- **[PEER, adults, meta-analysis]** Alderson et al. (2013), 38 studies of adult ADHD working memory. Between-group effects were "moderate," cited elsewhere as about 0.55 (verbal) and 0.49 (visuospatial). — [PubMed 23688211](https://pubmed.ncbi.nlm.nih.gov/23688211/)
- **[PEER, umbrella review]** Pievsky & McGrath (2018), 34 meta-analyses. Working memory was among the largest deficits (about 0.54 unweighted), with bigger group differences in children and adults than in adolescents. — [PubMed 29106438](https://pubmed.ncbi.nlm.nih.gov/29106438/)
- **[PEER, adults]** A 2023 meta-analysis found that computerized working-memory training in adults with ADHD did not significantly improve symptoms or cognitive outcomes. Implication: the app should compensate for working memory, not try to "train" it. — [PubMed 36977764](https://pubmed.ncbi.nlm.nih.gov/36977764/)
- **[PEER, critical review, HCI]** Spiel, Hornecker, Williams & Good, CHI 2022, "ADHD and Technology Research – Investigated by Neurodivergent Readers." The review finds that research mostly frames ADHD as a problem to fix, often in solutionist and paternalistic ways that suppress traits disruptive to neurotypical norms, and that people with ADHD are rarely involved in the research. — [UvA PDF](https://pure.uva.nl/ws/files/127913952/3491102.3517592.pdf); [DBLP](https://dblp1.uni-trier.de/rec/conf/chi/SpielHWG22.html)
- **[PEER, scoping review, 2026 preprint]** Assistive-technology research for ADHD "seems still to be focusing mostly on children," which leaves a gap for adults. — [arXiv 2601.21791](https://arxiv.org/html/2601.21791v1)
- **[PEER, adults, HCI]** CHI 2025 interview study with adults with ADHD ("My Brain Is Like Cooked Spaghetti") recommends personalization and accessible design for GenAI and ADHD tools. Taken from a snippet. — [ACM DL](https://dl.acm.org/doi/10.1145/3821650)
- **[EXPERT/ANEC]** Task switching: a CHADD article reports a Stanford result that people with ADHD were no worse at multitasking and less stressed by interruption. The widely quoted "about 23 minutes to resume" figure comes from general-population research, not ADHD research. — [CHADD: Can You Really Multitask?](https://chadd.org/attention-article/can-you-really-multitask/)

### Inferences
- The strongest adult evidence (Forster et al. 2013; Tran et al. CHI'24) concerns **salient, irrelevant visuals**: images, pictograms, mascots, badges and promotional cards. On task screens such as a focus timer or the journal-writing view, purely decorative imagery and animation are the first things to cut.
- The perceptual-load finding suggests that an **engaging, dominant primary element** (a large timer, the current task in large type) may protect focus better than an empty screen. "Minimal" should mean "nothing irrelevant," not "nothing at all." This is an extrapolation from lab tasks.
- With working memory about half a standard deviation lower, screens should not require users to carry information from one screen to the next. Show context (task name, step, time left) on the screen where it is needed.
- Customization helps (80% wanted control), but a large settings surface is itself a distraction (FocusView). Offer a few well-chosen presets rather than many toggles.

### Gaps
- No peer-reviewed study was found that tests a specific item count (for example "show 3 vs 7 tasks") with adult ADHD users in a productivity app.
- No ADHD-specific study of interruption resumption lag in software was retrieved. Gawrilow et al. (2011), "Multitasking in adults with ADHD," exists, but its results were not read.
- Full texts of Forster 2013, Stevens 2012 and Tran 2024 were not read. Sample sizes and effect sizes were not verified.

## Q2. What do W3C COGA and WCAG 2.2 say that applies?

### Takeaway
COGA (W3C Group Note, 2021) is the most concrete official source. Its "Help Users Focus" objective calls for **five or fewer main choices per screen**, removing unnecessary content, short critical paths, controllable interruptions, and reminders set only at the user's request. "Support Simplification" says a simple app typically has **3–6 functions** and that non-essential features should be hidden behind an easy-to-reach full version. COGA explicitly names AD(H)D among the groups it serves.

### Cited Findings (all [GUIDE]; source: [W3C COGA, Making Content Usable for People with Cognitive and Learning Disabilities](https://www.w3.org/TR/coga-usable/) unless noted)
- Scope: the abstract lists AD(H)D as a neurodiversity example. The glossary describes it as "difficulty focusing on a single task." Section 2.2 says people "who have issues with keeping or regaining focus" need headers and signposts.
- **Objective 5, Help Users Focus (intro):** "Avoid using any content or elements that distract users or interrupt them"; "consider removing content the user will find unnecessary." An earlier draft adds that if users get distracted, headings and breadcrumbs help restore context — [COGA 2020 draft](https://www.w3.org/TR/2020/WD-coga-usable-20200717/).
- **4.6.1 Limit Interruptions:** "Providing an easy way to control interruptions, reminders, and changes in content." Use: "Tasks without interruptions." Avoid: a subscribe pop-up that "must be closed for the user to continue." Section 3.5.1 says users need tasks "to not have distractions" and need a way to turn distractions off easily.
- **4.6.2 Make Short Critical Paths:** "Streamline processes and workflows so that they include only the minimally necessary steps"; "Separate out optional steps that are supplemental but not required." Use: "Short navigation to key features." Avoid: "Long navigation for the most used features."
- **4.6.3 Avoid Too Much Content:** "Provide users with five or less main choices on each screen and remove unnecessary content." "Extra links that do not relate to the main purpose of the page should be limited to the footer section." Use: "The main feature is much bigger than anything else." Avoid: "Too much text, long menus…"
- **4.6.4 Provide Information So a User Can Complete and Prepare for a Task:** "Emphasize the start of important tasks"; "Provide a generous estimate of time required…"; "Break the task into steps"; "Visual cues when a user starts a task."
- **4.3.4 Make it easy to find the most important actions and information:** "Important controls and features that are visible without the need to scroll the page"; "Critical information that visually stands out from other less important information."
- **4.4.10 Use White Spacing:** "Put white space around objects and text…" but "Do not add so much white space that important content cannot be seen above the scroll."
- **4.5.1 Ensure Controls and Content Do Not Move Unexpectedly:** "Make sure controls and content remain in place and do not move, unless the user initiates the movement." "Links in a list shifting positions" is listed as a failure.
- **4.5.2 Let Users Go Back:** "Always let the user return to a previous point"; "The user should never lose their work if they press back."
- **4.7.5 Do Not Rely on Users Calculations or Memorizing Information:** "Each step in a process should contain the information necessary to allow a user to proceed"; "Inform users of where they are in the process, for example, through a step indicator." Avoid: "Requiring the user remember a code or a category from a previous step."
- **4.8.7 Provide Reminders:** "Make it easy for the user to set a reminder for date and time sensitive events"; "Reminders must be set only at the user's request"; "Always give the option to set a reminder at the end of the task so that the user does not get interrupted"; "It is essential not to add unwanted reminders." Section 3.7.2 says users should control when reminders are sent and how often.
- **4.9.1 Let Users Control When the Content Moves or Changes:** "changes of context, functionality, settings, route, and orientation are initiated only by user request"; "provide an easily available mechanism to go to previous context."
- **4.9.3 Support Simplification:** "Remove or hide features that most users do not use or that are not essential"; "Make sure it is easy to get back to the full featured version"; "Typically, a simple application has 3 to 6 functions." It also proposes marking critical-path content (`data-simplification="critical"`).
- **4.9.4 Support a Personalized and Familiar Interface:** allow presentation preferences such as font, size, spacing and contrast, and allow "a rollback to a previous interface that the user is familiar with."
- Other relevant pattern names under Objective 1/2: 4.2.2 Use a Familiar Hierarchy and Design; 4.2.3 "Use a consistent visual design across groups of pages"; 4.2.4 Make Each Step Clear (breadcrumbs, a "how I got here" button); 4.3.2 Make the Site Hierarchy Easy to Understand and Navigate; 4.5.5 Make it Easy to Undo Form Errors; 4.5.9 Avoid Data Loss and "Timeouts"; 4.5.10 Provide Feedback.
- **WCAG 2.2 (normative SCs) [GUIDE]:**
  - SC 2.2.4 **Interruptions (AAA)**: interruptions can be postponed or suppressed by the user, except those involving an emergency. — [Understanding 2.2.4](https://www.w3.org/WAI/WCAG22/Understanding/interruptions.html)
  - SC 3.2.3 **Consistent Navigation (AA)**: navigation repeated across pages appears in the same relative order. — [Understanding 3.2.3](https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html)
  - SC 3.2.6 **Consistent Help (A, new in 2.2)**: help mechanisms appear in the same relative order across pages. — [Understanding 3.2.6](https://www.w3.org/WAI/WCAG22/Understanding/consistent-help.html)
  - SC 3.3.7 **Redundant Entry (A, new in 2.2)**: information already entered is auto-populated or selectable rather than re-entered. — [Understanding 3.3.7](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html)
  - SC 2.2.2 **Pause, Stop, Hide (A)**: moving or auto-updating content can be paused. — [Understanding 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)
  - The WCAG SC wording comes from my knowledge of the standard; the Understanding pages were not re-fetched in this session.

### Inferences
- In app terms: at most **5 primary choices per screen**, **3–6 core functions** overall (for example Today/Plan, Focus, Journal, plus Settings/Insights as secondary), and one visually dominant primary action ("main feature much bigger than anything else").
- "Above the fold" matters. The current task and the start-focus control should be visible without scrolling, so do not let generous white space push them down.
- No layout shifting. In a task list, completing or reordering items should not make other targets jump under the user's finger without an animation the user started. This is relevant to auto-sorting planners.
- Each screen should restate its context, for example "Focusing on: Essay draft · 18:42 left · step 2 of 4."
- Reminders should be opt-in, created at the end of a task, and user-controlled in frequency.

### Gaps
- COGA is a W3C Group Note (non-normative, 2021). Its "five or less" and "3 to 6 functions" figures are expert-consensus numbers, not tested thresholds. No source tying them to an experiment was found.
- The full text of patterns 4.3.1–4.3.3 (hierarchy depth, page structure) was not retrieved. No explicit COGA limit on navigation depth was found.
- GOV.UK and NHS neurodivergent guidance was not reached in this pass.

## Q3. Progressive disclosure vs. "out of sight, out of mind": how should they be balanced?

### Takeaway
Progressive disclosure (NN/g) is well supported for reducing errors and complexity: show what users frequently need up front and keep it to two levels at most. For ADHD, though, items that need action (due tasks, the current plan) must stay visible, because hidden things tend to be forgotten. That rule rests on expert and clinical opinion; there are no controlled studies. The resolution is to hide *features and settings* and keep *commitments and next actions* in view, in one designated place.

### Cited Findings
- **[EXPERT, foundational 2006]** Jakob Nielsen (NN/g): progressive disclosure means to "defer advanced or rarely used features to a secondary screen." It "improves 3 of usability's 5 components: learnability, efficiency of use, and error rate." "You have to disclose everything that users frequently need up front." Designs with more than two levels "typically have low usability because users often get lost." Prioritize with frequency-of-use data plus observational testing. — [NN/g Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- **[GUIDE]** COGA 4.9.3: hide non-essential features but keep the full version easy to reach. COGA 4.3.4: important controls must be visible without scrolling. — [W3C COGA](https://www.w3.org/TR/coga-usable/)
- **[EXPERT]** "Object permanence" in ADHD is a metaphor people use for losing awareness of things not currently visible; it is not a formal clinical finding. — [Simply Psychology](https://www.simplypsychology.org/object-permanence-and-adhd.html)
- **[EXPERT]** CHADD on prospective memory: reminders that are "impossible to miss and meaningful to you" work best. Smart assistants, repeating calendar events and location-based reminders can act as external prospective-memory systems. — [CHADD: Remembering the Future](https://chadd.org/?p=70609)
- **[EXPERT/ANEC]** Practitioner guidance warns that too many visible reminders backfire. It recommends one designated spot for must-see reminders with the rest of the area kept clear. This advice is about physical space and is extrapolated to UI. — [Rula: ADHD object permanence](https://www.rula.com/blog/adhd-object-permanence); [ADHD Weasel](https://adhdweasel.substack.com/p/adhd-clutter-tips)
- **[EXPERT, book chapter]** Kolberg & Nadeau, "Out of sight, out of mind (OOSOOM)" chapter in *ADD-Friendly Ways to Organize Your Life*. — [Taylor & Francis](https://www.taylorfrancis.com/chapters/mono/10.4324/9781315640679-19/sight-mind-oosoom-remembering-remember-judith-kolberg-kathleen-nadeau)

### Inferences
- **Hide:** settings, analytics/insights, templates, archive, advanced scheduling options, rarely used fields (behind "More" or a sheet). One level of disclosure, two at most.
- **Never hide:** today's committed tasks, the current or next action, overdue items, a running timer, and unfinished journal prompts. Show them on the home screen in one consistent "must-see" zone (for example "Now / Next" plus a small count of "Later" items), not scattered badges everywhere.
- Collapsed sections should show a **count and the first item** (for example "Inbox · 4 — Email advisor…") so hidden content keeps a visible trace. This is a design inference, not an evidence-based rule.

### Gaps
- No peer-reviewed study was found comparing collapsed vs. always-visible task lists (or similar) for ADHD users. The "out of sight, out of mind" claim rests on clinical and expert opinion and self-report.

## Q4. Notifications: what do interruptions cost for ADHD, when do reminders help, and how should they be designed?

### Takeaway
Experimental evidence (general student population) shows that frequent phone notifications increase ADHD-like inattention and hyperactivity symptoms. W3C guidance requires interruptions to be user-controllable and reminders to be user-initiated. Adults with ADHD report that self-set calendar reminders are helpful. Design for few, user-scheduled, actionable reminders and silence during focus sessions.

### Cited Findings
- **[PEER, college students, non-clinical]** Kushlev, Proulx & Dunn (CHI 2016), "Silence your phones." 221 University of British Columbia students spent one week with notifications maximized and one week minimized (randomized order). They reported more inattention and hyperactivity on the 18 DSM adult ADHD symptom items during the high-interruption week. The authors caution that the findings suggest "neither that smartphones can cause ADHD nor that reducing smartphone notifications can treat ADHD." — [UVA Today](https://news.virginia.edu/node/213646); [UBC News](https://news.ubc.ca/2016/05/30/using-smartphone-excessively-gives-you-faux-adhd/)
- **[PEER, adults with ADHD, HCI]** Reading study participants with ADHD named notifications as a risk to engagement. — [ACM DL](https://dl.acm.org/doi/10.1145/3772363.3799383)
- **[GUIDE]** WCAG 2.2 SC 2.2.4 Interruptions (AAA): users can postpone or suppress non-emergency interruptions. — [W3C Understanding 2.2.4](https://www.w3.org/WAI/WCAG22/Understanding/interruptions.html). COGA 4.6.1: provide "an easy way to control interruptions, reminders, and changes in content." COGA 4.8.7: "Reminders must be set only at the user's request"; offer reminder-setting at the *end* of a task; avoid unwanted reminders. — [W3C COGA](https://www.w3.org/TR/coga-usable/)
- **[EXPERT]** CHADD: effective reminders are "impossible to miss and meaningful." — [CHADD](https://chadd.org/?p=70609)
- **[ANEC]** Adults with ADHD interviewed by VICE: one relies on calendar-app reminders "to remind myself to do some things others find natural"; another says people with severe ADHD may avoid smartphones altogether. — [VICE](https://www.vice.com/sv/article/smartphone-notifications-when-you-have-adhd/)
- **[EXPERT]** General interruption research is often cited for roughly 23 minutes to fully resume a task. It is not ADHD-specific. — [CHADD](https://chadd.org/attention-article/can-you-really-multitask/)

### Inferences
- Default to **no promotional or engagement notifications** (streak nags, "come back" pings).
- Send only **user-created, time-bound reminders**, each with a clear action ("Start: Essay draft — 25 min" with Start / Snooze 10 / Reschedule).
- **Suppress all app notifications during a focus session** except the session-end signal. Batch non-urgent items into a user-chosen digest time.
- Every reminder should be snoozable and dismissible in one tap, with user control over frequency (COGA 3.7.2). Offer reminder creation at the end of task entry, not as a mid-task pop-up.

### Gaps
- No controlled study was found of notification frequency or format in adults *with diagnosed ADHD*. The Kushlev study used a general student sample.
- No evidence was found comparing reminder modalities (sound vs. vibration vs. banner) for ADHD.

## Q5. Navigation: tab count, consistency, predictability, and hierarchy depth

### Takeaway
Platform guidance caps bottom navigation at 3–5 top-level destinations. COGA asks for short paths to key features, a familiar hierarchy, consistent design, and a way back. WCAG requires navigation to stay consistent. NN/g warns that more than two disclosure levels gets users lost. For an ADHD productivity app: 3–4 tabs, flat (at most 2 levels), identical placement on every screen, and the primary action reachable in one tap.

### Cited Findings
- **[GUIDE]** Material Design: the bottom navigation bar provides access to "3-5 top-level destinations." Use tabs if there are fewer than 3. More than 5 places tap targets too close together. Avoid truncating labels, because it "may hinder comprehension." — [Material bottom navigation (M1)](https://m1.material.io/components/bottom-navigation.html); [material.io](https://material.io/components/bottom-navigation)
- **[GUIDE]** WCAG 2.2 SC 3.2.3 Consistent Navigation (AA) and SC 3.2.6 Consistent Help (A). — [W3C Understanding 3.2.3](https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html); [3.2.6](https://www.w3.org/WAI/WCAG22/Understanding/consistent-help.html)
- **[GUIDE]** COGA: 4.6.2 "Short navigation to key features," avoid "Long navigation for the most used features"; 4.2.2 Use a Familiar Hierarchy and Design; 4.2.3 consistent visual design; 4.2.4 breadcrumbs or a "how I got here" cue; 4.5.2 always let users go back without losing work; 4.9.1 no context changes unless the user asks. — [W3C COGA](https://www.w3.org/TR/coga-usable/)
- **[EXPERT]** NN/g: more than two levels of disclosure "typically have low usability because users often get lost." — [NN/g](https://www.nngroup.com/articles/progressive-disclosure/)

### Inferences
- **Tab count:** 3–4 tabs (for example Today · Focus · Journal, plus optional Plan/Calendar). Move Insights, Settings, Inbox and Tutorial to a header icon or sheet rather than additional tabs. This fits both Material's 3–5 and COGA's "five or less main choices" and "3 to 6 functions."
- **One primary action per screen**, styled much larger than the rest (COGA 4.6.3 "main feature is much bigger than anything else"; 4.3.4 visible without scrolling).
- **Depth:** keep any task flow within 2 levels from a tab. Modal sheets should return to exactly where the user was.
- **Predictability:** fixed tab order, no auto-switching tabs, no relocating controls, and preserve scroll and draft state when switching tabs (COGA 4.5.2, 4.9.1).

### Gaps
- No ADHD-specific study of tab count or navigation depth was found. The numbers come from general platform guidance and COGA consensus.
- Apple Human Interface Guidelines tab-bar guidance was not fetched in this pass.
