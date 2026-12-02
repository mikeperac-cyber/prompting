# Ready-to-use prompts

Twelve finished prompts, one per category the app recognises (Code appears
twice). Each one is written to clear Prompt Forge's own 14-criterion rubric at
90+/100 — the same yardstick the live checklist grades with — so they are held
to a testable bar rather than a claim.

**How to use one**

1. Copy the block into any model.
2. Replace every `{{PLACEHOLDER}}` — leave none in place. A placeholder you
   cannot fill is information the model would otherwise invent; the prompts say
   so explicitly and ask for `{{MISSING}}` back instead.
3. Paste your real material after the `SOURCE:` line. The prompts are built to
   quote it back, so an empty source line is the one way to get a bad answer.

`test/prompts.test.js` re-grades every block below on each `npm test` run. If a
prompt drifts under 90 the build fails, which keeps this file honest.

---

## 1. Code — debug from evidence

*When:* something is broken and you have the error text, log or repro steps.

```prompt
Debug the failure described in SOURCE and give me the smallest fix.

Context: currently {{PROJECT}} fails {{WHEN}} because {{BEST_GUESS_OR_UNKNOWN}}. Our team runs {{STACK}} on {{VERSION}}.

Audience: an engineer who knows the codebase but not this failure.

SOURCE: {{PASTE_ERROR_TEXT_LOG_OR_REPRO_STEPS}}
Example: "TypeError: Cannot read properties of undefined (reading 'map') at renderList (App.js:42)"

Done when: the root cause is named with the exact line or condition that triggers it, and the fix is a diff I can apply without rework.

Produce, in this order:
1. First, restate the symptom in one sentence.
2. Then, give three ranked root causes, each with the evidence for or against it.
3. Next, write the minimal diff, marked as a diff block.
4. Finally, give one command that proves the fix.

Rules: do not invent file names, line numbers or stack frames that are absent from SOURCE; you must quote them verbatim. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: ranked cause "undefined guard missing in renderList" — evidence: the stack frame names renderList at line 42, which is absent from the guard list.

Tone: direct and measured, not hedged. Keep the answer under 400 words.

Before answering, verify every quoted line against SOURCE and list anything you could not verify.
```

---

## 2. Code — review a change

*When:* you have a diff and want findings you can act on, not style opinions.

```prompt
Review the diff in SOURCE and report findings by severity.

Context: currently {{REPO}} ships {{CHANGE_TYPE}} because {{REASON}}. Our team reviews changes weekly, so the result must fit on one screen.

Audience: the author, a mid-level engineer who knows the codebase but not this change.

SOURCE: {{PASTE_DIFF_HERE}}
Example: "- const cache = {} / + const cache = new Map() / unbounded growth"

Done when: every finding names the file, the risk if it ships and a concrete fix, and the review fits on one screen.

Produce, in this order:
1. First, one verdict line: approve, approve with comments, or request changes.
2. Then, findings as a table with columns: severity, file, risk, fix — grouped blocker, should-fix, nit.
3. Next, what is already fine, so effort lands where it matters.
4. Finally, the one test you would add before merge.

Rules: do not raise style preferences a formatter would settle; you must keep findings to issues that change behaviour. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: blocker | cache.js:12 | Map grows without limit | wrap in an LRU capped at 1000 entries

Tone: direct and measured, not accusatory. Keep the whole review under 300 words.

Before answering, verify each finding against the diff and list anything you could not verify.
```

---

## 3. Writing — rewrite with three variants

*When:* a passage is flat, hedged or too long and you want options, not one guess.

