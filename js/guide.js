/* ==========================================================================
   Prompt Forge - craft guide.
   Pure data: 8 universal principles plus 18 per-purpose playbooks. No logic,
   no DOM. Rendered by app.js. Written to be used at the moment of writing a
   prompt, not read once and forgotten.
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) { module.exports = api; }
  root.PromptGuide = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return {
    version: '1.0.0',
    principles: [
      {
        id: 'specificity',
        title: 'Trade adjectives for measurements',
        rule: 'Replace every quality word with a number, an example, or a test.',
        why: 'Words like "professional", "engaging" and "concise" describe a feeling the model has never had. They land as a weak average over every use of the word in the training data, which is exactly the mediocrity you are trying to escape. A number, a name or a constraint is a target the model can aim at and you can verify.',
        bad: 'Write a short, professional, engaging summary for a modern audience.',
        good: 'Write 3 bullets of 15-20 words each. Each bullet names one number from the source. No adjective that cannot be checked.'
      },
      {
        id: 'output-shape',
        title: 'Describe the container before the content',
        rule: 'State the structure first: sections, fields, counts, order.',
        why: 'Structure is the cheapest quality lever available. With the shape fixed, the model spends its capacity on content instead of guessing at your expectations, and you can check the result in one glance. Naming the container also forces completeness, because an empty section is visible.',
        bad: 'Analyse the results and tell me what you find.',
        good: 'Return three sections: HEADLINE (one line), SIGNALS (exactly 5 bullets, each citing a figure), NEXT (2 actions, each with an owner and a date).'
      },
      {
        id: 'relevant-context',
        title: 'Give the facts that change the answer',
        rule: 'Include only context that would alter the output if it were different.',
        why: 'Context is not a virtue in itself. Irrelevant material costs tokens, dilutes attention and raises the chance the model anchors on the wrong detail. The test is mechanical: if deleting that sentence could not change the answer, it does not belong in the prompt.',
        bad: 'Here is my whole company history, the org chart, three past reports and the meeting notes. Write the update.',
        good: 'Facts that matter: we missed the Q2 date, budget is unchanged, the client already knows about the slip. Write the update from those three facts.'
      },
      {
        id: 'worked-example',
        title: 'One worked example beats a paragraph of description',
        rule: 'Show one input-to-output pair, however rough, and say "match this pattern".',
        why: 'Description communicates intent; an example communicates intent plus structure plus register at once. A single pair closes ambiguities you did not know you had left open, because the model imitates the shape instead of inferring it from adjectives.',
        bad: 'Format the entries the way I like them, you know the style.',
        good: 'Follow this pattern exactly:\nINPUT: Maria Lopez, joined March 2021, now Staff Engineer\nOUTPUT: Lopez, M. (2021-present) Staff Engineer, Platform. Promoted from Senior in 2023.'
      },
      {
        id: 'negative-constraints',
        title: 'Name the failure you are afraid of',
        rule: 'Write the exclusion as a rule, inside the same prompt as the request.',
        why: 'The expensive mistakes are predictable: invented numbers, unsupported claims, edits to code you never mentioned, an apology spiral in a work email. Naming one removes a whole class of rework. Phrase the important ones positively too, since a bare prohibition still places the forbidden behaviour in the model\'s attention.',
        bad: 'Make it good and do not mess it up.',
        good: 'Introduce no figure absent from the source. Where the source is silent, write {{CHECK}}. Leave every public function signature unchanged.'
      },
      {
        id: 'unknowns',
        title: 'License the model to admit a gap',
        rule: 'Decide in advance what happens when information is missing, and say so.',
        why: 'A model would rather invent than stall, and it invents fluently, in your voice, with correct formatting. That combination makes fabrication hard to spot. An explicit fallback, a placeholder token or a question to ask turns a silent error into a visible one you can fill in.',
        bad: 'Fill in whatever makes sense.',
        good: 'If a required value is missing, output {{MISSING}} and list every assumption you made in a final ASSUMPTIONS block.'
      },
      {
        id: 'verification',
        title: 'Make it check its own work',
        rule: 'Require a verification pass with something concrete to check against.',
        why: 'The errors that cost real time are cheap to catch and expensive to miss: broken code paths, arithmetic slips, a silently skipped requirement. Asking for a check with a named target, such as "confirm each figure appears verbatim in SOURCE", beats asking the model to be careful, because it gives the pass something to compare against.',
        bad: 'Be accurate and make sure it is correct.',
        good: 'Before answering: recount the words, confirm each figure appears verbatim in SOURCE, and list anything you could not verify.'
      },
      {
        id: 'decomposition',
        title: 'Split the work, keep the thread',
        rule: 'For multi-part work, name the stages, their order and what each must produce.',
        why: 'Ordered stages lower the chance a step is skipped, keep the intermediate result visible, and make a wrong answer traceable to the stage that caused it. Move to separate calls instead when a later stage must react to the real output of an earlier one rather than to a prediction of it.',
        bad: 'Read this, analyse it, tell me the risks, fix them and write the summary too.',
        good: 'Step 1: list every claim with its citation, no commentary. Step 2: mark each SUPPORTED or UNSUPPORTED. Step 3: write the summary using only SUPPORTED claims. Stop after step 1 and wait.'
      }
    ],
    playbooks: [
      {
        id: 'code-build',
        name: 'Writing code or a script',
        tagline: 'Stop asking for code that works on the lucky path.',
        when: 'You need a script, function, endpoint or migration written from scratch, or an existing one extended.',
        shift: 'Ask for the contract and the failure behaviour, not for code. Working code is the easy part; code that tells you when it is wrong is the deliverable.',
        anatomy: [
          { section: 'Environment', purpose: 'Pins language version, runtime, dependencies and OS so output is runnable where you actually are.' },
          { section: 'Contract', purpose: 'Inputs, outputs and types are the specification; everything else is commentary.' },
          { section: 'Behaviour', purpose: 'States what correct means, including ordering, duplicates, empty and oversized input.' },
          { section: 'Failure policy', purpose: 'Decides in advance what happens on collision, missing file or bad row, instead of leaving it to a bare except.' },
          { section: 'Delivery', purpose: 'Fixes the form of the answer: complete file, no scaffolding, one run command.' }
        ],
        template: 'GOAL: {{one sentence: what this must do}}\nENVIRONMENT: {{language + version}}, {{OS}}, dependencies: {{list, or "stdlib only"}}\nCONTRACT: input {{shape}}, output {{shape}}, side effects {{none|files written|rows updated}}\nBEHAVIOUR:\n- {{rule 1: ordering, duplicates, empty input}}\n- {{rule 2: encoding, case sensitivity, precision}}\nEDGE CASES: {{collision}}, {{missing file}}, {{0 items}}, {{10k items}}\nFAILURE POLICY: on any unrecoverable input, print what was expected and the offending value, then exit non-zero. Never fail silently.\nSAFETY: default to a dry run that prints intended changes; mutate only with --apply.\nDELIVER: one complete runnable file, no placeholders, no pseudo-code, plus the exact command to run it and the expected output for the sample input.\nCONSTRAINTS: do not add a class where a function will do, do not invent dependencies, do not refactor code I did not paste.',
        rewrite: {
          before: 'python script to rename all files in a folder',
          after: 'GOAL: Rename every file in a folder to a zero-padded sequence keeping the original extension.\nENVIRONMENT: Python 3.11, Windows, stdlib only.\nCONTRACT: input: directory path as argv[1]; output: prints "old -> new" per file; side effects: renames on disk.\nBEHAVIOUR: sort by modified time ascending; skip directories; keep extension case; skip the script\'s own file.\nEDGE CASES: name collision -> append "-1" and say so; 0 files -> print "nothing to do" and exit 0; >5000 files -> no per-file printing, summarise.\nFAILURE POLICY: unwritable or locked file prints the reason and continues; exit 1 if any file failed.\nSAFETY: dry run by default; apply only with --apply.\nDELIVER: one complete file plus the run command and expected output for 3 sample files.',
          note: 'The bare ask names an operation; this names a contract. Padding rule, sort key, collision handling and the exit code were all undefined before, and each one is a bug you would have found by running it. Dry-run-by-default is what makes it safe to run against a folder you care about.'
        },
        failureModes: [
          { name: 'Silent happy path', symptom: 'A bare "except: pass" swallows every error; the script reports success having done nothing.', fix: 'Require an explicit failure policy line: name the error, print the offending value, exit non-zero.' },
          { name: 'Invented dependencies', symptom: 'Imports a package that does not exist, or one you are not allowed to install.', fix: 'State "stdlib only" or list the exact allowed dependencies with versions.' },
          { name: 'Unrunnable snippet', symptom: 'A function with no imports, no entry point and no way to invoke it.', fix: 'Ask for one complete runnable file plus the exact command and the expected output.' },
          { name: 'Scope creep', symptom: 'It rewrites your structure, renames your variables and adds a CLI you did not want.', fix: 'Add "do not refactor code I did not paste" and cap the deliverable at one file.' }
        ],
        checklist: [
          'Language and version pinned',
          'Input and output shapes stated',
          'Collision, empty and oversized cases named',
          'Failure policy with a non-zero exit',
          'Dry run by default for destructive work',
          'One complete file plus the run command'
        ]
      },
      {
        id: 'code-debug',
        name: 'Debugging broken code',
        tagline: 'Evidence in, ranked hypotheses out, no invented line numbers.',
        when: 'Something errors, hangs, returns the wrong value, or passes tests while behaving wrongly in production.',
        shift: 'Your job is to supply evidence, not adjectives. The model cannot see your machine, so every fact it does not have becomes a guess dressed as a diagnosis.',
        anatomy: [
          { section: 'Symptom', purpose: 'The literal error text or wrong output, because paraphrased errors send the search to the wrong library.' },
          { section: 'Environment', purpose: 'Versions, and whether it ever worked, which splits "broken by change" from "never worked".' },
          { section: 'Code as it is', purpose: 'The real file, not a paraphrase, so suggestions can reference symbols that exist.' },
          { section: 'What you ruled out', purpose: 'Stops the model re-offering things you already tried, which is the main cause of an unhelpful second reply.' },
          { section: 'Output contract', purpose: 'Forces ranked hypotheses with the evidence for each, rather than one confident guess.' }
        ],
        template: 'SYMPTOM: {{paste the exact error text, stack trace, or the wrong output vs the expected output}}\nENVIRONMENT: {{language/runtime version}}, {{framework version}}, worked before? {{yes/no/unknown}}, last change: {{what}}\nCODE: paste the file as it is now, not a summary.\n{{CODE}}\nALREADY RULED OUT: {{thing tried + what happened}} - do not repeat these.\nREQUIRED OUTPUT:\n1. Ranked list of at most 4 causes, most likely first. For each: the evidence in my text that supports it, and one check that would confirm or kill it.\n2. The single most likely fix as a minimal diff, unchanged lines omitted with a comment.\n3. One command or assertion that proves the fix works.\nRULES: reference only symbols, files and line numbers that appear above. If the evidence is insufficient, say INSUFFICIENT EVIDENCE and name the exact log line, stack trace or input you need next. Do not suggest a fix before the cause is stated.',
        rewrite: {
          before: 'my react app keeps re rendering and i dont know why',
          after: 'SYMPTOM: The parent re-renders roughly 4x per keystroke; React DevTools highlights {{CHILD}} as "props changed" though the value is identical.\nENVIRONMENT: React 18.3, Vite 5, TypeScript strict. Worked before? No, appeared after I added the search box.\nCODE: {{PASTE PARENT AND CHILD}}\nALREADY RULED OUT: memo() on the child (no change); React.StrictMode double render (present but not the cause).\nREQUIRED OUTPUT:\n1. At most 4 causes, most likely first, each with the line above that supports it and one check that kills it.\n2. The most likely fix as a minimal diff.\n3. One assertion or DevTools check that proves the re-render is gone.\nRULES: name only symbols present above. If you cannot decide, say INSUFFICIENT EVIDENCE and tell me what to log.',
          note: 'The original lets the model enumerate every known cause of re-rendering, which is a list you have already read. Pinning the version, the trigger event, the two dead ends and the "prop changed" marker narrows it to a handful of causes, and requiring evidence per hypothesis makes a wrong answer visible instead of plausible.'
        },
        failureModes: [
          { name: 'Invented specifics', symptom: 'A fix referencing "line 42" or a helper your file does not contain.', fix: 'Require it to reference only symbols present above, and to say INSUFFICIENT EVIDENCE otherwise.' },
          { name: 'Shotgun refactor', symptom: 'Rewrites the component while "fixing" the bug, so you cannot tell what changed.', fix: 'Ask for a minimal diff with unchanged lines omitted.' },
          { name: 'Rediagnosing dead ends', symptom: 'The second reply repeats what you already tried.', fix: 'Keep an ALWAYS RULED OUT list and forbid repeating it.' },
          { name: 'Unfalsifiable advice', symptom: 'Advice you cannot act on, such as "check your dependency array".', fix: 'Require one command or assertion per hypothesis that confirms or kills it.' }
        ],
        checklist: [
          'Error text pasted verbatim',
          'Versions and "worked before" stated',
          'Real code pasted, not paraphrased',
          'Things already ruled out listed',
          'Hypotheses ranked with evidence per item',
          'One command that proves the fix'
        ]
      },
      {
        id: 'code-review',
        name: 'Reviewing code you did not write',
        tagline: 'Findings with severity, location and a patch, not a style tour.',
        when: 'A pull request, an inherited module, or code about to be merged that you must sign off on.',
        shift: 'Say what is wrong with the code in front of you, and stay silent about everything else. Unscoped review advice is noise that buries the one finding that matters.',
        anatomy: [
          { section: 'Scope', purpose: 'Names the diff, files and concerns in play, and explicitly closes the doors you do not want opened.' },
          { section: 'Priorities', purpose: 'Ranks correctness, security, performance and readability so the model can weight findings like a senior reviewer.' },
          { section: 'Evidence rule', purpose: 'Every finding must quote the code, which removes generic advice and unverifiable claims.' },
          { section: 'Output contract', purpose: 'Severity plus location plus a patch per finding turns a wall of prose into something mergeable.' },
          { section: 'Verdict', purpose: 'Gives genuinely clean code a legitimate short exit, which is what stops a review manufacturing findings to fill the page.' }
        ],
        template: 'REVIEW THIS DIFF / FILE:\n{{CODE}}\nSCOPE: {{files or diff}}. Concerns in scope: correctness, concurrency, error handling, injection, resource leaks, edge cases. OUT of scope: formatting, naming taste, framework preference, tests I did not ask for.\nWEIGHTS: correctness > security > performance > readability. A readability note is only worth raising if it will cause a bug.\nFOR EACH FINDING:\n- SEVERITY: BLOCKER (data loss, exploit, wrong result) | MAJOR (bug on a realistic path) | MINOR (maintenance risk)\n- LOCATION: quote the exact line or symbol from above\n- WHY IT BREAKS: the specific input or interleaving that triggers it\n- PATCH: the minimal replacement\nRULES: no finding without a quoted location. Do not restate what the code does. Do not propose a rewrite. If you find nothing at BLOCKER or MAJOR level, say exactly "no blocking issues" and stop. Cap at 8 findings, most severe first.',
        rewrite: {
          before: 'review this code and tell me what you think',
          after: 'REVIEW THIS FILE:\n{{PASTE FILE}}\nSCOPE: a payment webhook handler. In scope: signature verification, replay, concurrency, error handling, PII in logs. Out of scope: style, naming, framework choice.\nWEIGHTS: correctness > security > performance > readability.\nFOR EACH FINDING: SEVERITY (BLOCKER/MAJOR/MINOR), LOCATION quoting the line, WHY IT BREAKS naming the triggering input, PATCH as the minimal replacement.\nRULES: no finding without a quoted location. Do not summarise the file. No rewrite proposals. If nothing rises to BLOCKER or MAJOR, output exactly "no blocking issues". Max 8 findings, most severe first.',
          note: 'Scope did the heavy lifting: naming the five properties that matter for a webhook handler aims the reviewer at signature checks and replay instead of indentation. The no-finding-without-a-quote rule is what removes generic commentary, and the explicit "say no blocking issues and stop" removes the padding reviews grow when everything is actually fine.'
        },
        failureModes: [
          { name: 'Style tour', symptom: 'Fifteen notes about naming and blank lines, zero about the missing auth check.', fix: 'List style and taste explicitly as out of scope, and set the priority order.' },
          { name: 'Unsupported claims', symptom: '"This could have a race condition" with no interleaving named.', fix: 'Require the triggering input or interleaving for every finding.' },
          { name: 'Rewrite envy', symptom: 'A proposal to replace the module instead of reviewing it.', fix: 'Forbid rewrite proposals and cap the number of findings.' },
          { name: 'Pad-to-length', symptom: 'Invented minors so the reply looks thorough.', fix: 'Give it a legitimate short exit: output "no blocking issues" and stop.' }
        ],
        checklist: [
          'Files and diff delimited',
          'Concerns in scope listed',
          'Style and taste ruled out',
          'Severity levels defined',
          'Every finding must quote a location',
          'Legitimate short exit for clean code'
        ]
      },
      {
        id: 'email',
        name: 'Email or message drafting',
        tagline: 'Front-load the ask, budget the words, kill the apology spiral.',
        when: 'Email, Slack, LinkedIn, an apology, a chase-up, a decline, or anything a busy person reads on a phone.',
        shift: 'Write from the reader\'s calendar, not your feelings. Most bad drafts bury the ask under context and then soften it with hedging, which reads as uncertainty rather than courtesy.',
        anatomy: [
          { section: 'Situation and stake', purpose: 'Gives the writer the two facts that decide tone: what happened and what the reader loses.' },
          { section: 'Relationship and power', purpose: 'A message to a peer, a client and a regulator differ in register more than in content.' },
          { section: 'The ask', purpose: 'Names what the reader must do, by when, so the draft can front-load it.' },
          { section: 'Register rules', purpose: 'Converts a negative like "do not sound desperate" into positive behaviour the model can perform.' },
          { section: 'Variants', purpose: 'A shorter channel-native version costs one line and saves a second round trip.' }
        ],
        template: 'SITUATION: {{what happened}} | STAKE: {{what the reader loses or must decide}}\nREADER: {{role, relationship, how busy, how they will react}}\nCHANNEL: {{email | slack | linkedin}}, read on {{phone}}, so only the first {{80}} characters are seen before the reader decides.\nASK: {{the one action you want}} by {{date or deadline}}\nFACTS TO INCLUDE: {{time, name, figure, reference}}\nREGISTER: {{warm but unhurried | flat and factual | firm}}. Sound {{quality you want}} by doing {{concrete behaviour}}, not by {{behaviour to avoid}}.\nSTRUCTURE: subject line under 8 words; first sentence carries the ask or the impact; maximum {{n}} sentences; one line per idea; closing line contains the next step and who owns it.\nBANNED: {{apology spiral, passive aggression, exclamation marks, jargon, hedging like "just" and "if possible"}}.\nDELIVER: (1) subject line, (2) body, (3) a version under {{30}} words for chat, (4) one alternative opening that is {{firmer|softer}}.\nIf a fact is missing write {{ASK_ME}} and do not invent a date, a name or a reason.',
        rewrite: {
          before: 'follow up with client who ghosted me, dont sound desperate',
          after: 'SITUATION: Sent the proposal 12 days ago, no reply. STAKE: the slot we held closes Friday.\nREADER: procurement lead, 3 vendors in parallel, reads email between meetings.\nASK: a yes or no on proceeding, by Thursday.\nFACTS: proposal sent {{DATE}}, slot held until Friday.\nREGISTER: warm but unhurried. Sound easy to say no to by offering an exit, not by adding flattery.\nSTRUCTURE: subject under 6 words; first line states the decision needed; 3 sentences max; last line is the yes/no question.\nBANNED: "just checking in", "as per my previous email", guilt about the delay, more than one question.\nDELIVER: subject, body, and a 20-word Slack version.',
          note: '"Do not sound desperate" is a negative instruction, and negatives are weak levers, so it becomes a positive behaviour: offer an exit. Capping at one question and banning "just checking in" removes the two habits that actually make a chase-up feel weak, and naming the reader\'s situation explains why the deadline belongs in the first line rather than the last.'
        },
        failureModes: [
          { name: 'Buried ask', symptom: 'The action appears in the final paragraph after four sentences of background.', fix: 'Require the first sentence to carry the ask or the impact.' },
          { name: 'Hedging inflation', symptom: '"Just", "possibly", "if you have time" turn a decision into a suggestion.', fix: 'List the banned hedge words explicitly.' },
          { name: 'Apology spiral', symptom: 'Four sentences of remorse, no remediation, reader still does not know the plan.', fix: 'Cap apologies at one clause and require a next step with an owner.' },
          { name: 'Channel mismatch', symptom: 'A 200-word email drafted for a thread that will be read in Slack.', fix: 'Ask for a channel-native short variant with a hard word count.' }
        ],
        checklist: [
          'Reader and relationship named',
          'Ask stated in the first sentence',
          'One question, one deadline',
          'Negative tone rules rewritten as positive behaviour',
          'Hedge words banned by name',
          'Short channel variant included'
        ]
      },
      {
        id: 'prose-edit',
        name: 'Rewriting or polishing text',
        tagline: 'Preserve the voice, name the rule, show the diff.',
        when: 'Tightening a draft, fixing register, removing filler, or adapting text for a different audience without making it sound like somebody else wrote it.',
        shift: 'Editing is a set of rules, not a mood. Say which rules apply and which are frozen, or the model will rewrite your voice along with your comma splices.',
        anatomy: [
          { section: 'Source', purpose: 'The text itself, delimited, so edits can be located and trusted.' },
          { section: 'Target reader and purpose', purpose: 'Decides register and what to cut; the same paragraph edits differently for a board and a blog.' },
          { section: 'Edit rules', purpose: 'Explicit operations such as "cut 20 percent" or "no sentence over 25 words" instead of "make it better".' },
          { section: 'Invariants', purpose: 'Protects the phrases, claims and terminology that must survive untouched.' },
          { section: 'Change log', purpose: 'Makes the edit auditable, which is the only way you can catch a silently changed claim.' }
        ],
        template: 'SOURCE:\n{{TEXT}}\nREADER and PURPOSE: {{who reads it, what it must cause}}\nTARGET: {{word count}} words, reading level {{audience level}}, register {{adjective + not-X}}.\nEDIT RULES:\n- Cut {{percent}} percent with no loss of information or claim.\n- No sentence longer than {{n}} words. No paragraph longer than {{n}} sentences.\n- Prefer the specific noun and the active verb. Delete intensifiers, hedges and zombified forms.\n- Keep every number, name, product term and citation exactly as written.\nINVARIANTS (do not touch): {{signature phrases, terminology, claims, legal wording}}.\nDO NOT: add claims, add enthusiasm, add a hook, restructure into bullets unless asked, or change tense or person.\nDELIVER: (1) the edited text, (2) a change log of at most {{6}} lines each as "removed/changed X because Y", (3) flag any sentence you could not fix without changing meaning as NEEDS AUTHOR.',
        rewrite: {
          before: 'make this sound more professional',
          after: 'SOURCE:\n{{PASTE PARAGRAPHS}}\nREADER and PURPOSE: prospective customers evaluating a migration; must survive a technical reader.\nTARGET: 140 words, plain English, direct and unboastful.\nEDIT RULES: cut 30 percent, no sentence over 20 words, delete intensifiers and hedges, active verbs, keep every figure and product name verbatim.\nINVARIANTS: the phrase "zero-downtime cutover" and the 41 percent figure must survive word for word.\nDO NOT: add claims, add enthusiasm, add a hook, or convert to bullets.\nDELIVER: edited text, a change log of max 5 lines, and NEEDS AUTHOR on anything unfixable without changing meaning.',
          note: '"More professional" has no defined target, so the model defaults to corporate blandness and usually invents polish by adding adjectives. A word budget, a sentence cap and an intensifier ban do the actual work, while the invariants stop it from quietly rewriting the sentence you were legally or technically attached to.'
        },
        failureModes: [
          { name: 'Voice transplant', symptom: 'The draft comes back fluent and unrecognisable as you.', fix: 'Paste two sentences you like as a register sample and require invariants.' },
          { name: 'Silent meaning drift', symptom: 'A hedge or a quantifier disappears and a claim becomes stronger than the source.', fix: 'Require a change log and forbid changing any number, quantifier or claim.' },
          { name: 'Decorative additions', symptom: 'A punchy hook and a call to action appear in your internal memo.', fix: 'Forbid new claims, hooks and enthusiasm; require the deliverable be an edit not an expansion.' },
          { name: 'Bulletification', symptom: 'Prose returned as a bullet list because the model finds it easier.', fix: 'Say "keep it as running prose, do not add bullets".' }
        ],
        checklist: [
          'Source text delimited',
          'Reader and purpose stated',
          'Word count and sentence cap given',
          'Invariant phrases listed',
          'Additions explicitly forbidden',
          'Change log requested'
        ]
      },
      {
        id: 'summarize',
        name: 'Summarising or condensing',
        tagline: 'Fix the altitude, the length and the no-additions rule.',
        when: 'A report, transcript, thread, paper or contract that must become shorter without becoming wrong.',
        shift: 'Compression fails at the edges, not the middle. Specify the altitude the summary sits at and forbid anything absent from the source, or you get a confident summary containing a fact the source never made.',
        anatomy: [
          { section: 'Source and chunk', purpose: 'Names what is being summarised; long material needs explicit chunking so the tail is not skimmed.' },
          { section: 'Altitude and reader', purpose: 'Decides what counts as a main point: an executive needs decisions, an engineer needs constraints.' },
          { section: 'Coverage rule', purpose: 'Forces the model to allocate attention across the whole source instead of front-loading it.' },
          { section: 'Fidelity rule', purpose: 'Bans additions and requires a quote or locator for each figure, which is how hallucinated summaries get caught.' },
          { section: 'Gap disclosure', purpose: 'A named Omitted section turns silent dropping into a visible trade-off.' }
        ],
        template: 'SOURCE:\n{{TEXT, or "PART {{i}} of {{n}}" when chunking}}\nREADER: {{who}}. ALTITUDE: {{one-line brief | decision-ready | full technical detail}}.\nLENGTH: {{n}} words or {{n}} bullets, hard maximum.\nDEFINITIONS: say what counts as a risk, a decision or a claim here, because the source will not define its own words.\nMUST COVER: {{topics that must appear}}, and every section of the source contributes at least one point.\nFIDELITY: include nothing absent from the source. Every figure, name and date must be copyable from it verbatim. Where the source is ambiguous, mark it AMBIGUOUS instead of resolving it.\nDROP: background, repetition, examples already familiar to the reader, and the model\'s own commentary or advice unless asked.\nFRAMING: state the findings directly. No throat-clearing opener such as "this document discusses" or "the report covers", and no closing offer to help further.\nDELIVER: (1) one sentence stating what the source is and concludes, (2) the {{n}} points, each with a section name or quote as its locator, (3) an OMITTED line naming what was cut for length, (4) an UNSOURCED line, which should read "none".',
        rewrite: {
          before: 'summarise this report',
          after: 'SOURCE:\n{{PASTE REPORT}}\nREADER: our COO. ALTITUDE: decision-ready, no background.\nLENGTH: max 180 words.\nMUST COVER: the recommendation, the cost, the two risks, the decision needed and by when. Every one of the 6 sections must contribute at least one point.\nFIDELITY: nothing absent from the source. Copy figures verbatim. Mark AMBIGUOUS where the source conflicts with itself.\nDROP: the market context in section 1, the vendor history, all footnotes.\nDELIVER: one sentence on what the report concludes; 5 points each carrying its section name; an OMITTED line; an UNSOURCED line that should read "none".',
          note: '"Summarise this" leaves altitude, length and coverage undefined, so the model writes an abstract of the first third. Requiring every section to contribute fixes the tail-skim, and the UNSOURCED line is a cheap trap that surfaces an invented figure before your COO does.'
        },
        failureModes: [
          { name: 'Head-loading', symptom: 'The summary covers sections 1-2 and glosses everything after.', fix: 'Require each section to contribute at least one point, and chunk long sources with PART i of n.' },
          { name: 'Confident addition', symptom: 'A tidy figure or date appears that the source never contained.', fix: 'Require a verbatim locator per point plus an UNSOURCED line at the end.' },
          { name: 'Altitude mismatch', symptom: 'A 400-word abstract of a document the reader needed in 5 lines.', fix: 'Name the reader and the altitude, and give a hard word ceiling.' },
          { name: 'Advice leakage', symptom: 'The summary ends with recommendations you did not ask for.', fix: 'List commentary in DROP and ask only for what the source states.' }
        ],
        checklist: [
          'Source delimited and chunked if long',
          'Reader and altitude named',
          'Hard word or bullet ceiling',
          'Coverage rule across all sections',
          'Additions forbidden with a locator per point',
          'Omitted material disclosed'
        ]
      },
      {
        id: 'research',
        name: 'Research and sourcing',
        tagline: 'Separate what is known, what is claimed and what you invented.',
        when: 'Facts, comparisons, market sizing, prior art, citations, or any answer that will be repeated to somebody who may check it.',
        shift: 'Treat the model as a recall engine with no memory of how sure it was. Force every claim to carry its own provenance, or a plausible guess arrives formatted identically to a fact.',
        anatomy: [
          { section: 'Question and use', purpose: 'A question with a named use narrows scope; "for a board slide" and "for a feasibility test" need different depth.' },
          { section: 'Recency and scope', purpose: 'Pins the time window and geography, which is where most confident factual errors live.' },
          { section: 'Provenance schema', purpose: 'Per-claim source, date and confidence turns unverifiable prose into a checkable table.' },
          { section: 'Refusal rule', purpose: 'Explicitly permits "not found", without which the model manufactures a citation.' },
          { section: 'Verification list', purpose: 'Handing back the claims worth checking concentrates your review effort where it pays.' }
        ],
        template: 'QUESTION: {{the precise question}} | USE: {{where the answer will be used}} | DEPTH: {{quick orientation | decision grade | cite-checked}}\nSCOPE: {{time window, geography, industry, segment}}. Recency matters: {{yes - prefer the newest available | no}}.\nRULES:\n- Label every claim FACT (well established), RECALL (from training data, unverified), or INFERENCE (reasoned, not known).\n- For each claim give: source name, date if known, and a confidence of high | medium | low.\n- Never invent a citation, URL, paper title, author or statistic. An empty cell is a correct answer.\n- Say NOT FOUND rather than approximating. Separate consensus from contested points and name both sides.\n- If my question contains a false premise, correct it before answering.\nDELIVER: (1) a direct answer in 3 sentences, (2) a table of claims with the labels above, (3) CONTESTED: what practitioners disagree on, (4) VERIFY FIRST: the {{3}} claims most worth checking by hand and what would confirm each.\nIf you cannot answer within scope, state the limit of your knowledge and the date it ends.',
        rewrite: {
          before: 'what are the best tools for social listening',
          after: 'QUESTION: Which social listening tools hold up for a 12-person team monitoring 3 brands? USE: shortlist for a 20 minute procurement call. DEPTH: decision grade.\nSCOPE: tools shipping today, English-language monitoring, under 400 USD per month. Recency matters: yes, prefer current.\nRULES: label each claim FACT, RECALL or INFERENCE; give source and date per claim; never invent a price, a URL or a feature; write NOT FOUND instead of guessing; separate what is documented from what is reputation.\nDELIVER: (1) direct answer in 3 sentences, (2) table of the 5 candidates with price basis, limits, and confidence, (3) CONTESTED: where reviewers disagree, (4) VERIFY FIRST: the 3 claims most likely to be stale and how I would check each.',
          note: 'The original invites a listicle. The rewrite fixes a budget, a team size and a use, which makes the shortlist short, and the FACT/RECALL/INFERENCE labels plus a ban on invented prices are what stop a stale price being quoted to procurement. VERIFY FIRST turns the answer into a worklist instead of a set of assertions.'
        },
        failureModes: [
          { name: 'Fabricated citation', symptom: 'A real-looking paper, author and URL that resolves nowhere.', fix: 'State that an empty source cell is a correct answer and require NOT FOUND instead.' },
          { name: 'Undated fact', symptom: 'Pricing, versions or market share presented as timeless; usually months stale.', fix: 'Require a date per claim and flag recency sensitivity.' },
          { name: 'Confidence flattening', symptom: 'A guess and a well-established fact read identically.', fix: 'Require FACT / RECALL / INFERENCE labels per claim.' },
          { name: 'Premise absorption', symptom: 'It answers a question built on a false assumption as if the assumption held.', fix: 'Add "correct a false premise before answering".' }
        ],
        checklist: [
          'Question has a named use and depth',
          'Time window and scope pinned',
          'Provenance label per claim',
          'Invented citations forbidden with a NOT FOUND exit',
          'Consensus separated from contested',
          'Verification worklist returned'
        ]
      },
      {
        id: 'extract',
        name: 'Structured extraction',
        tagline: 'Pin the schema, define null, demand valid output every time.',
        when: 'Pulling fields out of invoices, emails, CVs, tickets or PDFs into JSON, CSV or a database shape.',
        shift: 'You are writing a parser, not asking a question. Every ambiguity you leave undefined becomes a different answer on row 4,000, and none of them will be wrong in an obvious way.',
        anatomy: [
          { section: 'Schema', purpose: 'Exact keys, types and allowed values; the single most important element, since a schema stated in prose is a schema that drifts.' },
          { section: 'Null policy', purpose: 'Defines the difference between missing, empty, unreadable and zero, which is where extraction quietly corrupts data.' },
          { section: 'Normalisation', purpose: 'Fixes date format, currency, casing and units so downstream code can compare values.' },
          { section: 'Edge rules', purpose: 'Handles repeats, multi-value fields, merged cells and near-duplicates by rule rather than by taste.' },
          { section: 'Output discipline', purpose: 'Raw JSON only, no prose and no code fences, so the output can be piped without cleanup.' }
        ],
        template: 'TASK: Extract from each document into exactly this schema, no extra or renamed keys:\n{{SCHEMA with key, type, allowed values, required or nullable}}\nNULL POLICY: missing -> null. Empty by design -> "". Unreadable -> null plus the field listed in problems. Never 0, never "N/A", never a guess.\nNORMALISE: dates to YYYY-MM-DD. Currency to ISO code plus a number, no symbols. Names trimmed, single-spaced. Country to ISO-2. Booleans only true or false.\nEDGE RULES:\n- Repeated values: keep the first, count the repeats in {{field}}_count.\n- Multiple values in one field: return an array, even for one item.\n- Two conflicting values: prefer the one from {{authoritative location}} and set conflicted=true.\n- A near match is not a match: if only {{fuzzy condition}} holds, set matched=false.\nOUTPUT: valid JSON only, no prose, no markdown fences, no commentary. One object per input document, in input order, wrapped as {{"results": [...]}}.\nBEFORE ANSWERING: re-read the schema, confirm every key is present or explicitly null, confirm the object parses, and confirm you copied rather than reconstructed every value.\nSAMPLE:\nINPUT: {{one short real example}}\nOUTPUT: {{the exact expected JSON}}',
        rewrite: {
          before: 'pull the name, date and total out of these invoices',
          after: 'TASK: Extract into exactly this schema:\n{"vendor": string|null, "invoice_no": string|null, "date": "YYYY-MM-DD"|null, "total": number|null, "currency": ISO-4217|null, "problems": string[]}\nNULL: missing -> null, never 0 and never "N/A".\nNORMALISE: dates to YYYY-MM-DD; totals as plain numbers, thousands separator removed; currency from the symbol or the code in the document.\nEDGE: if two totals appear, use the one under "Amount due" and append "duplicate_total" to problems. If the date is a range, take the later date.\nOUTPUT: valid JSON only, no prose, no code fences, one object per invoice in input order.\nBEFORE ANSWERING: confirm every key exists or is null, the JSON parses, and each value was copied from the document.\nSAMPLE:\nINPUT: ACME Ltd / Inv 2024-118 / 3 May 2024 / Amount due 2,400.00 EUR\nOUTPUT: {"vendor":"ACME Ltd","invoice_no":"2024-118","date":"2024-05-03","total":2400,"currency":"EUR","problems":[]}',
          note: 'The original produces something that looks like a table and cannot be loaded. Pinning the schema with types and nullability, deciding that a missing total is null rather than 0, and adding one worked sample fixes the three failure modes that actually break pipelines: key drift, silent zero-substitution and inconsistent date formats.'
        },
        failureModes: [
          { name: 'Schema drift', symptom: 'Keys appear, disappear or change case between records.', fix: 'State the schema literally with key names and types, and require "no extra or renamed keys".' },
          { name: 'Null invented as zero', symptom: 'Missing values become 0 or "N/A", which then flow into averages.', fix: 'Define a null policy distinguishing null, empty string and zero.' },
          { name: 'Reconstructed values', symptom: 'A plausible-looking invoice number that is not the one printed.', fix: 'Require copied-not-reconstructed, and a verbatim locator for anything ambiguous.' },
          { name: 'Prose in the payload', symptom: '"Here is the JSON you asked for:" glued to the object, breaking the parser.', fix: 'Demand raw JSON only, no fences, no commentary, and give a sample output shape.' }
        ],
        checklist: [
          'Schema literal with types and nullability',
          'Null policy distinguishes null, empty and zero',
          'Normalisation rules for dates, currency, casing',
          'Conflict and multi-value rules stated',
          'Raw JSON only, no prose or fences',
          'One worked input-output sample included'
        ]
      },
      {
        id: 'decide',
        name: 'Making a decision',
        tagline: 'Force weights, a threshold and a reversal condition, not a list of pros.',
        when: 'Two or more options and a real choice: vendors, architecture, offers, hires, build versus buy, take it or leave it.',
        shift: 'Do not ask which option is best; ask what has to be true for each option to win. Pros-and-cons requests return a balanced wash that lets you do nothing, which is the worst available outcome.',
        anatomy: [
          { section: 'Decision and stakes', purpose: 'Names the choice, the deadline and the reversibility, since a two-week reversible experiment needs far less analysis.' },
          { section: 'Criteria with weights', purpose: 'Makes your values explicit so the trade-off is arithmetic rather than a tone-of-voice contest.' },
          { section: 'Hard constraints', purpose: 'Separates disqualifiers from preferences, which is how options get eliminated honestly.' },
          { section: 'Evidence demand', purpose: 'Requires numbers or named unknowns, exposing which comparisons are pure guesswork.' },
          { section: 'Reversal condition', purpose: 'Turns the recommendation into something falsifiable next month instead of a one-off verdict.' }
        ],
        template: 'DECISION: {{the choice, in one sentence}} | BY WHEN: {{date}} | REVERSIBLE: {{yes in n days | no}}\nOPTIONS: {{A, B, C, plus the honest "do nothing" option}}\nCRITERIA and WEIGHTS: {{criterion 1}} {{percent}}, {{criterion 2}} {{percent}}, {{criterion 3}} {{percent}}, {{cost}} {{percent}}. Weights are mine; do not silently rebalance them.\nHARD CONSTRAINTS: {{budget cap, non-negotiables}}. An option failing one is eliminated, not penalised.\nMY CURRENT LEAN: {{option}} because {{reason}} - argue against it hardest.\nDO THIS:\n1. Score each option on each criterion 1-5, one line of justification each. Mark any score based on an assumption UNKNOWN.\n2. Show the weighted totals and say which single weight change would flip the ranking.\n3. Name the strongest argument against your recommendation, in its best form.\n4. State what has to be true for each option to win, and the cheapest test of that.\n5. Give the reversal condition: what evidence within {{n}} months would mean this was the wrong call.\nCONSTRAINTS: no hedged both-sides conclusion, no "it depends" without a recommendation, do not invent figures - mark them UNKNOWN and price the unknown.',
        rewrite: {
          before: 'should i take the new job offer',
          after: 'DECISION: Accept offer B or stay. BY WHEN: Friday. REVERSIBLE: no.\nOPTIONS: stay, offer B, or negotiate a counter with my current employer.\nCRITERIA and WEIGHTS: comp 30, scope and learning 25, team and manager 20, hours and location 15, job security 10.\nHARD CONSTRAINTS: nothing below 155 base; no more than 2 days a week on site.\nMY CURRENT LEAN: stay, because the manager change has gone well - argue against this hardest.\nDO THIS:\n1. Score each option 1-5 per criterion, one line each, mark UNKNOWN where I gave you no data.\n2. Show weighted totals and name the weight change that flips the ranking.\n3. State the strongest argument against your recommendation.\n4. For each option, what has to be true for it to win, and the cheapest test before Friday.\n5. Reversal condition: what 12-month evidence would prove this wrong.\nCONSTRAINTS: do not invent salary bands or market data, mark them UNKNOWN and tell me what to ask for.',
          note: 'The bare question invites a therapy-shaped non-answer. Supplying weights makes the trade-off explicit and falsifiable, forcing the "do nothing / negotiate" option into view prevents a false binary, and "argue against my current lean hardest" is the specific instruction that converts agreement into stress-testing.'
        },
        failureModes: [
          { name: 'Both-sides drift', symptom: 'A balanced essay that ends "only you can decide".', fix: 'Ban hedged conclusions and require a recommendation plus the weight change that would flip it.' },
          { name: 'Invented criteria', symptom: 'It weights factors you never mentioned, steering the result.', fix: 'Supply your own weights and forbid silently rebalancing them.' },
          { name: 'Invented figures', symptom: 'Salary bands, market rates or benchmarks appear with no source.', fix: 'Require UNKNOWN marks and a list of what to go and find out.' },
          { name: 'Binary framing', symptom: 'Two options presented when three or four exist.', fix: 'Require the honest "do nothing" option and any option I left out.' }
        ],
        checklist: [
          'Choice stated with a deadline and reversibility',
          'All options listed including doing nothing',
          'Criteria weighted by you, not the model',
          'Hard constraints separated from preferences',
          'Scoring shows the flip condition',
          'Reversal condition stated'
        ]
      },
      {
        id: 'ideate',
        name: 'Brainstorming ideas',
        tagline: 'Constrain it, diversify it, then make it rank its own favourites.',
        when: 'Names, angles, campaign concepts, hypotheses, feature candidates, or any list where the first ten answers are the obvious ones.',
        shift: 'Ask for volume in one call and judgement in the next. Generating and criticising together collapses output toward the safe middle, because the model self-censors while it is still diverging.',
        anatomy: [
          { section: 'Brief and constraints', purpose: 'The subject, audience and hard boundaries, since unbounded ideation returns the modal answer for the category.' },
          { section: 'Divergence instruction', purpose: 'Forces breadth by requiring distinct categories, not merely more items in the same one.' },
          { section: 'Ban list', purpose: 'Removes the cliches you can already smell, which frees the model toward the unusual end of its range.' },
          { section: 'Separate scoring pass', purpose: 'A second call that ranks on stated criteria avoids the flattening effect of critiquing while creating.' },
          { section: 'Feasibility reality', purpose: 'Attaches the cost and dependency that decide whether an idea is a plan or a poster.' }
        ],
        template: 'BRIEF: Generate {{n}} ideas for {{subject}} aimed at {{audience}} to achieve {{measurable outcome}}.\nCONSTRAINTS: {{budget, channel, brand rules, things that are off the table}}\nSEEDS: here is what I have already tried or rejected, so do not repeat it: {{list}}.\nDIVERGE: ideas must fall into at least {{4}} genuinely different categories: {{e.g. audience-shift, format, partnership, contrarian, constraint-inverted}}. No two ideas may share a mechanism. Order is irrelevant, so do not front-load the safest ones.\nBANNED: {{cliche list}}, puns on the product name, anything that starts "leverage AI", and generic advice that would apply to any company.\nLENS: propose 2 ideas that only work if budget were zero, and 2 that only work if we had ten times it.\nFOR EACH IDEA: a name, one sentence of what actually happens, the first concrete step, and the weakest point in it.\nTHEN, IN A SEPARATE PASS, rank on: {{impact}} {{effort}} {{fit with our constraints}} {{how testable in 2 weeks}}. Output the top {{5}} with a one-line reason and the cheapest experiment that would falsify each.\nFORMAT: numbered list, one line per idea, no preamble, no closing summary, no praise.\nDO NOT: pad to reach the count, repeat an idea with new wording, or tell me any of these are "great" or "innovative".',
        rewrite: {
          before: 'give me some marketing ideas for my coffee shop',
          after: 'BRIEF: 15 ideas to grow weekday morning trade at one independent coffee shop within 400m, budget 300 per month.\nCONSTRAINTS: no discounting below cost, no app build, staff of three, no social team.\nDIVERGE: at least 4 distinct categories - neighbourhood partnership, routine-anchoring, in-store mechanics, local visibility, contrarian. No two ideas may use the same mechanism.\nBANNED: loyalty cards, "post more reels", loyalty-app puns, anything requiring a hire.\nFOR EACH IDEA: name, one sentence of what happens, first step this week, weakest point.\nSEPARATE PASS: rank on weekday footfall impact, effort, fit with 3 staff, testability in 2 weeks. Top 5 with the cheapest test for each.\nDO NOT: pad to 15, reword repeats, or praise any idea.',
          note: 'A 400m radius, a three-person staff and a "no discounting" rule are what make these ideas different from the loyalty-card answer every model gives first. Requiring distinct mechanisms blocks the ten-variants-of-one-idea pattern, and splitting ranking into a second pass keeps the long tail alive long enough to be scored.'
        },
        failureModes: [
          { name: 'Modal list', symptom: 'Ten ideas that any business in the category already tried.', fix: 'Set a ban list and require distinct categories and mechanisms.' },
          { name: 'Padding', symptom: 'Item 14 is item 3 in different words.', fix: 'Say "order is irrelevant, do not reword repeats", and ask for the weakest point per idea.' },
          { name: 'Premature pruning', symptom: 'Only safe ideas survive because scoring happened during generation.', fix: 'Split into two calls: diverge first, rank second.' },
          { name: 'Flattery', symptom: '"This groundbreaking concept will revolutionise..." attached to a mediocre idea.', fix: 'Ban praise and require the weakest point instead.' }
        ],
        checklist: [
          'Brief has audience and a measurable outcome',
          'Budget and channel constraints given',
          'Distinct categories and mechanisms required',
          'Cliche ban list supplied',
          'Weakest point required per idea',
          'Ranking deferred to a second pass'
        ]
      },
      {
        id: 'teach',
        name: 'Explaining or teaching',
        tagline: 'Set the starting point, the analogy, and the check that it landed.',
        when: 'Understanding a concept, a codebase, a paper, a legal clause, or training somebody else to understand it.',
        shift: 'Specify the reader\'s current model, not their intelligence. Explanation fails by skipping a step the reader does not have, so name the exact things you already believe and let the model build from there.',
        anatomy: [
          { section: 'Starting model', purpose: 'What you already know and, more usefully, what you currently believe wrongly, since misconceptions are what block new material.' },
          { section: 'Goal of understanding', purpose: 'Distinguishes being able to recognise an answer from being able to use it.' },
          { section: 'Constraints on form', purpose: 'Length, ordering and permitted analogies keep the explanation from sprawling into a textbook.' },
          { section: 'Check for understanding', purpose: 'Asks for a test the reader can self-administer, which is the only way to know the explanation worked.' },
          { section: 'Failure disclosure', purpose: 'Asking for the common mistake tells you where you are most likely to go wrong in practice.' }
        ],
        template: 'EXPLAIN: {{topic or artifact}}\nI ALREADY KNOW: {{what is solid}}. I CURRENTLY BELIEVE, POSSIBLY WRONG: {{your stated mental model}}.\nGOAL: I need to be able to {{recognise it | use it in a decision | implement it | explain it to a colleague}}.\nFORM: {{n}}-word ceiling. Start from what I know, introduce one new concept at a time, and never use a term before defining it in plain words. Use an analogy from {{domain I know well}} and state where the analogy breaks.\nINCLUDE:\n1. The one-sentence version.\n2. The mechanism: why it behaves the way it does, not just what it does.\n3. The mistake almost everyone makes here, and how to notice you made it.\n4. A worked example with real numbers, then a second one I can try myself with the answer hidden at the end.\n5. Three questions that check whether I actually understood, ordered hardest last.\nRULES: if my stated belief is wrong, correct it in the first line rather than working around it. If the topic needs a prerequisite I said I did not have, name the prerequisite and explain that first.',
        rewrite: {
          before: 'explain database indexes',
          after: 'EXPLAIN: why my Postgres query is not using the index I built.\nI ALREADY KNOW: SQL, joins, roughly that an index is like a book index. I CURRENTLY BELIEVE, POSSIBLY WRONG: an index makes any query on that column fast.\nGOAL: I need to be able to diagnose this myself from an EXPLAIN plan next time.\nFORM: 250 word ceiling, one new concept at a time, analogy from something a developer already uses, and say where the analogy fails.\nINCLUDE: the one-sentence version; the mechanism of selectivity and why the planner skips an index; the mistake most people make here; a worked EXPLAIN example with real numbers plus one for me to try with the answer at the bottom; 3 check questions, hardest last.\nRULES: if my belief is wrong, correct it in the first line. If I need a prerequisite first, name it and teach that first.',
          note: 'Asking for indexes gets you the book-index analogy you already had. Declaring your possibly-wrong belief lets the model correct the specific misconception instead of explaining around it, and demanding an EXPLAIN-based worked example converts recognition into a diagnostic skill you can reuse.'
        },
        failureModes: [
          { name: 'Wrong altitude', symptom: 'An intro-level answer to a practitioner-level question, or the reverse.', fix: 'State what you already know and what you need to be able to do afterwards.' },
          { name: 'Jargon debt', symptom: 'Explains the unfamiliar term using three terms you do not have.', fix: 'Require one new concept at a time and no term used before it is defined.' },
          { name: 'Unstated analogy failure', symptom: 'The analogy is load-bearing and misleading in exactly the edge case that matters.', fix: 'Ask it to state where the analogy breaks.' },
          { name: 'No way to check', symptom: 'You finish reading feeling you understood, then cannot apply it.', fix: 'Require self-test questions ordered hardest last plus a practice example with the answer hidden.' }
        ],
        checklist: [
          'Current knowledge and misconceptions stated',
          'Goal is a capability, not familiarity',
          'One new concept at a time',
          'Analogy supplied with its breaking point',
          'Common mistake named',
          'Self-check questions included'
        ]
      },
      {
        id: 'translate',
        name: 'Translation or localisation',
        tagline: 'Choose register and glossary, then say what must not move.',
        when: 'Translating copy, UI strings, documents or subtitles, or adapting content for another market rather than merely another language.',
        shift: 'Translate the function of the sentence, not its words. State who reads it, what it must make them do, and which strings are legally or technically frozen, or a button label will come back as a polite paragraph.',
        anatomy: [
          { section: 'Direction and variant', purpose: 'Names the target language and its regional variant, which decides vocabulary and formality before anything else.' },
          { section: 'Function and register', purpose: 'A button, a contract and a joke all demand different choices from the same source sentence.' },
          { section: 'Glossary', purpose: 'Fixes product names, branded verbs and recurring terms so consistency survives across a long file.' },
          { section: 'Do-not-translate list', purpose: 'Protects placeholders, code tokens, legal wording and proper nouns.' },
          { section: 'Translator notes', purpose: 'Surfaces ambiguity and untranslatables at the point of origin, where you can still fix the source.' }
        ],
        template: 'TRANSLATE {{source language}} to {{target language, regional variant}}.\nTEXT:\n{{CONTENT}}\nFUNCTION: {{button label | error message | legal clause | marketing headline}}. The reader should {{what they must do or feel}}.\nREGISTER: {{formal tu/vous equivalent, technical, warm}}. Reading level {{audience}}. Sentence length natural to {{target language}}, not mirrored from English.\nGLOSSARY - use these consistently: {{term}} = {{translation}}; {{term}} = {{translation}}.\nDO NOT TRANSLATE: {{product names, code, variables, placeholders like %s or {{var}}, units, legal wording marked FROZEN}}. Preserve every placeholder exactly and in the same relative order.\nLOCALISATION: adapt currency, date format, number format, address form, and idioms to {{market}}. If a pun or idiom has no equivalent, do not force one; write a natural alternative and flag it.\nDELIVER per segment: (1) translation, (2) literal back-translation only where meaning shifted, (3) NOTE where the source was ambiguous, untranslatable, or looks wrong.\nCONSTRAINTS: keep the character budget of {{n}} for UI strings, do not add politeness the source lacks, do not soften or strengthen claims.',
        rewrite: {
          before: 'translate this to german: your session expired, please sign in again',
          after: 'TRANSLATE English to German (Germany).\nTEXT: "Your session expired. Please sign in again."\nFUNCTION: modal error message in a self-serve analytics dashboard. Reader should understand nothing was lost and re-enter a password.\nREGISTER: semi-formal technical, singular "Sie", no exclamation marks. Short, because it sits in a 40 character wide dialog.\nGLOSSARY: session = Sitzung, sign in = anmelden (not einloggen), dashboard = Dashboard.\nDO NOT TRANSLATE: product name "Pulse", the placeholder {{user_email}}.\nLOCALISATION: use German sentence order rather than mirroring English word order.\nDELIVER: (1) translation, (2) literal back-translation where meaning shifts, (3) NOTE if the source implies data loss it does not mean.\nCONSTRAINTS: max 45 characters per line, do not add apology the English does not carry.',
          note: 'The one-line ask gets you a grammatically correct but wrong-register string, usually with "einloggen" and an apology bolted on. Naming it as a modal error message, setting Sie, fixing three glossary terms and capping the character count produce something that fits the dialog and matches every other string in the product.'
        },
        failureModes: [
          { name: 'Register mismatch', symptom: 'A casual toast message translated into formal written prose, or the reverse.', fix: 'Name the function of the string and the desired register explicitly.' },
          { name: 'Broken placeholders', symptom: 'Variable tokens translated or reordered, so the string crashes at runtime.', fix: 'Add a do-not-translate list and require placeholders preserved exactly.' },
          { name: 'Terminology drift', symptom: 'Three different words for the same feature across one file.', fix: 'Supply a glossary for recurring and branded terms.' },
          { name: 'Silent idiom substitution', symptom: 'A joke replaced by a flat sentence and nobody knows a choice was made.', fix: 'Require a NOTE whenever the translation departs from the literal meaning.' }
        ],
        checklist: [
          'Language variant specified, not just language',
          'Function and register of each string stated',
          'Glossary for recurring terms',
          'Placeholders and frozen strings protected',
          'Local format conventions requested',
          'Notes required where meaning shifts'
        ]
      },
      {
        id: 'data-sql',
        name: 'Data, spreadsheets or SQL',
        tagline: 'Ship the schema and the definition of a row, then the query.',
        when: 'Writing or fixing SQL, spreadsheet formulas, joins between mismatched exports, or any number people will act on.',
        shift: 'Ambiguity in data work is not stylistic, it is arithmetic. Define what one row means and what each metric counts before asking for the query, or a double join will quietly inflate the revenue figure by a third.',
        anatomy: [
          { section: 'Engine and version', purpose: 'Dialect decides function availability; a window function in one engine is not in another.' },
          { section: 'Schema', purpose: 'Real table or column names with types, so the output references something that exists.' },
          { section: 'Grain', purpose: 'What one row represents, which is the single most common source of wrong numbers in SQL answers.' },
          { section: 'Metric definitions', purpose: 'Counts, deduplication rules, time zone and inclusion windows are where analysts disagree.' },
          { section: 'Verification', purpose: 'Requires a sanity check on row counts and totals, the fastest way to catch fan-out.' }
        ],
        template: 'ENGINE: {{PostgreSQL 16 | MySQL 8 | BigQuery | Excel 365 | pandas 2}}\nSCHEMA:\n{{tables or sheets with columns, types, and keys}}\nGRAIN: one result row = {{what one row represents}}. Source row grain: {{grain of each input}}.\nMETRIC DEFINITIONS:\n- {{metric A}} = {{formula, which statuses count, deduplicated by what}}\n- {{metric B}} = {{formula}}\n- Period: {{date column used}}, time zone {{tz}}, boundaries {{inclusive or exclusive}}\nQUESTION: {{what you need to know, in business words}}\nJOIN RULES: state the join type per pair and justify it. If a join can multiply rows, pre-aggregate on the correct key and say so. Nulls on the join key are kept or dropped - state which and why.\nOUTPUT: the query or formula only, commented above each clause with what it does and why it is necessary. Then: expected output columns in order, the row count you expect and why, and one sanity check I can run against a known total.\nCONSTRAINTS: use only names present in the schema, do not invent columns, do not SELECT *, no CTE where a plain query is clearer. If a definition is ambiguous, ask before writing the query.',
        rewrite: {
          before: 'sql to get monthly revenue per customer',
          after: 'ENGINE: PostgreSQL 15\nSCHEMA:\ncustomers(id int pk, name, region)\norders(id int pk, customer_id int fk, status text, total numeric, created_at timestamptz)\norder_items(id, order_id fk, sku, qty)\nGRAIN: one result row = one customer in one calendar month. Source grain: one row per order line.\nMETRICS:\n- revenue = SUM(orders.total), status in (paid, shipped), refunds excluded\n- month = date_trunc month over created_at in UTC\nQUESTION: which customers had no revenue in the last 3 months but did before?\nJOIN RULES: aggregate order_items to order grain before joining - order_items multiplies rows. Keep customers with no orders using a LEFT JOIN and state it.\nOUTPUT: the query, commented per clause, plus expected columns, expected row count logic, and one sanity check comparing total revenue against a known monthly figure.\nCONSTRAINTS: only columns above, no SELECT *, ask me before writing if a definition is ambiguous.',
          note: 'Monthly revenue per customer has at least four hidden decisions: which order statuses count, which date column defines the month, whether line items fan out the total, and what "per customer" means for customers with no orders. All four are answered here, and the pre-aggregation instruction prevents the fan-out that makes a plausible query return an inflated number.'
        },
        failureModes: [
          { name: 'Join fan-out', symptom: 'Totals multiplied by the number of line items per order.', fix: 'State the grain and require pre-aggregation before joining one-to-many tables.' },
          { name: 'Invented columns', symptom: 'A clean query over a table that does not have those fields.', fix: 'Paste the real schema and forbid any name not present in it.' },
          { name: 'Silent metric drift', symptom: 'Revenue counted on created_at when finance reports on paid_at.', fix: 'Define each metric with its date column, statuses and time zone.' },
          { name: 'Wrong dialect', symptom: 'A window function or date function your engine does not have.', fix: 'Name the engine and version at the top of the prompt.' }
        ],
        checklist: [
          'Engine and version named',
          'Real schema pasted, not described',
          'Grain of one output row stated',
          'Metrics defined with statuses and time zone',
          'Fan-out risk addressed explicitly',
          'Sanity check against a known total requested'
        ]
      },
      {
        id: 'plan',
        name: 'Planning or roadmapping',
        tagline: 'Work backwards from a date and make it name the dependencies.',
        when: 'Project plans, launch checklists, migration steps, study schedules, event runbooks, anything with a deadline and unknowns.',
        shift: 'Ask for a plan with owners and dependencies and it will invent both. Ask instead for the critical path, the assumptions and the parts that need a human decision, and you get something you can defend in a meeting.',
        anatomy: [
          { section: 'Outcome and date', purpose: 'A verifiable end state plus a fixed date, which forces trade-offs instead of a wish list.' },
          { section: 'Resources and constraints', purpose: 'People, skills, budget and immovable windows; a plan that ignores these is fiction.' },
          { section: 'Known unknowns', purpose: 'Names the open questions up front so they are scheduled rather than discovered late.' },
          { section: 'Structure demanded', purpose: 'Milestones with owners, dependencies and a critical path make the plan auditable.' },
          { section: 'Risk and slack', purpose: 'Requests contingency and early-warning signals rather than a best-case line from end to end.' }
        ],
        template: 'OUTCOME: {{verifiable end state}} | DEADLINE: {{date}} ({{hard | soft}})\nRESOURCES: {{people and skills}}, {{budget}}, {{tools available}}. Immovable windows: {{freeze periods, events, holidays}}.\nALREADY DONE: {{what exists}} - do not re-plan it.\nKNOWN UNKNOWN: {{open questions}}, {{decisions nobody has made}}.\nBUILD THE PLAN:\n1. Work backwards from the deadline and show the latest start date for each milestone.\n2. Milestones: outcome, owner {{role}}, duration, dependencies, and what "done" means.\n3. Mark the critical path and state which single milestone slipping breaks the date.\n4. Cut line: what you would remove to buy {{n}} days of slack, in order of least regret.\n5. Assumptions you had to make, each marked UNKNOWN if I never stated it.\n6. First-week actions, small enough to start tomorrow, each with an owner.\nRULES: no task longer than {{5}} days without a named sub-step; no task with two owners; do not invent headcount, budget or dates I did not give you - write {{DECIDE}} instead. Give the earliest realistic date if you believe my deadline is not achievable and say which assumption drives that.',
        rewrite: {
          before: 'plan a migration to a new cms in 3 months',
          after: 'OUTCOME: all 240 pages live on the new CMS, old site read-only, zero broken URLs. DEADLINE: 12 weeks (soft, can slip 2).\nRESOURCES: 1.5 devs, 1 content editor, no dedicated QA. Content freeze weeks 9-10.\nALREADY DONE: vendor selected, staging up, 240 URLs exported. Do not re-plan these.\nKNOWN UNKNOWN: whether the legacy URL map is complete; nobody has decided on the redirect owner.\nBUILD THE PLAN:\n1. Work backwards; show latest start per milestone.\n2. Milestones with owner role, duration, dependencies, definition of done.\n3. Mark the critical path and the one slip that breaks the date.\n4. Cut line: what to drop to buy 10 days, least regret first.\n5. Assumptions, marked UNKNOWN where I did not state them.\n6. First-week actions with owners.\nRULES: no task over 5 days without sub-steps, one owner per task, no invented headcount - write {{DECIDE}}. If 12 weeks is not realistic with 1.5 devs, say so and name the driver.',
          note: 'Telling it what is already finished stops the plan spending two weeks on vendor selection you have done. Working backwards from the date rather than forwards from now is what surfaces the content freeze collision, and the cut line gives you something to negotiate with instead of a plan that quietly assumes perfect conditions.'
        },
        failureModes: [
          { name: 'Fictional resourcing', symptom: 'A plan that assumes a QA engineer and a designer you do not have.', fix: 'State people and skills and forbid inventing headcount, using {{DECIDE}} instead.' },
          { name: 'Re-planning finished work', symptom: 'Step 1 is "define requirements" for something already defined.', fix: 'List what is already done and tell it not to re-plan that.' },
          { name: 'No critical path', symptom: 'A flat list of tasks where everything looks equally urgent.', fix: 'Require the critical path and the one milestone whose slip breaks the date.' },
          { name: 'Best-case bias', symptom: 'Durations with no slack and no dependency risk, done to the day.', fix: 'Ask for a cut line and the earliest realistic date if the deadline will not hold.' }
        ],
        checklist: [
          'Outcome is verifiable, date marked hard or soft',
          'Real resources and freeze windows listed',
          'Already-done work excluded',
          'Plan works backwards from the deadline',
          'Critical path and cut line required',
          'Invented resources replaced with {{DECIDE}}'
        ]
      },
      {
        id: 'market',
        name: 'Marketing or social copy',
        tagline: 'Give it the truth, the reader\'s objection and the ban list.',
        when: 'Ad variants, landing copy, subject lines, posts, sequences, product descriptions, anything written to make something happen.',
        shift: 'Models default to marketing voice because marketing voice is everywhere in the training data. The fix is not "sound less like AI", it is supplying specifics the generic voice cannot contain, plus the objection your reader actually has.',
        anatomy: [
          { section: 'Product truth', purpose: 'Only facts you will stand behind, which is what keeps the copy writable when legal or a customer asks.' },
          { section: 'Reader and moment', purpose: 'Who they are and what triggered the read; the same product is pitched differently at a switching moment.' },
          { section: 'Objection and evidence', purpose: 'Names the reason they will not act and the proof that answers it, which is the substance of good copy.' },
          { section: 'Form and channel rules', purpose: 'Character limits, structure and required keywords are hard constraints the platform enforces anyway.' },
          { section: 'Voice ban list', purpose: 'The fastest lever available: naming the cliches to avoid works better than naming a style to imitate.' }
        ],
        template: 'TRUTH (only these facts): {{what it does}}, {{what it does not do}}, {{proof available: numbers, customers, demos}}\nREADER and MOMENT: {{who}}, encountering this when {{trigger}}. Their objection: {{the real reason they do not act}}.\nCOMPETITION: {{who else the reader is weighing this against, and the line they use to describe themselves}}\nGOAL: {{one action}}. Measure: {{click, reply, signup}}.\nCHANNEL and FORM: {{subject line under 45 chars | ad, 90 chars | landing hero H1 plus 2 lines | post}}. {{Include or avoid keywords}}.\nVOICE: {{plain, specific, dry, technical}}. Write like a person who knows the subject, not like an advertisement.\nBANNED: unlock, unleash, elevate, seamless, revolutionise, "in today\'s fast-paced world", rhetorical questions as openers, three-adjective stacks, em dashes, fake urgency, any claim I did not give you.\nDELIVER: {{n}} variants that differ in ANGLE not wording - a different angle per variant, and name the angle above each. Below each, one line on why a sceptical reader would still say no.\nLEGAL: {{claims that must be hedged, substantiated or omitted in this market}}.\nRULES: no invented statistics, testimonials or customer names. If a claim needs evidence I did not supply, write {{NEED PROOF}} there instead of writing the claim.',
        rewrite: {
          before: 'write a catchy ad for my project management tool',
          after: 'TRUTH: replaces status meetings with a weekly digest from Jira and Slack. Does not write code, does not integrate with Trello. Proof: 40 teams, median 3 fewer meetings per week.\nREADER and MOMENT: engineering manager, mid-quarter, drowning in status updates. Objection: "another tool to update".\nGOAL: start a trial. Measure: trial signup.\nCHANNEL and FORM: 3 ad variants, 90 characters each, plus a 6 word headline.\nVOICE: plain and specific, written by someone who has run the meetings.\nBANNED: unlock, seamless, elevate, revolutionise, rhetorical openers, em dashes, fake urgency.\nDELIVER: 3 variants differing in angle, not wording - name the angle above each, then one line on why a sceptic still says no.\nRULES: no invented numbers or customers. If evidence is missing, write {{NEED PROOF}}.',
          note: '"Catchy" produces the exact adjective soup every tool in the category already uses. Supplying the objection turns the copy responsive rather than declarative, requiring different angles prevents three rewordings of one idea, and {{NEED PROOF}} stops it inventing a customer count you would have to defend later.'
        },
        failureModes: [
          { name: 'Adjective voice', symptom: 'Seamless, unlocking, elevating - interchangeable with any competitor.', fix: 'Ban the specific cliches by name and require a fact-dense voice.' },
          { name: 'Fabricated proof', symptom: 'Statistics, testimonials and customer logos that do not exist.', fix: 'Supply an approved truth list and require {{NEED PROOF}} for anything else.' },
          { name: 'Three rewordings', symptom: 'Variants that are the same idea with synonyms swapped.', fix: 'Require a named distinct angle per variant.' },
          { name: 'Objection avoidance', symptom: 'Copy answers a need the reader never felt and ignores the one they did.', fix: 'State the objection and require a line on why a sceptic still says no.' }
        ],
        checklist: [
          'Approved fact list supplied',
          'Reader, moment and objection named',
          'One measurable goal action',
          'Channel character limits stated',
          'Cliche ban list by name',
          'Distinct angle per variant'
        ]
      },
      {
        id: 'career',
        name: 'Career documents',
        tagline: 'Evidence in, adjectives out, and match the actual shortlist criteria.',
        when: 'Resumes, CVs, cover letters, LinkedIn profiles, application answers, interview preparation and salary negotiation.',
        shift: 'A recruiter spends seconds and reads for evidence, not qualities. Every claim must be a number, a scope or a named outcome, and the document must visibly answer the specific role rather than describing you generically well.',
        anatomy: [
          { section: 'Source material', purpose: 'Your real history with the numbers attached, because a rewritten document with invented achievements fails at interview.' },
          { section: 'Target and reader', purpose: 'The specific role, company and who reads first, since agency screening and hiring-manager reading differ.' },
          { section: 'Role signals', purpose: 'The requirements from the posting, so the rewrite can mirror language that is actually being screened for.' },
          { section: 'Evidence rules', purpose: 'Forces scope, action and result per line, and forbids unsupported claims.' },
          { section: 'Honesty boundary', purpose: 'Explicitly bars fabrication, which matters more here than anywhere else in this guide.' }
        ],
        template: 'SOURCE (my real history):\n{{roles, dates, what I did, what changed, any number or scope I can defend}}\nTARGET: {{role}} at {{company}}. First reader: {{recruiter screening keywords | hiring manager | panel}}. Length: {{1 page | 2 pages | 250 words}}.\nROLE SIGNALS from the posting: {{top 5 requirements, verbatim}}\nRULES:\n- Every bullet is scope, action, result: how big, what I did, what changed. {{n}} bullets per role maximum.\n- Lead with the verb, no first-person pronouns, no "responsible for", no "dynamic" or "passionate".\n- Quantify where I gave you a number. Where I gave none, write {{ADD NUMBER}} rather than inventing one.\n- Mirror the vocabulary of the role signals where my real experience supports it. Never claim a tool or skill I did not list.\nDELIVER:\n1. A {{3}} line summary positioned for this exact role.\n2. The rewritten experience section.\n3. GAPS: which role signals I have no evidence for, and how to answer if asked.\n4. The three weakest lines in what I gave you and the question that would make them stronger.\nCONSTRAINTS: do not invent employers, dates, titles, tools, certifications or outcomes. Flag anything that would look inflated to an interviewer in the RISK line.',
        rewrite: {
          before: 'improve my resume for a senior data job',
          after: 'SOURCE:\nSupport Analyst, ACME, 2021-2024. Built a ticket triage script in Python. Reduced backlog. On-call rotation for 400 users.\nTARGET: Senior Data Analyst at {{COMPANY}}. First reader: recruiter screening for SQL, dbt, and stakeholder management. One page.\nROLE SIGNALS: "writes production SQL", "builds and maintains dbt models", "presents insights to non-technical stakeholders".\nRULES: scope-action-result per bullet, max 3 bullets for this role, quantify only from numbers I give you, write {{ADD NUMBER}} where I gave none, never claim dbt unless I confirm it.\nDELIVER: 3-line summary; rewritten experience; GAPS listing role signals I lack evidence for and how to answer if asked; the 3 weakest lines and the question that would strengthen each.\nCONSTRAINTS: invent nothing; flag anything that would look inflated to an interviewer.',
          note: 'The generic ask produces a document with "results-driven professional" on it. Requiring scope-action-result per bullet forces the real content out, {{ADD NUMBER}} keeps the gap visible for you to fill rather than letting the model fill it with fiction, and GAPS tells you before the interview where the shortlist criteria will hurt.'
        },
        failureModes: [
          { name: 'Inflated history', symptom: 'Skills and outcomes appear that you cannot defend in a technical interview.', fix: 'State that inventing employers, tools or numbers is forbidden and require {{ADD NUMBER}}.' },
          { name: 'Adjective resume', symptom: 'Results-driven, passionate, dynamic, and not one number.', fix: 'Require scope, action and result in every bullet and ban the specific filler words.' },
          { name: 'Generic against a specific role', symptom: 'A strong document that does not answer what the posting screens for.', fix: 'Paste the top requirements verbatim and require the vocabulary mirrored where true.' },
          { name: 'Length overrun', symptom: 'A two-page CV where the first page carried the case.', fix: 'Set the page or word limit and require the strongest evidence to lead.' }
        ],
        checklist: [
          'Real history supplied with defensible numbers',
          'Target role and first reader named',
          'Top requirements pasted verbatim',
          'Scope-action-result per bullet',
          'Fabrication explicitly forbidden',
          'Evidence gaps listed with a fallback answer'
        ]
      },
      {
        id: 'imagegen',
        name: 'Image-generation prompts',
        tagline: 'Subject, style, light, lens, then what must not appear.',
        when: 'Midjourney, DALL-E, Flux, Stable Diffusion or similar, for concepts, product mockups, editorial illustration or mood boards.',
        shift: 'These models read concrete visual nouns, not intentions. "Professional" has no pixels; "35mm lens, soft north light, 1970s Kodak palette" does. Describe the photograph or the print, not the feeling.',
        anatomy: [
          { section: 'Subject', purpose: 'The literal thing in frame, described with physical specifics, since adjectives do not survive to the render.' },
          { section: 'Medium and style', purpose: 'Photograph, illustration, 35mm film, watercolour, isometric render; the single strongest style lever available.' },
          { section: 'Light and palette', purpose: 'Direction, quality and colour temperature decide the mood far more reliably than mood words.' },
          { section: 'Composition and lens', purpose: 'Framing, lens length, camera angle and aspect ratio control the geometry of the result.' },
          { section: 'Negative and exclusions', purpose: 'The list that removes text artefacts, extra limbs, stock-photo gloss and unwanted palette.' }
        ],
        template: 'SUBJECT: {{the literal subject with physical specifics: age, material, pose, count, clothing, era}}\nACTION or STATE: {{what is happening, one thing}}\nENVIRONMENT: {{place, period, weather, background detail or absence of it}}\nMEDIUM: {{photograph | editorial illustration | watercolour | 3D render | screen print}}. Style references: {{era, film stock, movement, artist-adjacent adjectives - never a living artist name}}\nLIGHT: {{direction, quality, colour temperature}}, {{time of day}}.\nLENS and COMPOSITION: {{focal length}}, {{aperture feel}}, {{camera angle}}, {{subject placement, negative space}}, depth of field {{shallow or deep}}.\nASPECT RATIO: {{1:1 | 3:2 | 16:9 | 9:16 | 4:5}}\nPALETTE: {{3-4 named colours or a film stock}}\nAVOID: {{text, watermarks, extra fingers, stock-photo smile, oversaturation, lens flare, haze, duplicate subjects, cartoon look}}.\nCONSISTENCY (for a series): lock {{subject description}}, {{palette}}, {{light}} and change only {{the one variable}}.\nRULES: prefer concrete nouns over adjectives. One image, one action. Do not describe the emotion; describe what creates it.',
        rewrite: {
          before: 'a professional photo of a friendly team working together',
          after: 'SUBJECT: four engineers in their thirties at one shared table, two women one man one non-binary, plain modern clothes, no logos, one laptop and a paper diagram between them.\nACTION: three looking at the diagram, one mid-sentence, none looking at the camera.\nENVIRONMENT: quiet ground-floor studio, white plaster walls, overcast morning, no city backdrop.\nMEDIUM: documentary photograph, 35mm film grain, natural colour, no retouching gloss.\nLIGHT: soft north window light, slightly cool, no fill flash, no rim light.\nLENS: 35mm, f2.8, waist height, subjects off-centre left with negative space right for text.\nASPECT: 3:2.\nPALETTE: slate, off-white, muted teal, warm skin tones.\nAVOID: text, watermark, stock smiles, direct eye contact, extra fingers, oversaturation, lens flare, duplicated people.\nRULES: one action, no mood adjectives.',
          note: 'The original returns the exact glossy stock image every model produces for "friendly team". Replacing "professional" with a focal length, a light direction and a film stock gives the model something renderable; "none looking at the camera" plus a ban on stock smiles is what actually removes the cliched look, and reserving negative space right makes it usable as a page banner.'
        },
        failureModes: [
          { name: 'Mood-word prompt', symptom: 'Words like professional, stunning or cozy render as generic stock gloss.', fix: 'Replace every mood word with its physical cause: light direction, lens, medium, palette.' },
          { name: 'Text artefacts', symptom: 'Gibberish lettering, watermarks and signs appear in the frame.', fix: 'Put text, logos and watermarks in the AVOID list; add "no legible text" if type is not wanted.' },
          { name: 'Anatomy and count errors', symptom: 'Six fingers, three people when you asked for four, duplicated subjects.', fix: 'State exact counts, and list extra fingers, duplication and distorted hands in AVOID.' },
          { name: 'Style drift across a series', symptom: 'Each image looks made by a different artist.', fix: 'Lock subject, palette, medium and light in the prompt and vary only one variable.' }
        ],
        checklist: [
          'Subject described in physical nouns',
          'Medium and era specified',
          'Light direction and quality stated',
          'Lens, angle and aspect ratio given',
          'AVOID list covers artefacts and anatomy',
          'Series variables locked except one'
        ]
      },
      {
        id: 'agents',
        name: 'Multi-step agent or automation',
        tagline: 'Define the tools, the stopping rule and the blast radius.',
        when: 'Agents that call tools, browse, run commands, file tickets, edit repos, triage inboxes, or do multi-step work with little supervision.',
        shift: 'You are writing an operating procedure for something that can act, not a request. The specification that matters is the boundary: what it may touch, when it must stop, and what it must never do without asking.',
        anatomy: [
          { section: 'Objective and definition of done', purpose: 'A verifiable end state, so the agent can tell when to stop instead of continuing until the budget runs out.' },
          { section: 'Tool contract', purpose: 'Each tool, its arguments, its return shape and its failure modes, so calls are made correctly and errors are recognisable.' },
          { section: 'Allowed actions and blast radius', purpose: 'Separates read-only work from writes, and names what requires a human first.' },
          { section: 'Stopping conditions', purpose: 'Loops, retries and escalation rules, which is where unattended runs go wrong most expensively.' },
          { section: 'Idempotency and audit', purpose: 'Re-running must not double-send or double-write, and the trace must explain what happened.' }
        ],
        template: 'OBJECTIVE: {{end state}} | DONE WHEN: {{verifiable check}} | BUDGET: {{n}} tool calls, {{t}} minutes.\nTOOLS:\n- {{tool_name}}({{args}}) -> {{return shape}}. Fails when {{conditions}}. Retry: {{policy}}.\n- {{tool_name}}({{args}}) -> {{return shape}}\nPROCEDURE:\n1. {{step}} using {{tool}}; if it fails, {{fallback}}.\n2. {{step}} ... Stop and report if {{condition}}.\nPERMISSIONS:\n- READ: always allowed: {{scopes}}.\n- WRITE: allowed without asking: {{narrow list}}.\n- NEVER without asking me first: {{send email, delete, push to main, spend money, change permissions, create external account}}.\nSTOPPING RULES: max {{2}} attempts per tool call, then report and stop. If the same error appears twice, stop. If required input is missing, stop and ask - do not substitute a plausible value. If a step would affect more than {{n}} items, stop and show me the plan first.\nIDEMPOTENCY: before any write, check whether it already happened; key on {{id}} and skip duplicates, because this may be re-run.\nREPORT: at the end list actions taken, tools called with arguments, items skipped and why, and anything left undone. If nothing was safe to do, say so plainly rather than doing something adjacent.',
        rewrite: {
          before: 'build an agent that cleans up our inbox',
          after: 'OBJECTIVE: mark all 2024 newsletters and receipts read and archived, leaving real mail untouched. DONE WHEN: unread count of matching threads is 0. BUDGET: 40 tool calls.\nTOOLS:\n- gmail.search(query) -> array of thread IDs. Fails on rate limit 429. Retry once after 5s.\n- gmail.modify(id, labels, removeLabels) -> ok|error. Fails on revoked auth.\nPROCEDURE:\n1. Search category:promotions and from:receipts, collect thread IDs.\n2. Show me the count and 10 samples, then WAIT.\n3. On my yes, batch modify 25 at a time.\nPERMISSIONS: READ always. WRITE allowed only after my yes, and only markRead plus the Archived label. NEVER delete, never send, never unsubscribe, never touch threads containing "invoice" or "legal".\nSTOPPING RULES: 2 attempts per call; stop on a repeated error; if the search returns over 2000 threads, stop and show me the query first.\nIDEMPOTENCY: skip threads already archived; key on thread ID, since I may run this weekly.\nREPORT: count changed, count skipped with reasons, anything left undone. If nothing matched, say so instead of widening the query.',
          note: 'The casual version risks deletion of real mail and is not safe to run twice. Making it show a count and wait turns an irreversible bulk action into a reviewed one, restricting writes to two specific labels removes the destructive path entirely, and the idempotency rule is what makes a weekly re-run safe rather than a double-archive.'
        },
        failureModes: [
          { name: 'No stopping condition', symptom: 'Retries the same failing call until the token budget or the rate limit ends the run.', fix: 'Cap attempts per call and require a stop on a repeated error.' },
          { name: 'Silent scope expansion', symptom: 'Asked to organise, it deletes. Asked to summarise, it sends.', fix: 'Split READ from WRITE and put destructive actions behind an explicit confirm.' },
          { name: 'Non-idempotent writes', symptom: 'A re-run double-sends the email or duplicates the ticket.', fix: 'Require a pre-write existence check keyed on a stable id.' },
          { name: 'Plausible substitution', symptom: 'A missing argument is filled with a reasonable-looking wrong value.', fix: 'Require it to stop and ask rather than substitute, and to report skipped items.' }
        ],
        checklist: [
          'Definition of done is verifiable',
          'Tool signatures and failure modes stated',
          'Read and write permissions separated',
          'Destructive actions gated on confirmation',
          'Retry and stop limits set',
          'Idempotency and final report required'
        ]
      }
    ]
  };
});
