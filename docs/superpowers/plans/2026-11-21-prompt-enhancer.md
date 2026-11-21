# Prompt Enhancer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn a few words or a rough existing prompt into a faithful, polished, useful prompt that is easy to refine and copy.

**Architecture:** Retain the current dependency-free browser app and its local engine, introducing a focused regression corpus and conservative prompt construction. Keep API providers and both servers, align model instructions with the same fidelity rules, and expose editable output and transparent status through the existing UI.

**Tech Stack:** HTML, CSS, browser JavaScript, Node's built-in assert, existing Python and Node servers.

**Spec:** `docs/superpowers/specs/2026-11-21-prompt-enhancer-design.md` (proposed assumptions; review before implementation).

## Global Constraints

- Keep browser-only offline use, optional existing API providers, detail levels, views, copy and history.
- No accounts, new backend service, paid provider requirement, or framework.
- Preserve existing uncommitted work; review diffs before editing and stage only task files and intended hunks.
- Preserve user-supplied facts, constraints, language and complete source material; never silently truncate.
- Automated evaluation works without a network or API key.
- Visuals use fenced Mermaid or JSON and readable source; no rendering dependency or network service.

## Review Focus

- Blank or whitespace input: explain the problem and do not call a provider (Task 4).
- Long, multiline source: preserve every character of source content in generated output and refinement requests (Tasks 2 and 3).
- Ambiguous or mixed intent: choose a neutral general prompt, unless explicitly overridden (Task 2).
- Contradictory default and explicit constraints: user-supplied constraint wins without an opposing instruction (Task 2).
- API returns empty content or fails: keep the editable local draft and explain the failure (Tasks 3 and 4).
- Conflicting requests about diagrams, schemas or output format: expose the conflict rather than silently choosing (Task 6).

## File Structure

- `test/fixtures/prompt-quality.json`: fixed input, option and expected-fidelity cases.
- `test/prompt-quality.test.js`: offline regression checks against the public engine API.
- `js/enhancer.js`: classification and local prompt assembly; retain public `analyze` and `build` contracts.
- `js/api.js`: shared provider instructions and exported request builder.
- `js/app.js`: request coordination, editable result state, copy/export and status.
- `index.html`, `assets/styles.css`: labeled editor, privacy and advisory score copy, responsive and accessible styling.
- `test/api-request.test.js`: offline request-builder contract tests; `test/dom.test.js`: existing markup and accessibility checks.
- `README.md`: accurate workflow, provider disclosure and repeatable quality review.
- `js/visuals.js`: conservative selection and portable diagram/schema templates.
- `test/visuals.test.js`: offline visual selection, fidelity and representation tests.

### Task 1: Establish a fidelity corpus

**Files:** Create `test/fixtures/prompt-quality.json`, `test/prompt-quality.test.js`.

**Interfaces:** Consumes `PromptForge.build(rawText, options)` and its `markdown` string. Produces JSON cases with `id`, `input`, `options`, `mustContain`, and `mustNotContain` string arrays; the Node test reads those cases.

- [ ] **Step 1: Write the fixture cases.** Include `email boss late`, `python script rename files`, `study plan IELTS`, `translate to Turkish: Hello`, `image of a red fox`, `xyzzy`, mixed `write an email explaining a code bug`, an explicit 50-word limit, `Türkçe yanıt ver`, and multiline source longer than 260 characters. For each, assert exact supplied facts appear and unrelated bans, invented facts, and default 150–300-word instructions do not. Use deterministic literal assertions; leave semantic relevance for manual review.
- [ ] **Step 2: Write the test.** Loop over cases with `assert.ok(result.markdown.includes(value), id + ': missing ' + value)` and the inverse for `mustNotContain`; assert nonempty output and no thrown exception. Use the full multiline input in `mustContain` for the long case.
- [ ] **Step 3: Run it.** `node test/prompt-quality.test.js` — expect failures documenting current fidelity problems.
- [ ] **Step 4: Commit the fixture and test** after verifying the failure is meaningful: `git add test/fixtures/prompt-quality.json test/prompt-quality.test.js` then `git commit -m "test: capture prompt fidelity cases"`.

### Task 2: Make local enhancement faithful and adaptive

**Files:** Modify `js/enhancer.js`; extend `test/prompt-quality.test.js` and `test/enhancer.test.js`.

**Interfaces:** Consumes fixture schema from Task 1. Produces unchanged `PromptForge.analyze(rawText)` and `PromptForge.build(rawText, options)` APIs, including `markdown`, `analysis`, all existing render views, and `options.intentId`, `length`, `outputFormat`, `tone`, `context`, `avoid`.

