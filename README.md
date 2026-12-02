# Prompt Forge

Turn rough words into structured prompts that get better answers out of any
model. Runs **fully offline** by default, and can refine the result through an
API (or a local model) when you want a second pass.

Enter a few words or paste a rough prompt, then press **Enhance prompt**. The
local engine creates a structured draft, keeping your original request and its
facts. Edit the result before copying or downloading it. Optional API refinement
can improve the draft, and retains the local draft if the request fails.

For example, enter `Plan a signup flow for a small app` and choose **Both** under
**Visuals and schemas**. The draft includes clearly labeled Mermaid and JSON
templates with placeholders, and asks the receiving assistant for suitable
visuals. Auto uses visual structures for explicit visual requests; None disables
them. Mermaid is editable source, not a rendered diagram. Templates do not
establish real steps, relationships, or data types; replace placeholders with
facts you know. If a choice conflicts with an explicit instruction, resolve the
conflict before using the prompt.

Clarity scores and Prompt QA are heuristics, not guarantees of prompt quality.

---

## Run it

**Option 1 - just open the file.** Double-click `index.html`. Everything works:
local engine, 25 examples, history, JSON export. No install, no network.

**Option 2 - Python server** (needed for the proxy and to avoid `file://` quirks):

```powershell
python server.py                       # then open http://127.0.0.1:8765
```

**Option 3 - Node server** (no dependencies, same behaviour):

```powershell
node server.js
```

### If the page that opens is not this app

`http://127.0.0.1:8765` is only yours if nothing else already claimed it. On
Windows a second server can *successfully* bind a port another program is using
(`SO_REUSEADDR`), and the OS then splits incoming connections between them - so
you can request your page and get someone else's app.

`server.py` probes the port first and moves to a free one, printing the real
address and a `NOTE:` line. **Read the URL the server prints** rather than
assuming 8765. To pin a port yourself:

```powershell
$env:PROMPT_FORGE_PORT = "8899"; python server.py
```

To find whoever is holding a port:

```powershell
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*http.server*' } |
  ForEach-Object { '{0} :: {1}' -f $_.ProcessId, $_.CommandLine }
```

## Using the API

The engine dropdown has three modes:

| Mode | What happens |
|---|---|
| **Local engine (offline)** | The rule engine writes the brief. Nothing leaves the browser. |
| **Local draft → API refine** *(default)* | The rule engine drafts, the model tightens. Cheaper and more reliable than asking a model from scratch, and the local draft is still shown if the API fails. |
| **API only** | The model writes the brief from your raw words plus the detected slots. |

Providers supported (API settings, top right):

- **Local proxy server** - recommended. `POST /api/enhance` on your own machine.
- **OpenAI**, **OpenRouter**, **Anthropic** - direct from the browser.
- **Ollama** - a local model, no key, nothing leaves the machine.
- **Custom** - anything OpenAI-shaped (LM Studio, vLLM, Groq, Together…).

### Evren LLM API

Choose **Evren LLM API** in API settings. The default base URL is
`https://evren-llmapi.ssyz.org.tr/v1`; enter your API key directly in the app.
Enter the model ID supplied by the service or click **Find available models**.
For Evren, run `python server.py` or `node server.js` and open the printed local URL. The local server forwards the key and request to Evren without logging the key; model discovery depends on the service providing a `/models` endpoint. **Test connection** uses the
form as shown without saving it. Save settings when ready, and select an API
engine in the main toolbar. Provider credentials, model IDs, and custom URLs
are kept separately per provider. Browser-stored keys are unencrypted; use the
local proxy with a configured upstream to keep a key out of browser storage.

### "Why can't I type in the API key box?"

Because the provider defaults to **Local proxy server**, which deliberately
keeps the key in the `PROMPT_FORGE_API_KEY` environment variable instead of the
browser. The box is locked, and a note under it says so. Two ways forward:

- Press **"Let me paste a key instead"** in that panel - it switches to OpenAI
  (or Custom, if you were on Ollama) and unlocks the box.
- Or stay on the proxy and set the variable, as below.

