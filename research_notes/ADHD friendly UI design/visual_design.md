# Visual design for ADHD-friendly productivity apps (color, dark mode, typography, motion, layout)

Evidence tags used throughout:
- **[PR]** peer-reviewed study
- **[GL]** official guideline or standard (W3C/WCAG, COGA, platform HIG, BDA)
- **[EO]** expert or practitioner opinion
- **[AN]** anecdote, or a vendor claim without data

Overall caveat: very little controlled evidence tests visual design choices on adults with ADHD. Most of the specific numbers below come from general-population readability research, from dyslexia research (ADHD and dyslexia often co-occur), or from accessibility guidelines. ADHD-specific findings are labeled as such.

Verification note: claims marked "(page fetched)" were read on the source page during this research. WCAG and platform values marked "(not fetched this session)" are standard published values from the official documents. Their URLs are given, but this session did not reopen those pages.

---

## 1. Color: calm vs. stimulating palettes, color for salience, how many colors, red and anxiety, ADHD color perception

### Takeaway
No study shows that a "calm/muted" UI palette improves attention in adults with ADHD. The best-supported approach comes from general perception principles plus WCAG contrast rules:
- Keep the base palette low in saturation.
- Use one saturated accent to mark the single most important item.
- Never rely on color alone.

Small studies suggest adults with ADHD may discriminate **blue** hues and saturation less well. Do not let blue alone carry critical distinctions. The idea that red causes anxiety or worse performance has weak, possibly publication-biased evidence. Even so, it is reasonable to keep red for real errors and not use it for routine "overdue" labels (inference, not evidence).