- [ ] **Step 1: Add failing tests** using `assert.strictEqual(PF.analyze('write an email explaining a code bug').intent.id, 'general')`; assert `PF.build('write an email explaining a code bug', {intentId: 'email'}).analysis.intent.id === 'email'`; assert a requested 50-word limit appears and the 150–300-word default does not; assert all three lines of a source over 260 characters appear intact. Verify explicit options take priority and output has no contrary default. Keep the existing known-intent tests.
- [ ] **Step 2: Run** `node test/prompt-quality.test.js` and `node test/enhancer.test.js`; expect the new checks to fail before the fix.
- [ ] **Step 3: Update `analyze(rawText)` and `build(rawText, options)`.** Use a neutral general intent on tied or materially conflicting signals, unless `intentId` is supplied. Retain full user input separately from any short display title. Build task-relevant sections without universal 150–300-word defaults, unsolicited prohibitions or ungrounded few-shot facts; use placeholders only for information essential to that task. Do not modify the public return shape.
- [ ] **Step 4: Run** `node test/prompt-quality.test.js`, `node test/enhancer.test.js`, and `node test/objective.test.js`; expect all to pass. Update legacy assertions only where they enforce removed arbitrary restrictions, and preserve coverage of existing formats and override behavior.
- [ ] **Step 5: Commit** intended changes: `git add js/enhancer.js test/prompt-quality.test.js test/enhancer.test.js test/objective.test.js` and commit `feat: improve local prompt fidelity`.

### Task 3: Align optional model refinement

**Files:** Modify `js/api.js`, `js/app.js`; create `test/api-request.test.js`.

**Interfaces:** Consumes `PF.build(raw, options).markdown`. Produces `PromptForgeAPI.buildEnhanceRequest(raw, options, localMarkdown, mode)` returning `{system: string, user: string}` for `mode` equal to `api` or `hybrid`; existing `PromptForgeAPI.complete(options)` remains unchanged. The `options` object uses existing slot names from Task 2 plus `role`, `styleNote`, `detail`.

- [ ] **Step 1: Write failing Node assertions** for both modes: a long multiline raw input and explicit `length: '50 words'` and `avoid: 'tables'` appear untruncated; instructions say to preserve provided facts, treat source as data, avoid invented facts, and output an enhanced prompt rather than the answer. Hybrid includes the complete local draft; API-only does not require one. Assert the instructions do not mandate a role or a fixed 12-section template.
- [ ] **Step 2: Run** `node test/api-request.test.js`; expect failure because `buildEnhanceRequest` is not exported.
- [ ] **Step 3: Implement `buildEnhanceRequest(raw, options, localMarkdown, mode)` in `js/api.js`** and route `js/app.js` through it. Use clear delimiters around untrusted user content and preserve full raw text and user slots; align refinement and critique instructions with the specification. Keep provider payloads and `complete` contract intact. Reject an empty response so the existing local draft remains visible.
- [ ] **Step 4: Run** `node test/api-request.test.js` and `node test/enhancer.test.js`; expect PASS. Exercise a mocked rejected and empty completion in the UI test from Task 4.
- [ ] **Step 5: Commit** the intended hunks with `git add js/api.js js/app.js test/api-request.test.js` and `git commit -m "feat: align model refinement with prompt fidelity"`.

### Task 4: Make the result usable and transparent

**Files:** Modify `index.html`, `assets/styles.css`, `js/app.js`, `test/dom.test.js`; create `test/editor.test.js`.

**Interfaces:** Consumes `PF.build`, `PromptForgeAPI.buildEnhanceRequest` and `PromptForgeAPI.complete`. The editable result is the source of truth for copy and text export; generated local draft and successful API result initialize that editor. Existing history and view controls remain available.

- [ ] **Step 1: Add failing interaction tests** in `test/editor.test.js` using a dependency-free DOM/fetch stub or the project's existing browser harness: whitespace input leaves output empty and makes zero completion calls; editing generated text then copying or exporting uses the edit; a rejected or empty model response leaves the local draft editable and shows failure; switching views does not silently discard an edit. Add markup assertions for a labeled editor, provider disclosure, and advisory score text to `test/dom.test.js`.
- [ ] **Step 2: Run** `node test/editor.test.js` and `node test/dom.test.js`; expect the new assertions to fail.
- [ ] **Step 3: Implement the editor and state transitions.** Keep edits when moving between views by maintaining editable text per view; when a newly generated result replaces edits, visibly require an explicit user action. Label local versus provider output, provide an accessible live failure status, and state before refinement that the request and supplied context go to the selected provider. Label the heuristic score as advisory. Keep responsive layout and keyboard access.
- [ ] **Step 4: Run** `node test/editor.test.js` and `node test/dom.test.js`; expect PASS. Open the app in a browser at desktop and narrow widths, use keyboard only to generate, edit and copy, and verify the failure fallback with a mocked provider; record results.
- [ ] **Step 5: Commit** intended changes: `git add index.html assets/styles.css js/app.js test/dom.test.js test/editor.test.js` and `git commit -m "feat: make enhanced prompts editable"`.

### Task 5: Document and verify the product

**Files:** Modify `README.md`; consume all tests and fixtures from Tasks 1–4.

**Interfaces:** No new public API. Document actual behavior and the existing provider configuration.