```prompt
Rewrite the passage in SOURCE into three variants and explain the changes.

Context: currently {{DOC}} reads {{PROBLEM}} because it was written {{WHEN}}. Our {{TEAM}} will send it to {{READERS}}.

Audience: {{WHO_READS_IT}}, who already know the subject but skim fast.

SOURCE: {{PASTE_TEXT_HERE}}
Example: "hey just checking if you got my last one, let me know when you can"

Done when: all three variants keep every fact from SOURCE, they differ in register, and each change is justified in one line.

Produce, in this order:
1. First, a light polish that fixes grammar only.
2. Then, a confident rewrite with the ask in the first sentence.
3. Next, a terse version at half the word count.
4. Finally, a table with columns: change, why it helps.

Rules: do not add facts, numbers or promises absent from SOURCE; you must keep every fact that is there. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: change "just checking" to "Could you confirm by Friday?" | why: replaces a hedge with a date the reader can act on

Tone: plain and direct. Variant 3 must be no more than 40 words.

Before answering, verify each variant against SOURCE for lost facts and list anything you could not verify.
```

---

## 4. Email — deliver a hard message

*When:* the news is unwelcome and the email has to survive being read on a phone.

```prompt
Draft the email described in SOURCE with a subject line and body.

Context: currently {{SITUATION}} because {{REASON}}. Our {{TEAM}} needs a reply by {{DATE}}.

Audience: {{RECIPIENT}}, who is busy and reads on a phone.

SOURCE: {{PASTE_THE_FACTS_HERE}}
Example: "Deployment slipped from Tuesday to Thursday; the client demo is Wednesday 10:00."

Done when: the email states the news in the first two sentences, names one clear ask, and fits a phone screen.

Produce, in this order:
1. First, three subject lines of 6 words or fewer.
2. Then, the body as 3 short paragraphs, ask first.
3. Next, a 40-word version for a chat message.
4. Finally, the one decision I should make before sending.

Rules: do not apologise more than once or blame a named person; you must keep every date and number from SOURCE. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: subject "Demo moved to Thursday" | opening "The demo moves to Thursday 10:00 so the fix can ship first."

Tone: direct and calm, not defensive. The body must be no more than 120 words.

Before answering, verify every date against SOURCE and list anything you could not verify.
```

---

## 5. Planning — turn a goal into a 30-day plan

*When:* a deadline exists, capacity does not, and someone has to sequence the work.

```prompt
Turn the goal in SOURCE into a 30-day plan with owners and dates.

Context: currently {{PROJECT}} is {{STATE}} because {{REASON}}. Our team has {{CAPACITY}} per week.

Audience: {{WHO_EXECUTES_IT}}, who knows the priorities but not the sequencing.

SOURCE: {{PASTE_GOAL_OR_BRIEF_HERE}}
Example: "Ship a self-serve onboarding flow by 15 March; two engineers, one designer."

Done when: the plan has a week-by-week path where every task has an owner, a date and a definition of done, and the goal fits inside 30 days.

Produce, in this order:
1. First, the goal restated as one measurable sentence.
2. Then, four weekly blocks with deliverables.
3. Next, the three risks most likely to break the schedule, each with a fallback.
4. Finally, the one thing to cut if time runs short.

Rules: do not add headcount or budget that SOURCE does not grant; you must stay inside the stated capacity. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: Week 1 | owner: Ana | deliverable: empty flow with tracking | done when: events fire in staging

Tone: measured and neutral. Keep the plan under 400 words.

Before answering, verify each date falls inside the 30-day window and list anything you could not verify.
```

---

## 6. Decisions — score the options and commit

*When:* two or three real options are on the table and gut feel is not enough.

```prompt
Decide between the options in SOURCE and show the scoring.

Context: currently we are choosing {{CHOICE_TYPE}} because {{REASON}}. Our team must lock this by {{DATE}}.

Audience: {{DECISION_MAKER}}, who knows the constraints but not the trade-offs.

SOURCE: {{PASTE_OPTIONS_HERE}}
Example: "A: build in-house, 6 weeks, 2 engineers. B: buy, 400 dollars a month, 2-week setup."

Done when: the options are scored against criteria I can check, one is recommended, and the condition that would reverse it is named.

Produce, in this order:
1. First, 4 criteria with weights that sum to 100.
2. Then, a table with columns: option, criterion, score out of 5, evidence.
3. Next, the recommendation in one sentence plus the strongest argument against it.
4. Finally, the trigger that should make us revisit this decision.

Rules: do not score an option on evidence you do not have; you must mark unknown cells as {{MISSING}}. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: A | time-to-value | 2 | six weeks versus two weeks, stated in SOURCE

Tone: neutral and direct. Keep it under 350 words.

Before answering, verify the weights sum to 100 and list anything you could not verify.
```