Locked: **Local proxy server** (key lives on the server) and **Ollama** (takes no
key). Editable: **OpenAI**, **OpenRouter**, **Anthropic** and **Custom**.
Whatever you type, press **Save settings** or it is not stored.

### Keeping the key out of the browser (recommended)

Set the key in the environment and let the server hold it:

```powershell
$env:PROMPT_FORGE_API_KEY = "sk-..."      # bash: export PROMPT_FORGE_API_KEY=sk-...
$env:PROMPT_FORGE_BASE_URL = "https://api.openai.com/v1"   # optional
$env:PROMPT_FORGE_MODEL   = "gpt-4o-mini"                  # optional
python server.py
```

Then choose **Local proxy server** in API settings. The key never reaches the
page, and the browser-side CORS problem disappears.

Direct-from-browser mode also works; the key is stored in that browser's
`localStorage` on your machine (use **Forget key** to erase it).

## The 25 examples

The library at the bottom of the page holds 25 worked examples across 11
categories. Each card shows the raw request and *why* the rewrite is better, so
the pattern is learnable rather than magical. Load one with one click; filter by
category chip, or search with `Ctrl+K`. `test/enhancer.test.js` asserts all 25
are present, unique, correctly classified, and that the original request is preserved after enhancement.

| # | Category | Example |
| --- | --- | --- |
| 1 | Email | Telling your boss you will be late |
| 2 | Email | Chasing a client who went quiet |
| 3 | Code | A file-renaming script |
| 4 | Code | Chasing a re-render bug |
| 5 | Code | Reviewing a slow query |
| 6 | Writing | Making a message sound professional |
| 7 | Writing | Cutting a paragraph in half |
| 8 | Writing | Grammar cleanup without a rewrite |
| 9 | Learning | Summarising a long report |
| 10 | Learning | Explaining a hard topic |
| 11 | Learning | Translating for a real reader |
| 12 | Decisions | Choosing between two frameworks |
| 13 | Decisions | Deciding on a job offer |
| 14 | Decisions | Is this purchase worth it |
| 15 | Planning | Exam study plan |
| 16 | Planning | Launch roadmap |
| 17 | Planning | A weekend trip itinerary |
| 18 | Marketing | Instagram caption for a bakery |
| 19 | Marketing | Landing page copy |
| 20 | Marketing | A blog post that ranks and reads |
| 21 | Data | Cleaning a messy address list |
| 22 | Data | A retention query |
| 23 | Career | Stronger resume bullets |
| 24 | Productivity | Meeting notes into minutes |
| 25 | Image | An image prompt with direction |

## How the local engine works

`js/enhancer.js` is deterministic and dependency-free - the same input always
produces the same brief, which makes it testable and safe to use offline.

1. **Intent classification** over 19 task templates (email, debug, write code,
   review, rewrite, summarise, translate, explain, compare, decide, brainstorm,
   plan, marketing, data/SQL, career, meetings, research, image prompt, general).
   Multi-word matches weigh more than single words; nothing matching falls back
   to the general template rather than guessing.
2. **Domain detection** (healthcare, legal, finance, education, security,
   ecommerce, HR) adds context and one hard safety guardrail to the brief.
3. **Slot extraction**: audience, tone, output format, quantities and units,
   quoted material, URLs, file names, figures, and vague-word flags.
4. **Gap handling**: essential missing information can be left as a labeled
   placeholder or a focused question; the engine does not invent facts.
5. **Assembly** into up to 14 sections; the detail level (compact / standard /
   detailed / expert) decides how many are emitted.

Four output views: Markdown, Plain text, JSON, and ready-to-send **Chat
messages** (system + user pair as JSON).

## Files