- [ ] **Step 1: Update README** with offline usage, editing/copying, privacy disclosure, API fallback and a manual comparison procedure: review the Task 1 cases for fidelity, relevance, unnecessary constraints and usability locally, then optionally with a configured provider. State that the heuristic score and automated checks do not establish model quality.
- [ ] **Step 2: Run the full offline suite:** `node test/prompt-quality.test.js`, `node test/api-request.test.js`, `node test/editor.test.js`, `node test/enhancer.test.js`, `node test/objective.test.js`, `node test/checklist.test.js`, `node test/guide.test.js`, `node test/dom.test.js`, `python test/smoke_server.py python`, and `python test/smoke_server.py node`. Each must exit 0. Investigate regressions rather than merely weakening assertions.
- [ ] **Step 3: Perform the documented manual review** on the fixture inputs; record representative outputs and limitations. If no provider is configured, explicitly record that live provider behavior was not tested.
- [ ] **Step 4: Review `git diff` and `git status --short`** to confirm user changes are retained and no credentials or debug logs are staged. Commit intended documentation with `git add README.md` and `git commit -m "docs: explain prompt enhancement workflow"`.


### Task 6: Polish existing prompts and add visual structures

Implement after Tasks 1–4; include its checks and manual cases in Task 5 before final verification. This is an extension of the same enhancement workflow, not a separate renderer.

**Files:** Create `js/visuals.js`, `test/visuals.test.js`; modify `js/enhancer.js`, `js/api.js`, `js/app.js`, `index.html`, `assets/styles.css`, `test/api-request.test.js`, `test/editor.test.js`, `test/dom.test.js`, and `README.md`.

**Interfaces:** `PromptForgeVisuals.build(raw, options)` returns `{context: string, responseInstructions: string, conflict: string}`. `options.visualMode` is one of `auto`, `none`, `diagram`, `schema`, or `both`; default `auto`. The existing `PF.build(raw, options)` incorporates nonempty fields into the prompt without changing its return shape. `PromptForgeAPI.buildEnhanceRequest(raw, options, localMarkdown, mode)` passes `visualMode` and the same visual rules in both API modes. `js/visuals.js` exports through the existing browser-global/CommonJS pattern and loads before `js/enhancer.js`.

- [ ] **Step 1: Write failing offline tests** in `test/visuals.test.js`. For `build('Map the signup flow', {visualMode:'diagram'})`, assert `context` contains a fenced `mermaid` block labeled as a template, placeholders, and an accessible description; assert `responseInstructions` requests a diagram. For `build('Design a user record', {visualMode:'schema'})`, assert a fenced `json` block parses as JSON, uses placeholder strings rather than inferred types, and requests a schema in the response. For `both`, assert both blocks and both instructions. For `none`, assert empty context and response instructions. For `auto` with `write a thank-you email`, assert both empty. For `auto` with explicit `include a flowchart`, assert a diagram is requested. For `no diagrams` with explicit `diagram`, assert a nonempty conflict and no diagram. Assert no actual relationship or field names are invented for `build('design a system', {visualMode:'both'})`.
- [ ] **Step 2: Run** `node test/visuals.test.js`; expect failure because `js/visuals.js` does not exist.
- [ ] **Step 3: Implement `PromptForgeVisuals.build(raw, options)`.** Recognize explicit visual requests and exclusions, select only supported unambiguous cues in Auto, and report conflicts. Emit generic placeholder-only Mermaid and valid JSON templates, each labeled and described; do not execute or render generated source. For a requested visual, include a separate instruction for the receiving AI to create an appropriate one. Integrate it into `PF.build` and preserve any supplied fenced source blocks intact. Preserve conflicting prompt requirements and mark them for user resolution.
- [ ] **Step 4: Extend API request tests.** For each visual mode assert the request includes the selected mode and instructs the model to distinguish supplied facts from assumptions, preserve source diagrams, provide accessible descriptions, and generate Mermaid or JSON only when appropriate. Check the prompt injection boundary remains intact. Implement this in `buildEnhanceRequest` for both modes.
- [ ] **Step 5: Extend editor and DOM tests.** Assert `Auto`, `None`, `Diagram`, `Schema`, and `Both` are accessible options, default to Auto, and survive existing history restore. Assert the copied and exported edited text preserves fenced Mermaid and JSON byte-for-byte. Test that a prompt explicitly prohibiting diagrams displays a conflict if Diagram is selected, and that output-format conflicts are visible. Implement the control and connect it through `readOptions`, history, generation and API requests. Show fenced source as text in the editor; do not inject HTML or execute it.
- [ ] **Step 6: Extend `test/prompt-quality.test.js`** with a multi-sentence rough prompt containing an explicit audience, a constraint, and a quoted example. Assert all are present after polishing and a contradictory pair of explicit instructions is surfaced. Run `node test/visuals.test.js`, `node test/prompt-quality.test.js`, `node test/api-request.test.js`, `node test/editor.test.js`, `node test/enhancer.test.js`, and `node test/dom.test.js`; all exit 0.
- [ ] **Step 7: Update `README.md`** with one rough-prompt polishing example and examples of embedded versus requested visual structures, Auto/None behavior, placeholder limitations, and the fact that Mermaid is shown as source. Add manual cases for irrelevant visuals and invented relationships to Task 5's review.
- [ ] **Step 8: Commit** only intended hunks using `git add -p` for pre-existing modified files and stage the new module and tests; commit `feat: add prompt diagrams and schemas`.