---

## 7. Learning — learn a topic to the point of use

*When:* you need to actually apply a topic, not just recognise its vocabulary.

```prompt
Teach me {{TOPIC}} from zero to the point where I can apply it, with checks.

Context: currently I know {{STARTING_POINT}} because {{BACKGROUND}}. I have {{TIME_BUDGET}} this week.

Audience: me, a {{LEVEL}} learner who can read code but has not used {{TOPIC}}.

SOURCE: {{PASTE_SYLLABUS_OR_DOCS_HERE}}
Example: "Chapter 1: indexes. Chapter 2: query plans. Chapter 3: pagination."

Done when: I can explain the core idea back in my own words and solve the practice problem without looking at the answer.

Produce, in this order:
1. First, a 5-line map of the topic and what each part is for.
2. Then, the central idea explained with one worked example.
3. Next, 3 practice problems in order of difficulty, answer hidden under each question.
4. Finally, a 5-question quiz that reveals my gaps.

Rules: do not use jargon before defining it; you must tie every abstraction back to the worked example. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: Q "Why does this query skip the index?" | A "the predicate is not sargable on the leading column."

Tone: patient and plain, never condescending. Keep each section under 150 words.

Before answering, verify each definition against SOURCE and list anything you could not verify.
```

---

## 8. Data — find out what the numbers show

*When:* a CSV, table or export is in front of you and a decision depends on it.

```prompt
Analyse the data in SOURCE and report what it actually shows.

Context: currently {{DATASET}} is meant to answer {{QUESTION}} because {{WHY_IT_MATTERS}}. Our {{TEAM}} will act on this by {{DATE}}.

Audience: {{READER}}, who trusts numbers but will check them.

SOURCE: {{PASTE_CSV_OR_TABLE_HERE}}
Example: "| month | signups | cancels | Jan | 120 | 9 | Feb | 141 | 14 |"

Done when: every number in the answer can be traced to a row in SOURCE, and the top three findings are stated with their magnitude.

Produce, in this order:
1. First, a one-line verdict that answers the question directly.
2. Then, a table with columns: finding, number, how it was computed.
3. Next, 3 caveats or gaps in the data that could flip the conclusion.
4. Finally, the one chart worth making and what it should show.

Rules: do not round beyond the precision SOURCE carries and do not imply causation from correlation; you must show the calculation for every figure. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: cancels rose 56 percent | 14 versus 9 | (14-9)/9, February and January rows

Tone: neutral and precise. Keep it under 350 words.

Before answering, verify each figure recomputes from SOURCE and list anything you could not verify.
```

---

## 9. Marketing — one launch, three channels

*When:* release notes exist and they need to become copy that does not overclaim.

```prompt
Write the launch announcement for {{PRODUCT}} across three channels.

Context: currently {{PRODUCT}} ships {{VERSION}} because {{MILESTONE}}. Our {{SEGMENT}} has waited since {{DATE}}.

Audience: {{PERSONA}}, who knows the problem but not our roadmap.

SOURCE: {{PASTE_RELEASE_NOTES_HERE}}
Example: "v2 adds offline sync; conflicts resolve last-writer-wins; startup is 40 percent faster."

Done when: all three pieces carry the same three facts, each fits its channel limit, and none overclaims beyond SOURCE.

Produce, in this order:
1. First, an email of 120 words with a subject line of 6 words.
2. Then, 3 social posts of 280 characters each, one hook per post.
3. Next, a changelog entry with headings: added, fixed, changed.
4. Finally, one line naming the claim we must not make.

Rules: do not invent metrics, testimonials or dates that SOURCE does not contain; you must keep every version number exact. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: hook "Your drafts now survive a dead network" | fact: offline sync, taken from SOURCE

Tone: upbeat but restrained, never salesy. No superlatives.

Before answering, verify each claim against SOURCE and list anything you could not verify.
```