```
index.html              page structure
assets/styles.css       light-first design tokens + dark theme, no framework
js/enhancer.js          local engine: intents, domains, slots, scoring, render
js/promptforge.js       PromptForge 4-section layout + Target_Model/Mode adaptation
js/visuals.js           conservative Mermaid and JSON templates
js/checklist.js         14-criterion rubric that grades any text 0-100
js/guide.js             8 rules + 18 playbooks of prompt-writing instruction
js/examples.js          the 25 worked examples
docs/PROMPTS.md         12 finished prompts, one per category, copy-paste ready
js/api.js               provider layer (proxy / OpenAI / OpenRouter / Anthropic / Ollama / custom)
js/app.js               UI controller
server.py               static server + /api/enhance proxy (stdlib only)
server.js               the same server for Node users
test/enhancer.test.js   71 engine + provider assertions
test/checklist.test.js  24 assertions on the rubric
test/guide.test.js      15 assertions on the guide content
test/dom.test.js        18 assertions on markup/JS/CSS contract + WCAG contrast
test/prompts.test.js    grades every prompt in docs/PROMPTS.md at 90+ on the rubric
test/smoke_server.py    38 HTTP assertions, runs against either server
test/mock_upstream.py   fake OpenAI-shaped endpoint for offline integration testing
```

## The prompt pack

[`docs/PROMPTS.md`](docs/PROMPTS.md) holds twelve finished prompts — debugging,
code review, rewrites, hard emails, 30-day plans, option scoring, teaching,
data analysis, launch copy, CV tailoring, meeting actions and image prompts.
Fill the `{{PLACEHOLDER}}` slots, paste your material after `SOURCE:`, and
nothing else is required.

They are not a claim of quality, they are tested: `test/prompts.test.js` runs
every block through the same 14-criterion rubric the live checklist uses and
fails the build below 90, so the pack cannot quietly rot.

## The craft guide

Scroll past the workbench. It is instruction, not decoration: eight rules that
apply to every prompt, then 18 playbooks for specific jobs.

The rules: trade adjectives for measurements · describe the container before the
content · give the facts that change the answer · one worked example beats a
paragraph of description · name the failure you are afraid of · license the
model to admit a gap · make it check its own work · split the work, keep the
thread.

The playbooks: writing code or a script · debugging broken code · reviewing code
you did not write · email or message drafting · rewriting or polishing text ·
summarising or condensing · research and sourcing · structured extraction ·
making a decision · brainstorming ideas · explaining or teaching · translation
or localisation · data, spreadsheets or SQL · planning or roadmapping ·
marketing or social copy · career documents · image-generation prompts ·
multi-step agent or automation.

Each is a genuinely different set of decisions rather than one template with the
nouns swapped: what to supply, what the output must contain, and what failure
looks like. Every playbook has the same shape - why this case is different, the
anatomy of the prompt in order, a copy-paste template, a before/after with an
explanation of why it works, three or four named failure modes with the symptom
and the fix, and a pre-flight list.

Templates use `{{double braces}}` for facts only you know. Delete lines that do
not apply; a template copied blindly is just a longer vague prompt. Every
playbook has a "load the rough version into the workbench" button so you can
watch the engine rebuild it, and a "Copy template" button on its template.

## Theme

Light is the default - this is a reading and writing surface. The moon/sun
button in the header switches to a dark scheme and remembers the choice. There
is deliberately no `prefers-color-scheme` listener: silently switching a
writing surface out from under you is worse than not anticipating it.

Both themes are driven by one token block in `assets/styles.css` and every
foreground/background pair is checked against its WCAG threshold by
`test/dom.test.js` - body text clears 15:1 in both, muted meta text clears
4.5:1 on every surface including the tinted status chips.

## The checklist

The rubric in `js/checklist.js` grades any prompt on 14 weighted criteria in
four clusters that always sum to 100:

| Cluster | Points | Criteria |
| --- | --- | --- |
| **Objective** | 30 | one clear action (12) · one dominant ask (8) · success is defined (10) |
| **Grounding** | 30 | background supplied (10) · source material present (8) · audience named (5) · gaps handled explicitly (7) |
| **Format** | 24 | output shape pinned (10) · length bounded (6) · voice specified (4) · example provided (4) |
| **Reliability** | 16 | limits and exclusions (6) · self-check requested (6) · work decomposed (4) |

Each criterion returns `pass`, `partial` or `fail` with the evidence that
decided it, why it matters, and a fix wording you can paste. Two penalties
apply on top of the subtotal: vague filler ("make it pop", "just", "stuff") and
dangling references ("make it more professional" - more than what?). The score
is clamped to 0-100, and the weighting is deliberate: a prompt that names the
action and the definition of done is worth more than one that specifies the
font.

