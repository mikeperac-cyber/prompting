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

Section 4 of the page holds 25 worked examples across Email, Code, Writing,
Learning, Decisions, Planning, Marketing, Data, Career, Productivity and Image.
Each card shows the raw request and *why* the rewrite is better, so the pattern
is learnable rather than magical. Load one with one click; filter by category or
search with `Ctrl+K`.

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
assets/styles.css       dark workbench UI, responsive, no framework
js/enhancer.js          local engine: intents, domains, slots, scoring, render
js/examples.js          the 25 worked examples
js/api.js               provider layer (proxy / OpenAI / OpenRouter / Anthropic / Ollama / custom)
js/app.js               UI controller
server.py               static server + /api/enhance proxy (stdlib only)
server.js               the same server for Node users
test/enhancer.test.js   71 engine + provider assertions
test/smoke_server.py    29 HTTP assertions, runs against either server
test/mock_upstream.py   fake OpenAI-shaped endpoint for offline integration testing
```

## Tests

```powershell
node test/enhancer.test.js            # engine + providers: 71 assertions
python test/smoke_server.py python    # server.py:  29 assertions
python test/smoke_server.py node      # server.js:  29 assertions
```

The engine tests cover intent classification, slot overrides, section
structure, all four output views, determinism, regex-hostile input, unicode,
92 KB inputs, and the absence of `undefined`/`NaN` leakage. The provider tests
assert which providers may lock the key box and that a key-requiring provider
refuses to send a request without one. The server tests cover content types,
path-traversal refusal, and every `/api/enhance` failure path. The smoke test
picks a free port and refuses to run unless the server answers as
`"service": "prompt-forge"`, so another program on the machine can never
produce a false pass.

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