### Cited Findings
- **[PR] ADHD, adults, blue perception:** In 30 young adults with ADHD and 30 matched controls, color-perception difficulties on the Farnsworth-Munsell 100 Hue test were limited to the **blue** part of the spectrum. Women with ADHD were also less accurate at telling apart blue and red **saturation**, but showed no difference in contrast sensitivity (Kim, Al-Haj, Fuller, Chen, Jain, Carrasco & Tannock, 2014, "Colour vision in ADHD: Part 1"). Sources: [Behav Brain Funct 10:38](https://behavioralandbrainfunctions.biomedcentral.com/articles/10.1186/1744-9081-10-38); [PMC4219036](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4219036/). Summary is from search snippets; the PMC page was blocked by a CAPTCHA.
- **[PR] Attention does not explain it:** A companion paper found that exogenous covert attention is intact in adults with ADHD, so it does not account for the problems with chromatic (blue and red) saturation perception ("Part 2"). Source: [Behav Brain Funct 10:39](https://behavioralandbrainfunctions.biomedcentral.com/track/pdf/10.1186/1744-9081-10-39). From snippets.
- **[PR] Children, color naming:** Tannock et al. (2006) proposed a "retinal dopaminergic hypothesis": blue-yellow color perception, but not red-green, is impaired in ADHD because of low retinal dopamine. Children with ADHD made color-naming errors mostly on blue and yellow. This is a hypothesis paper based on child data. Source: [Behav Brain Funct 2:4 / PMC1403787](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC1403787/).
  - Banaschewski et al. (2006, *J Child Psychol Psychiatry*) also reported blue-yellow discrimination deficits in children with ADHD on the FM-100. This comes from my background knowledge; I did not fetch it this session.
- **[PR] ADHD, children/adolescents, "optimal stimulation" (older work):** Zentall's optimal stimulation theory holds that hyperactive children tolerate low arousal poorly. In a repetitive copying task, adolescents with attention problems did better with high-stimulation (colored) task materials than with low-stimulation ones, while controls showed the opposite pattern (Zentall, Falkenberg & Smith, 1985, *J Abnorm Child Psychol* 13:501–511). Source: [Springer](https://link.springer.com/doi/10.1007/BF00923137).
  - A later review lists "colored items during a CPT task" among the supporting findings. It also notes that extra stimulation **hurts** when it competes with the task. Source: [GU review PDF](https://www.gu.se/sites/default/files/2022-11/GS%20Psych%20Rev.pdf).
  - Design implication (inference): color *on the task item itself* may help engagement in dull, repetitive work. Color in the *surroundings* (decoration, competing elements) is extra stimulation that competes with the task.
- **[PR] Red and performance (general population):** Elliot et al. (2007) reported that seeing red before a test impaired performance, with d between −0.51 and −1.14, and attributed it to avoidance motivation. A 2020 meta-analysis covered 67 effect sizes from 38 samples (Gnambs, *Psychonomic Bulletin & Review*). It called the evidence "limited" and found early studies reported much larger effects than later ones, a pattern consistent with publication bias. Three large replications by Steele's group found no red interference effect. Sources: [Gnambs 2020, Springer](https://link.springer.com/article/10.3758/s13423-020-01772-1); [PMC7704521](https://pmc.ncbi.nlm.nih.gov/articles/PMC7704521/); [Steele poster 2017](https://www.appstate.edu/~steelekm/documents/Psychonomic2017Poster_Steele.pdf).
- **[GL] Do not rely on color alone:** WCAG 1.4.1 "Use of Color" (Level A) says color must not be the only visual means of conveying information. Not fetched this session. Source: [WCAG 2.2 Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html).
- **[GL] Contrast values** (not fetched this session):
  - Text contrast at least **4.5:1**, or **3:1** for large text (≥18pt, or ≥14pt bold). WCAG 1.4.3, AA.
  - Enhanced contrast **7:1**, or 4.5:1 for large text. WCAG 1.4.6, AAA.
  - UI components and meaningful graphics at least **3:1**. WCAG 1.4.11, AA.
  - Sources: [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [1.4.6](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html), [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).
- **[GL] Users choose their colors:** WCAG 1.4.8 (AAA) requires a way for users to select foreground and background colors for blocks of text. The rationale: some people with cognitive or reading disabilities need specific color combinations, and control over colors "can greatly affect comprehension" (page fetched). Source: [WCAG 2.2 Understanding 1.4.8](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html).
- **[GL] Consistency:** W3C COGA "Use a Consistent Visual Design" (4.2.3) says to keep heading styles, fonts, icons, **colors** and control appearance consistent across pages, and to keep the same elements in the same places (page fetched). Source: [W3C Making Content Usable (COGA)](https://www.w3.org/TR/coga-usable/).
- **[EO] Practitioner view:** An accessibility vendor advises caution with motion and attention-grabbing elements for ADHD users. This is practitioner advice, not a controlled study. Source: [BOIA, "ADHD-friendly web design"](https://www.boia.org/blog/adhd-friendly-web-design-minimizing-distractions).

### Inferences
- **Base palette:** use neutral surfaces, roughly 2–3 neutral tints, and **one primary accent** for the single "do this now" item, such as the current task or the Start Focus button. Add semantic colors (success, warning, error) only where needed. No study gives an exact number of colors. The "one accent" rule follows from salience logic: a pop-out works only if it is rare. That rule is expert convention, not ADHD evidence.
- **Category colors** (for example, class or project tags): keep to about 5–7 distinct hues, and always pair the color with a text label or icon. This follows WCAG 1.4.1 and the possible blue-discrimination weakness. The 5–7 range is a design convention, not an ADHD finding.
- **Avoid blue-only distinctions.** Do not tell two categories apart only by two shades of blue, or by blue against a desaturated blue. The adult ADHD studies point to weaker blue hue and saturation discrimination (small samples, n=30 per group, one lab).
- **Red:** keep it for real errors or destructive actions. The anxiety/performance claim is weak, but red used as alarm for routine "overdue" states could plausibly add shame or stress. That point is speculation; there is no study on it.

### Gaps
- I found no peer-reviewed study comparing muted vs. saturated **UI** palettes on attention or task performance in adults with ADHD.
- I found no ADHD study giving an optimal number of accent or category colors.
- The adult blue-perception findings come from one research group with small samples. I found no replication and no data on whether medication changes the effect.
- I found no study of red UI elements and anxiety in ADHD specifically.

---

## 2. Dark mode vs. light mode

### Takeaway
For people with normal vision, **light mode (dark text on a light background) gives better reading performance**, especially for small text and in dim surroundings. In bright surroundings the advantage disappears. People often do not perceive the difference even when it exists. Dark mode helps some low-vision users, such as those with cloudy ocular media. Recommended: ship light mode as the default, or follow the OS setting; offer a well-made dark mode; follow the system preference. There is no ADHD-specific evidence on polarity.

### Cited Findings
All findings below are summarized in the NN/g article (page fetched), which reviews academic studies rather than reporting its own. Source: [NN/g, "Dark Mode vs. Light Mode"](https://www.nngroup.com/articles/dark-mode/).
- **[PR] Light mode wins on acuity and proofreading:** Light mode (positive polarity) performed better on visual-acuity and proofreading tasks for both younger (18–33) and older (60–85) adults. The advantage was smaller for older adults. Fatigue measures did not differ by polarity (Piepenbrock, Mayr, Mund & Buchner, 2013, *Ergonomics*).
- **[PR] Bigger advantage for small text, and people don't notice:** The light-mode advantage grew as font size decreased. Participants reported **no** perceived readability difference even though they performed better in light mode (Piepenbrock, Mayr & Buchner, 2013, *Human Factors*).
- **[PR] Ambient light matters:** In glanceable reading, polarity made no significant difference in simulated daytime. At night light mode was better, and small text was much harder to read in dark mode (Dobres, Chahine & Reimer, 2017, *Applied Ergonomics*).
- **[PR] Possible myopia link, weak evidence:** After one hour of reading, choroid thickness thinned in light mode and thickened in dark mode, a possible myopia mechanism. The sample was only n=7 (Aleman, Wang & Schaeffel, 2018, *Scientific Reports*). Critics note it is the only study supporting this conclusion. Source: [DEV.to critique](https://dev.to/shinetechnicallywrites/in-defense-of-light-mode-5gnc).
- **[PR] Low vision:** Seven participants with cloudy ocular media read faster in dark mode (Legge et al., 1985). Caveat: the study used CRT displays.
- **[EO] NN/g recommendations:**
  - Do not make dark mode the default for users with normal vision.
  - Do offer dark mode, apply it across all screens, and use the OS dark-mode API.
  - Prioritize dark mode in long-form reading apps.
- **[PR/EO] Preference vs. productivity:** A 2023 workshop paper suggests the preference for dark mode may be more about subjective comfort and aesthetics than productivity. Source: [CEUR-WS Vol-3575 Paper15](https://ceur-ws.org/Vol-3575/Paper15.pdf). From snippet.
- **[GL] Material Design dark theme** (from background knowledge, not fetched this session):
  - Use dark gray (#121212) rather than pure black.
  - Use desaturated accent colors.
  - Meet at least 4.5:1 text contrast.
  - Show elevation with lighter surfaces.
  - Source: [Material Design – Dark theme](https://m2.material.io/design/color/dark-theme.html).

### Inferences
- **Default and options:** follow the OS `prefers-color-scheme`, with light as the fallback, and offer a manual toggle. The app already has a theme toggle.
- **In dark mode:**
  - Avoid pure white on pure black. The very high contrast can cause halation and glare, which is especially relevant for the roughly one-third of people with astigmatism. Halation is expert opinion; I did not fetch a study on it.
  - Use desaturated accents, because saturated colors "vibrate" on dark backgrounds.
- **Journal and long reading:** dark mode is a reasonable option, especially for late-night use (students). For small text, raise the size in dark mode, since the polarity penalty grows as text gets smaller.

### Gaps
- I found no study of dark vs. light mode on attention or task performance in ADHD.
- The While & Sarvghad 2024 IEEE VIS paper (arXiv 2409.10841) on polarity and age appeared in results, but I did not read its findings. Source: [arXiv](https://arxiv.org/html/2409.10841v1).

---

## 3. Typography

### Takeaway
Use a plain **sans-serif** font. "Dyslexia fonts" (OpenDyslexic, Dyslexie) show no reading benefit; any gains came from extra spacing. Suggested values:
- **Body text:** about **16–18px** minimum, or 18pt-equivalent for long reading. Readability rose steadily up to 18pt in a CHI study.
- **Line height:** ≥ **1.5**.
- **Paragraph spacing:** ≥ **1.5× line height**. WCAG 1.4.12 tests up to 2× font size.
- **Line length:** ≤ **80 characters**, and about **50–75** is a good target.
- **Alignment:** left-aligned, never justified.
- **Avoid:** long runs of italics, underlines that are not links, and ALL CAPS.
- **User control:** the app must not break when users increase letter spacing (0.12em) or word spacing (0.16em).

Almost all of this evidence comes from dyslexia research or the general population, not from ADHD.

### Cited Findings
- **[PR] Font type, dyslexia, ages 11–50:** An eye-tracking study with 48 people with dyslexia (Rello & Baeza-Yates, ASSETS 2013, "Good Fonts for Dyslexia") found that sans-serif, monospaced and roman (upright) fonts significantly improved reading performance over serif, proportional and italic fonts. The authors recommend Helvetica, Courier, Arial, Verdana and CMU, and advise against italics. Sources: [Unpaywall DOI 10.1145/2461121.2461125](https://unpaywall.org/10.1145%2F2461121.2461125); [UPF repository](https://repositori.upf.edu/items/e0ca6f40-a0fa-490f-9d03-53d043270deb).
- **[PR] Font size, dyslexia:** Rello, Pielot, Marcos & Carlini (2013, W4A) recommend **18-point** text on the web for readers with dyslexia. Font size, but not line spacing, significantly affected readability and comprehension. From snippets. Source: [W4A 2015 Dyslexia & Web Accessibility PDF](https://www.changedyslexia.org/publications/pdfs/2015-W4A-Dyslexia%20and%20Web%20Accessibility.pdf). The search result attributed this to Rello & Baeza-Yates, but the 2013 W4A size study's authors were Rello, Pielot, Marcos & Carlini. Treat the authorship as uncertain.
- **[PR] Font size, general population (CHI 2016, "Make It Big!"):** Rello, Pielot & Marcos tested 6 sizes (10–26pt) and 4 line spacings with general readers.
  - Readability and comprehension improved steadily up to **18pt**, then leveled off.
  - Line spacing had little effect, but very tight spacing (0.8) lowered comprehension.
  - Avoid 10–12pt text.
  - Sources: [researchr](https://researchr.org/publication/RelloPM16); [MediaWiki readability report](https://www.mediawiki.org/wiki/Reading/Web/Accessibility_for_reading/Repository/Readability_research_report). From snippets.
- **[PR] Layout parameters, dyslexia:** "How to present more readable text for people with dyslexia" (Rello & Baeza-Yates, 2017, *Universal Access in the Information Society*) was an eye-tracking study of 92 people (46 with dyslexia, 46 controls). It produced recommendations on font size, colors, column width, and character, line and paragraph spacing. I could not retrieve the exact values. Source: [Springer 10.1007/s10209-015-0438-8](https://link.springer.com/article/10.1007%2Fs10209-015-0438-8).
- **[PR] Dyslexia fonts, mostly children:**
  - **OpenDyslexic:** no improvement in reading rate or accuracy compared with Arial or Times New Roman, and no student preferred it (Wery & Diliberto, 2017, *Annals of Dyslexia*). Source: [PMC5629233](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5629233/).
  - **Dyslexie:** 170 children with dyslexia did not read faster or more accurately in Dyslexie than in Arial, and most preferred Arial (Kuster et al., 2018). Source: [Springer 10.1007/s11881-017-0154-6](https://link.springer.com/article/10.1007%2Fs11881-017-0154-6).
  - **Dyslexie's small advantage came from spacing:** once Arial's spacing was matched to Dyslexie's, the difference disappeared (Marinus et al., 2016). Source: [PubMed 27194598](https://pubmed.ncbi.nlm.nih.gov/27194598/).
- **[PR] Letter spacing, dyslexia, children 8–14:** In 74 children (Zorzi et al., 2012, *PNAS*), extra-large letter spacing (about +2.5pt on 14pt Times New Roman, roughly +18% of body size) improved reading accuracy and speed, which the authors attribute to less visual crowding. A press summary said accuracy roughly doubled and speed rose more than 20%. Replications are mixed; one found fewer errors but no speed gain. Sources: [PubMed 22665803](https://pubmed.ncbi.nlm.nih.gov/22665803/); [PMC3396504](https://pmc.ncbi.nlm.nih.gov/articles/PMC3396504).
- **[PR] Line length, general population:**
  - Dyson & Kipping (1998): 100-character lines were read faster than 25-character lines with no loss of comprehension. Readers judged **55 cpl** easiest, but their judgments did not match their performance.
  - Dyson & Haselgrove (2001): about 55 cpl is commonly cited as a good compromise.
  - Overall, line length has small effects, and preferences favor medium lengths.
  - Sources: [Visible Language (Dyson)](https://journals.uc.edu/index.php/vl/article/view/5671); [Wikipedia: Line length](https://www.wikipedia.com/wiki/Line_length); [Dyson PDF](https://stu.westga.edu/~ssynan1/literacy/Dyson.pdf).
- **[GL] WCAG 1.4.8 Visual Presentation (AAA)** (page fetched). For blocks of text, users must have a way to get:
  - their own foreground and background colors
  - width **≤ 80 characters** (40 for CJK)
  - **no justification**
  - line spacing **≥ 1.5** within paragraphs
  - paragraph spacing **≥ 1.5× line spacing**
  - text resizable to **200%** without horizontal scrolling
  - Rationale for cognitive and reading disabilities: long lines make it hard to keep your place; tight lines are hard to track; justified text creates "rivers of white."
  - Source: [WCAG 2.2 Understanding 1.4.8](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html).
- **[GL] WCAG 1.4.12 Text Spacing (AA)** (not fetched this session). Content must not lose content or function when users set:
  - line height **1.5×** font size
  - paragraph spacing **2×** font size
  - letter spacing **0.12×** font size
  - word spacing **0.16×** font size
  - Source: [WCAG 2.2 Understanding 1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html).
- **[GL] WCAG 1.4.4 Resize Text (AA)** (not fetched this session): text must resize to 200% without loss of content or function. Source: [1.4.4](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html).
- **[GL] British Dyslexia Association Style Guide** (2018/2023). I could not open the BDA page (404); values below come from secondary sources quoting it:
  - sans-serif font, **12–14pt or larger** (one academic summary says 12–26pt)
  - line spacing **1.5**
  - letter spacing about **35% of average letter width**
  - Dyslexia Scotland gives similar advice: 1.5 spacing, and letter and word spacing about 30–35% of font size.
  - Other well-known BDA points from my background knowledge (not confirmed this session): avoid underlining and italics, use bold for emphasis, avoid ALL CAPS, left-align without justification, use off-white or cream rather than pure white backgrounds, keep lines to about 60–70 characters.
  - Sources: [Smashing Magazine, dyslexia-friendly mode](https://smashingmagazine.com/2021/11/dyslexia-friendly-mode-website); [Dyslexia Scotland typed formats](https://dyslexiascotland.org.uk/dyslexia-friendly-typed-formats); [Ako Aotearoa guide citing BDA 2023](https://ako.ac.nz/assets/Knowledge-centre/ALNACC-Resources/Dyslexia-resources/230907-Dyslexia-Friendly-Style-Guide.pdf); [JALT paper](https://jalt-publications.org/sites/default/files/pdf-article/49.2tlt-wired1.pdf).

### Inferences
Suggested app defaults:
- **Font:** a system sans-serif (Inter, Segoe UI, SF, Roboto, Atkinson Hyperlegible or similar).
- **Sizes:** body 16px minimum for UI text, 18px for journal and long-reading text. Do not use 12px or smaller for anything users must read.
- **Spacing:** line-height 1.5; paragraph gap at least 0.75–1em plus margins; max-width about 60–70ch for journal text.
- **Alignment and emphasis:** left-aligned; use bold rather than italics for emphasis.
- **Robustness:** build layouts that tolerate WCAG 1.4.12 overrides, and offer a "comfortable spacing" or "larger text" setting.
- **Dyslexia fonts:** an optional OpenDyslexic toggle is harmless as a preference option. Do not claim it improves reading.

### Gaps
- I found no font, size or spacing study in adults with ADHD (without dyslexia).
- I could not retrieve the exact numbers from the Rello & Baeza-Yates 2017 paper or the BDA 2023 PDF.

---

## 4. Motion and animation

### Takeaway
Motion in peripheral vision pulls attention and lowers performance on the primary task in general-population studies. ADHD-specific evidence is lacking. WCAG requires that non-essential motion triggered by interaction can be turned off (2.3.3, AAA). WCAG also requires a pause/stop control for auto-moving content longer than 5 seconds (2.2.2, A) and no more than 3 flashes per second (2.3.1). Use motion only for:
- quick feedback, about **100 ms**
- context-preserving transitions, about **200–300 ms**, up to about 400–500 ms for large moves

Honor `prefers-reduced-motion`, and avoid looping or ambient animation, especially near the work area.

### Cited Findings
- **[PR] Peripheral animation hurts tasks:** In a lab study, animation used as a secondary stimulus lowered information-seeking performance, especially when it appeared in **peripheral vision** (Zhang, 2006, HCI/MIS). Source: [Zhang PDF](https://interruptions.net/literature/Zhang-HCI_MIS06.pdf). From snippet.
- **[PR] Placement:** In one study, the most distracting layout was a static banner at the top of the page combined with an **animated banner on the right side**. Source: [CORE PDF](https://core.ac.uk/download/301383035.pdf). From snippet.
- **[PR] Theory is contested:** Some accounts say *abrupt onsets* (new objects appearing) capture attention more than motion itself. Others say capture depends on how relevant the motion is to the task. Eye tracking shows motion and looming both attract attention. Sources: [PMC3955900](https://pmc.ncbi.nlm.nih.gov/articles/PMC3955900); [JAIS 22(1)](https://aisel.aisnet.org/jais/vol22/iss1/2). From snippets.
- **[PR] ADHD distractibility is less clear-cut than assumed:** A recent eye-tracking paper notes that evidence that ADHD makes people more susceptible to visual distractors is **mixed**. Eye tracking is rarely used in ADHD visual-search research. Separately, adults with ADHD show intact spatial covert attention. Sources: [PMC12330872](https://pmc.ncbi.nlm.nih.gov/articles/PMC12330872); [Kim et al. Part 2](https://behavioralandbrainfunctions.biomedcentral.com/track/pdf/10.1186/1744-9081-10-39). From snippets.
- **[PR] Removing distractions helped ADHD users:** FocusView, a video interface that lets users reduce distractions, significantly improved viewability for participants with ADHD (arXiv preprint, not peer-reviewed). Source: [arXiv 2507.13309](https://arxiv.org/html/2507.13309v1). From snippet.
- **[GL] WCAG 2.3.3 Animation from Interactions (AAA)** (page fetched):
  - Requirement: motion animation triggered by interaction can be disabled unless it is essential.
  - Rationale: "Some users experience distraction or nausea from animated content." The page mostly discusses vestibular disorders, not ADHD.
  - Non-essential examples: decorative parallax, page-flip transitions.
  - Sufficient techniques: CSS `prefers-reduced-motion` (C39), the JavaScript equivalent (SCR40), or a user setting.
  - Source: [WCAG 2.2 Understanding 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html).
- **[GL] WCAG 2.2.2 Pause, Stop, Hide (A)** (not fetched this session): moving, blinking or scrolling content that starts automatically, lasts more than 5 seconds, and appears alongside other content needs a way to pause, stop or hide it. The Understanding document mentions users with attention deficits being distracted by moving content. Source: [WCAG 2.2 Understanding 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).
- **[GL] WCAG 2.3.1** (not fetched this session): no more than three flashes in any one-second period. Source: [2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html).
- **[GL] COGA patterns:**
  - "Ensure Controls and Content Do Not Move Unexpectedly" (4.5.1)
  - "Let Users Control When the Content Moves or Changes" (4.9.1)
  - "Limit Interruptions" (4.6.1)
  - User need 3.5.1: tasks without distractions, and an easy way to turn distractions off.
  - Pattern names are from the fetched table of contents; I did not read the body text.
  - Source: [W3C COGA "Making Content Usable"](https://www.w3.org/TR/coga-usable/).
- **[EO] Durations (NN/g):**
  - Most UI animations should last about **100–500 ms**.
  - Simple feedback such as checkboxes and toggles: about **100 ms**.
  - Larger changes such as a modal sliding in: **200–300 ms**.
  - About 400 ms for big moves on large screens.
  - Too long is much more common than too short; test for the shortest duration that doesn't feel jarring.
  - Source: [NN/g "Executing UX Animations: Duration and Motion Characteristics"](https://nngroup.com/articles/animation-duration).
  - SAP Fiori and NVIDIA design systems give similar ranges. Sources: [SAP Fiori timing](https://www.sap.com/design-system/fiori-design-web/v1-154/foundations/interaction/timing); [NVIDIA Elements](https://nvidia.github.io/elements/docs/foundations/themes/animation/).
- **[EO] ADHD practitioner view:** BOIA says web animations "can be particularly distracting" for people with ADHD. Source: [BOIA](https://www.boia.org/blog/adhd-friendly-web-design-minimizing-distractions).

### Inferences
- **Focus timer:** avoid a continuously animated ring or sweeping second hand in the peripheral field during focus sessions. Update progress in steps (for example once per minute) or let users hide it. The countdown is task-relevant, but ambient motion near the task is the kind of peripheral motion shown to hurt performance.
- **Page turns and transitions** (the journal has page-turn animation): keep them short (≤ 300–400 ms), and turn them into an instant change or crossfade when `prefers-reduced-motion: reduce` is set. A page flip is WCAG's own example of non-essential motion.
- **Completion feedback** (checkmark, small "done" pulse): use a single, short ~100–200 ms animation. Confetti or celebration effects should be optional and off under reduced motion. Whether rewards help ADHD motivation is outside this visual scope.
- **App-level setting:** add a "Reduce motion" toggle in the app that defaults to the OS preference.

### Gaps
- I found no controlled study of UI animation duration or motion distraction in adults with ADHD.
- No peer-reviewed source gives evidence-based animation durations; NN/g and the design systems are expert guidance.

---

## 5. Whitespace, cards, visual hierarchy, size of primary actions

### Takeaway
Guidelines (COGA, WCAG) back the following:
- generous whitespace
- short chunks of content
- one clear page purpose and heading
- consistent, familiar layouts
- limiting how much content appears at once
- large, clearly styled primary actions

Target-size rules give concrete minimums: **24×24 CSS px** (AA) and **44×44** (AAA, and Apple HIG 44pt), with Material Design at **48dp**. No study tests card layouts or whitespace amounts specifically with ADHD users.

### Cited Findings
- **[GL] COGA user needs and patterns** (page fetched; table of contents plus some pattern bodies):
  - "Visual presentation" user need (3.3.2): short chunks of content and good use of white space, so pages do not feel overwhelming.
  - Patterns include:
    - "Make the Purpose of Your Page Clear" (4.2.1): a clear heading summarizing the page's purpose, plus breadcrumbs or highlighted navigation so users who lose focus can reorient.
    - "Use a Familiar Hierarchy and Design" (4.2.2): standard layouts; buttons look and act like buttons.
    - "Use a Consistent Visual Design" (4.2.3)
    - "Make Each Step Clear" (4.2.4): show completed, current and pending steps.
    - "Use White Spacing" (4.4.10)
    - "Avoid Too Much Content" (4.6.3)
    - "Break Media into Chunks" (4.3.5)
  - Source: [W3C COGA "Making Content Usable for People with Cognitive and Learning Disabilities"](https://www.w3.org/TR/coga-usable/).
- **[GL] WCAG 1.4.8 rationale** (page fetched): extra line and paragraph space helps readers find the next line and see where a paragraph ends. Source: [WCAG 1.4.8](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html).
- **[GL] Target size** (not fetched this session):
  - WCAG 2.5.8 Target Size (Minimum), AA: **24×24 CSS px**, or equivalent spacing. Source: [2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).
  - WCAG 2.5.5 Target Size (Enhanced), AAA: **44×44 CSS px**. Source: [2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html).
  - Apple HIG: at least **44×44 pt** hit targets. Source: [Apple HIG Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility).
  - Material Design: at least **48×48 dp** touch targets. Source: [Material accessibility](https://m2.material.io/design/usability/accessibility.html).
- **[PR] Overall:** I found no peer-reviewed study testing whitespace density, card vs. list layouts, or primary-button size on adults with ADHD.

### Inferences
- **One primary action per screen:**
  - Today view: "Start" or "Next task."
  - Focus view: Start/Pause.
  - Journal: write area.
  - Style it with the single accent color, at least 44px tall, and place it in a consistent location.
  - Style secondary actions as quieter ghost or outline buttons.
  - This follows salience logic plus COGA 4.2.2 and 4.2.3.
- **Cards:** use them to chunk related content (one task or event per card), with consistent internal padding (for example 16–24px) and gaps between cards (for example 12–16px). Avoid nested cards and dense dashboards. COGA "Avoid Too Much Content" supports showing fewer items, such as "Today's top 3," and revealing the rest on demand. The pixel values are common design-system conventions, not evidence-based numbers.
- **Insights, stats, charts:** keep these out of the main work view. The app's recent move of Insights into a top-bar pop-up fits COGA "Limit Interruptions" and "Avoid Too Much Content."

### Gaps
- I found no ADHD-specific evidence for whitespace amounts, card layouts, or button sizes. All recommendations here come from guidelines or are inferred.
- I did not read the full text of the COGA "Use White Spacing" pattern (the fetch was truncated and the direct pattern URL returned 404), so it gives no specific spacing values here.