It runs in three places: live under the input box as you type, as the
**Checklist** tab that grades the prompt the engine generated, and inside the
enhanced output as an acceptance list. Copy or download from the Checklist tab
to get a plain-text scorecard you can file with the work. Grading is
deterministic - it is a rubric, not a second opinion from a model. Because the
same yardstick grades both your rough input and the finished prompt, the
`10 → 97` delta the workbench shows is measured, not decorative.

One honest limitation: the rubric is intent-blind. An email prompt loses points
for having no source material even when none is needed, so treat cluster
scores as a conversation about what you could add rather than a verdict on
whether the prompt is finished. The engine's own generated prompts deliberately
answer every criterion, which is why they land near 97 rather than 100 - the
residual gap is the penalties and the criteria no generic scaffold can satisfy
for you.

## Tests

```powershell
node test/prompt-quality.test.js
node test/visuals.test.js
node test/api-request.test.js
node test/editor.test.js
node test/objective.test.js
node test/enhancer.test.js            # engine + providers
node test/checklist.test.js           # rubric:             24 assertions
node test/guide.test.js               # guide content:      15 assertions
node test/dom.test.js                 # markup/CSS contract: 18 assertions
python test/smoke_server.py python    # server.py:  29 assertions
python test/smoke_server.py node      # server.js:  29 assertions
```

The engine tests cover intent classification, slot
overrides, section structure, all four output views, determinism,
regex-hostile input, unicode, 92 KB inputs, and the absence of
`undefined`/`NaN` leakage. The provider tests assert which providers may lock
the key box and that a key-requiring provider refuses to send a request without
one. The rubric tests pin the score of a prompt that answers every criterion to
100 exactly, and confirm not-applicable criteria are never docked. The DOM
tests fail the build if `app.js` looks up an id that is not in the markup, if
script order changes, if a raw hex colour appears outside the token blocks, or
if any foreground/background token pair in **either** theme drops below its
WCAG threshold - so a palette tweak that makes muted text unreadable cannot be
merged. The server tests cover content types, path-traversal refusal, and every
`/api/enhance` failure path. The smoke test picks a free port and refuses to
run unless the server answers as `"service": "prompt-forge"`, so another program
on the machine can never produce a false pass.

To exercise the whole API chain without a real key or network:

```powershell
python test/mock_upstream.py 8790
$env:PROMPT_FORGE_BASE_URL = "http://127.0.0.1:8790/v1"
$env:PROMPT_FORGE_API_KEY  = "test-key-123"
python server.py            # open the page, click Enhance
```

## Keyboard and privacy

`Ctrl+Enter` enhance · `Ctrl+K` search examples · `Esc` close settings.

In **Local engine** mode nothing is transmitted anywhere. Recent inputs and options are stored in `localStorage` on this device (last 25 prompts). The API is
only contacted when you select an API mode, and the page never sends your
prompt anywhere else.

## Honest limitations

- The local engine is rule-based. It brings structure, vocabulary and rigour;
  it cannot know your situation, which is exactly why unknowns become
  `{{placeholders}}` instead of confident nonsense.
