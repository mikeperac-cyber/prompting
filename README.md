# Prompt Forge

Turn rough words into structured prompts that get better answers out of any
model. Runs **fully offline** by default, and can refine the result through an
API (or a local model) when you want a second pass.

Type this:

> email my boss i will be late

Get this (abridged):

```markdown
# Role
You are a communications professional who writes short, warm, unambiguous
messages that get replies.

# Objective
**Task:** email my boss i will be late.
Bar to clear: Draft the message so the recipient understands the situation and
knows exactly what to do next.

# Requirements
1. Provide a subject line plus a body of no more than three short paragraphs.
2. State the ask within the first three sentences; do not bury it.
...

# Constraints
- Length: as long as the answer needs and not one line longer...
- The brief used vague wording (...). Replace each vague term with a specific
  value, or ask for it - never carry vagueness into the answer.

# If something is missing
- If a required input is missing, ask at most three questions, ordered by how
  much each one changes the answer. Then stop and wait.
- Mark anything you had to invent with double braces, for example {{deadline}}...
- Fill these before sending: {{audience}}, {{output format}}, {{tone}}...
```

A clarity score is shown before and after, using the same rubric on both.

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
are present, unique, correctly classified, and that each one scores >= 80 after
enhancement.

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
4. **Gap detection**: whatever is missing becomes a labelled question and a
   `{{placeholder}}` - the engine never invents facts about your situation.
5. **Assembly** into up to 14 sections; the detail level (compact / standard /
   detailed / expert) decides how many are emitted.

Four output views: Markdown, Plain text, JSON, and ready-to-send **Chat
messages** (system + user pair as JSON).

## Files

```
index.html              page structure
assets/styles.css       light-first design tokens + dark theme, no framework
js/enhancer.js          local engine: intents, domains, slots, scoring, render
js/checklist.js         14-criterion rubric that grades any text 0-100
js/guide.js             8 rules + 18 playbooks of prompt-writing instruction
js/examples.js          the 25 worked examples
js/api.js               provider layer (proxy / OpenAI / OpenRouter / Anthropic / Ollama / custom)
js/app.js               UI controller
server.py               static server + /api/enhance proxy (stdlib only)
server.js               the same server for Node users
test/enhancer.test.js   71 engine + provider assertions
test/checklist.test.js  24 assertions on the rubric
test/guide.test.js      15 assertions on the guide content
test/dom.test.js        18 assertions on markup/JS/CSS contract + WCAG contrast
test/smoke_server.py    29 HTTP assertions, runs against either server
test/mock_upstream.py   fake OpenAI-shaped endpoint for offline integration testing
```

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
node test/enhancer.test.js            # engine + providers: 71 assertions
node test/checklist.test.js           # rubric:             24 assertions
node test/guide.test.js               # guide content:      15 assertions
node test/dom.test.js                 # markup/CSS contract: 18 assertions
python test/smoke_server.py python    # server.py:  29 assertions
python test/smoke_server.py node      # server.js:  29 assertions
```

157 assertions total. The engine tests cover intent classification, slot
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

In **Local engine** mode nothing is transmitted anywhere. Input, options and
history stay in `localStorage` on this device (last 25 prompts). The API is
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