---

## 10. Career — tailor a CV to one job ad

*When:* the CV is generic and the ad names exact keywords.

```prompt
Tailor my CV to the job description in SOURCE and list what changed.

Context: currently I am {{SITUATION}} because {{REASON}}. I am applying for {{ROLE}} at {{COMPANY}}.

Audience: a recruiter or hiring manager who gives each CV {{SECONDS}} seconds.

SOURCE: {{PASTE_JOB_AD_AND_MY_CV_HERE}}
Example: "Wanted: 5 years SQL, led a migration, mentored 3 juniors. Mine: 4 years SQL, migration owner."

Done when: every claim in the tailored CV is traceable to my real experience, and the keywords from the ad appear where they are true.

Produce, in this order:
1. First, the tailored CV in reverse-chronological order, 5 bullets per role maximum.
2. Then, a table with columns: keyword from ad, where it now appears, honest?
3. Next, 3 gaps I should not paper over and how to phrase them.
4. Finally, a 40-word cover-letter opening.

Rules: do not add skills, titles or dates I do not have; you must keep every date exactly as given. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: keyword "led a migration" | now: bullet 2 of role 1 | honest: yes, I owned it

Tone: confident and factual, not boastful. Keep the CV to one page.

Before answering, verify each claim against my CV in SOURCE and list anything you could not verify.
```

---

## 11. Productivity — meeting notes into trackable actions

*When:* a meeting happened and the notes are a wall of half-decisions.

```prompt
Turn the meeting notes in SOURCE into decisions and actions I can track.

Context: currently {{PROJECT}} is blocked on {{BLOCKER}} because {{REASON}}. Our team meets {{CADENCE}}.

Audience: {{ATTENDEES}}, who were in the room or need the summary.

SOURCE: {{PASTE_MEETING_NOTES_HERE}}
Example: "Ana: ship Thursday. Sam wants a rollback plan. Budget not decided."

Done when: every action has an owner, a date and a next step, and nothing in the notes is silently dropped.

Produce, in this order:
1. First, the 3 decisions taken, each in one sentence.
2. Then, an action table with columns: action, owner, due, blocked by.
3. Next, open questions with the person who must answer each.
4. Finally, a 60-word summary for anyone who missed it.

Rules: do not assign an owner who is absent from SOURCE; you must mark unowned actions as {{MISSING}}. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: action: write rollback plan | owner: Sam | due: Wednesday | blocked by: none

Tone: neutral and terse. Keep it under 300 words.

Before answering, verify every name appears in SOURCE and list anything you could not verify.
```

---

## 12. Image — write a prompt a renderer can execute

*When:* you want an asset and need the generator to land on it first try.

```prompt
Write the image prompt for {{SUBJECT}} so the generator renders it as intended.

Context: currently {{PROJECT}} needs {{ASSET}} because {{WHERE_IT_APPEARS}}. Our brand uses {{PALETTE}}.

Audience: {{VIEWER}}, who sees this at thumbnail size first.

SOURCE: {{PASTE_BRIEF_OR_REFERENCE_LINKS_HERE}}
Example: "Hero image for a docs site: calm, technical, no stock-photo people."

Done when: the prompt specifies subject, composition, lighting, palette and exclusions, and the negative prompt blocks the failure modes I named.

Produce, in this order:
1. First, the prompt in one paragraph of 80 words or fewer.
2. Then, a negative prompt listing what must not appear.
3. Next, 3 variations: wider crop, tighter crop, alternate light.
4. Finally, the aspect ratio and one seed note for reproducibility.

Rules: do not name living artists or imitate a copyrighted character; you must describe the look by era, medium and lighting instead. If any information is missing, write {{MISSING}} and list your assumptions at the end. Do not guess.

Match this pattern: look "1970s technical manual illustration, flat inks, muted teal" | not: photorealistic people

Tone: precise and concrete, no vague mood words. Keep the main prompt under 80 words.

Before answering, verify each visual attribute is something a renderer can execute and list anything you could not verify.
```