- Keyword classification can misread a brief that mixes task types ("review and
  summarise the email"). The detected intent is always printed in the diagnosis
  line, so you can see what it assumed; the slot fields override it.
- Scores measure how *specified* a brief is, not whether the task is good.
- Direct browser calls depend on the provider allowing CORS. Anthropic works via
  `anthropic-dangerous-direct-browser-access`; some gateways do not, in which
  case use the local proxy.
- The API refine pass returns prose, so after refining it the JSON / plain-text
  / messages tabs rebuild from the local structure. Press **Re-run** for the
  local draft.

## Few words in, structured prompt out

Type **1-3 words** (a topic / noun phrase, e.g. `pasta recipe`, `tax advice`,
`weekend trip`) with no task verb. The engine recognizes a **minimal seed** and
builds a complete, well-structured prompt **about / around / for** it, instead
of emitting a bare `**Task:** Pasta recipe.`:

- imperative objective: `Produce a complete, well-structured, accurate output about <topic>` + about/around/for coverage;
- honest scaffolding: unknowns become `{{placeholders}}` or stated assumptions, **nothing invented**; verbatim input kept in `# Original request`;
- a bare topic seed is treated as the subject, so it no longer wrongly demands you "paste the actual material";
- domain-calibrated role + one safety guardrail when the topic maps to a known domain (e.g. `tax advice` → finance);
- "if the topic names something to produce (a recipe, plan, draft, code…), produce it; otherwise explain it well".

Not triggered for verb-led asks (`write pasta recipe`), questions, or longer
briefs; user slots still override. (Honest limit: with only a few words the
engine adds *structure*, not *your* specifics — those stay `{{placeholders}}`.)

## PromptForge mode

The **PromptForge** output tab renders your generated prompt in the PromptForge
4-section contract (and `PF.build(raw, opts).promptforge` /
`PF.render(built, 'promptforge')` return the same string):

1. **Diagnostic Breakdown** - 2-3 bullets on what was missing in the original and what was fixed.
2. **Enhanced Prompt** - the complete, copy-paste-ready engineered prompt in a ` ```markdown ` block.
3. **Variables and Placeholders** - every `{{...}}` you must fill, listed.
4. **Quality and Verification** - self-checks plus advisory rubric score.

*(Your original spec was truncated after section 2; sections 3-4 are inferred as
"Variables and Placeholders" / "Quality and Verification". Rename the
`SECTION_TITLES` constants in `js/promptforge.js`.)*

**Target_Model** (`targetModel`, alias `Target_Model`) - `general` · `claude` ·
`gpt` · `gemini` · `reasoning` · `local`. Model-family adaptation:
Claude → XML boundaries (`<context>`, `<instructions>`, `<rules>`,
`<constraints>`, `<output_format>`, `<examples>`); GPT/Gemini → structured
Markdown + explicit formatting contract; reasoning/o-series → strip artificial
"think step by step", keep clear goal + hard constraints + exact output schema;
local/small → ultra-explicit linear + 1-shot skeleton. The same signals are sent
to the API model in `buildEnhanceRequest`.

**Mode** (`mode`, alias `Mode`) - `quick_polish` · `deep_architect` (default) ·
`coding_agentic` · `creative` · `analytical`, mapping to the spec's Quick
Polish / Deep Architect / Coding-Agentic / Creative / Analytical. Deep
Architect adds a self-critique loop; Coding/Agentic adds verification +
no-invented-APIs; Creative adds voice/rhythm + anti-cliché; Analytical separates
evidence from assumption + strict schema.

**Tone_or_Format** (`toneOrFormat`, alias `Tone_or_Format`) - optional
free-text tone/format preference folded into Tone and Output format.

In API modes, `META_MODEL_SYSTEM` and `STRUCTURE_SPEC` (previously exported
unused) are now wired into `buildEnhanceRequest`, and `Target_Model` / `Mode` /
`Tone_or_Format` are passed through. The app-level 4-section view is always
rebuilt from the local engine, so it stays deterministic even when API refine
returns prose.

## Templates and Prompt QA

Choose **Load template** to insert an editable playbook; replace the `{{placeholders}}` with facts you know. The selected template can also guide the local engine with **Prefer selected template**. With no selection, the engine detects intent from the input. Optional slots override detected values and defaults. Loading an example selects its detected template.

**Prompt QA** grades the actual generated Markdown, including API-refined text when available. It lists evidence and fixes for partial or missing criteria. Use **Print / save QA as PDF** and choose your browser's PDF printer to save the scorecard. **Copy as prompt** copies the generated Markdown regardless of the selected output tab; review any remaining placeholders before sending. The rubric is heuristic and its score is not a guarantee of quality.

## Manual quality review

Try the short inputs and longer source material in `test/prompt-quality.test.js`
using the offline engine. Review whether the resulting prompt preserves the facts,
uses only useful constraints, and avoids irrelevant visuals or invented
relationships. Try the visual modes and copy an edited fenced block. When an API
provider is configured, repeat the same cases and compare fidelity and usability;
the network request sends the original request, supplied context, and options to
the selected provider. Automated checks do not prove semantic quality, and model
output may contain errors or assumptions.
