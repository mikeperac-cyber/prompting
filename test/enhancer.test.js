/* ==========================================================================
   Prompt Forge - test suite.  Run with:  node test/enhancer.test.js
   Zero dependencies: plain assert + a tiny runner.
   ========================================================================== */
'use strict';

const assert = require('assert');
const path = require('path');

const PF = require(path.join(__dirname, '..', 'js', 'enhancer.js'));
const EXAMPLES = require(path.join(__dirname, '..', 'js', 'examples.js'));

let passed = 0;
let failed = 0;
const failures = [];

/* Tests run one at a time on a promise chain so async assertions are awaited
   and output stays in declaration order. */
let queue = Promise.resolve();

function group(title) {
  queue = queue.then(function () { console.log('\n' + title); });
}

function test(name, fn) {
  queue = queue.then(function () {
    return Promise.resolve()
      .then(function () { return fn(); })
      .then(function () {
        passed++;
        console.log('  ok   ' + name);
      })
      .catch(function (error) {
        failed++;
        failures.push({ name: name, message: error && error.message ? error.message : String(error) });
        console.log('  FAIL ' + name + '\n         ' + (error && error.message ? error.message : error));
      });
  });
}

/* ------------------------------------------------------------------ basics */
group('engine contract');

test('engine exposes the documented API', function () {
  ['analyze', 'score', 'build', 'render', 'toJsonObject', 'toMessages'].forEach(function (key) {
    assert.strictEqual(typeof PF[key], 'function', key + ' must be a function');
  });
  assert.ok(Array.isArray(PF.INTENTS) && PF.INTENTS.length >= 15, 'expected at least 15 intents');
});

test('every intent is complete', function () {
  PF.INTENTS.forEach(function (intent) {
    ['id', 'label', 'role', 'objective', 'tone'].forEach(function (key) {
      assert.ok(typeof intent[key] === 'string' && intent[key].length > 0, intent.id + ' missing ' + key);
    });
    ['requirements', 'method', 'format', 'guardrails', 'checklist'].forEach(function (key) {
      assert.ok(Array.isArray(intent[key]) && intent[key].length > 0, intent.id + ' missing ' + key);
    });
    assert.ok(Array.isArray(intent.keywords), intent.id + ' keywords must be an array');
    if (intent.id !== 'general') {
      assert.ok(intent.keywords.length > 0, intent.id + ' needs keywords to be reachable');
    }
    assert.ok(intent.fewShot && intent.fewShot.input && intent.fewShot.output, intent.id + ' needs a few-shot sample');
  });
});

test('intent ids are unique', function () {
  const ids = PF.INTENTS.map(function (i) { return i.id; });
  assert.strictEqual(new Set(ids).size, ids.length, 'duplicate intent id found');
});

/* -------------------------------------------------------------- analysis */
group('analysis');

const INTENT_PROBES = [
  ['email my boss i will be late', 'email'],
  ['python script to rename all files in a folder', 'code-write'],
  ['my react app keeps throwing a traceback and crashes', 'code-debug'],
  ['review my code and refactor it for performance', 'code-review'],
  ['summarize this report into key points', 'summarize'],
  ['translate this into spanish', 'translate'],
  ['explain how dns works for a beginner', 'explain'],
  ['compare react and vue, pros and cons', 'analyze'],
  ['should i take the new job offer', 'decision'],
  ['brainstorm name ideas for a coffee brand', 'brainstorm'],
  ['study plan and roadmap for the ielts exam', 'plan'],
  ['write an instagram caption and ad copy for my bakery', 'marketing'],
  ['sql query to join these tables into one csv', 'data'],
  ['improve my resume bullet points for this job application', 'career'],
  ['turn these meeting notes into minutes with action items', 'meeting'],
  ['research the evidence and cite sources and studies', 'research'],
  ['make an image of a cyberpunk city, illustration', 'image'],
  ['fix the grammar and rewrite this paragraph to sound more professional', 'writing-edit']
];

INTENT_PROBES.forEach(function (probe) {
  test('classifies "' + probe[0].slice(0, 42) + '..." as ' + probe[1], function () {
    const analysis = PF.analyze(probe[0]);
    assert.strictEqual(analysis.intent.id, probe[1],
      'got ' + analysis.intent.id + ' (scores: ' + JSON.stringify(analysis.intentScores.slice(0, 3)) + ')');
  });
});

test('falls back to the general template for an unclassifiable brief', function () {
  const analysis = PF.analyze('zzz qqq wwww');
  assert.strictEqual(analysis.intent.id, 'general');
  assert.ok(analysis.missing.length > 0, 'a vague brief must report missing slots');
});

test('detects quantities and turns them into constraints', function () {
  const result = PF.build('summarize this report in under 120 words');
  const constraints = result.object.constraints.join(' ');
  assert.ok(/no more than 120 words/i.test(constraints), 'expected a word budget, got: ' + constraints);
});

test('detects audience, tone and format words', function () {
  const analysis = PF.analyze('write a table for beginners with a friendly tone');
  assert.ok(/beginner/.test(analysis.audience), 'audience: ' + analysis.audience);
  assert.ok(/friendly/.test(analysis.tone), 'tone: ' + analysis.tone);
  assert.ok(/table/.test(analysis.outputFormat), 'format: ' + analysis.outputFormat);
});

test('detects quoted material, urls, files and numbers', function () {
  const analysis = PF.analyze('clean this: "Acme Corp 2024 revenue up 12%" from https://example.com/a.csv, see report.py');
  assert.ok(analysis.quotes.length >= 1, 'quote not captured');
  assert.ok(analysis.urls.length >= 1, 'url not captured');
  assert.ok(analysis.files.length >= 1, 'file not captured');
  assert.ok(analysis.numbers.length >= 1, 'number not captured');
});

test('flags a healthcare brief with the safety guardrail', function () {
  const result = PF.build('explain this medical symptom to my patient');
  assert.ok(result.analysis.domain, 'domain should be detected');
  assert.ok(/not medical advice/i.test(result.markdown), 'expected the medical disclaimer in the brief');
});

/* ------------------------------------------------------------- structures */
group('built prompt structure');

function sectionsOf(result) {
  return Object.keys(result.built.sections);
}

test('markdown output starts with the Role section', function () {
  const result = PF.build('write a launch email');
  assert.ok(result.markdown.startsWith('# Role'), 'first line: ' + result.markdown.split('\n')[0]);
});

test('all four views are produced and the machine views parse', function () {
  const result = PF.build('compare two crisps brands for a school canteen');
  assert.ok(result.markdown.length > 400, 'markdown suspiciously short');
  assert.ok(result.plaintext.indexOf('ROLE') !== -1, 'plaintext should carry uppercase banners');
  const asJson = JSON.parse(result.json);
  assert.ok(asJson.role.length > 0, 'json.role empty');
  assert.ok(asJson.requirements.length > 0, 'json.requirements empty');
  assert.ok(Array.isArray(asJson.quality_bar) && asJson.quality_bar.length > 0, 'json.quality_bar empty');
  const messages = JSON.parse(result.messages);
  assert.strictEqual(messages.messages.length, 2, 'expected a system + user pair');
  assert.strictEqual(messages.messages[0].role, 'system');
  assert.strictEqual(messages.messages[1].role, 'user');
  assert.ok(messages.messages[1].content.indexOf('# Role') === 0, 'user message should be the brief');
});

test('detail levels add sections monotonically', function () {
  const compact = sectionsOf(PF.build('summarize this article', { detail: 'compact' }));
  const standard = sectionsOf(PF.build('summarize this article', { detail: 'standard' }));
  const detailed = sectionsOf(PF.build('summarize this article', { detail: 'detailed' }));
  const expert = sectionsOf(PF.build('summarize this article', { detail: 'expert' }));
  assert.ok(compact.length < standard.length, 'compact should be smaller than standard');
  assert.ok(standard.length < detailed.length, 'standard should be smaller than detailed');
  assert.ok(detailed.length < expert.length, 'detailed should be smaller than expert');
  assert.ok(expert.indexOf('failure_modes') !== -1, 'expert must include failure modes');
});

test('toggles remove the matching sections at the detail level where they exist', function () {
  /* examples and edge_cases only appear at 'detailed'; quality_bar at 'standard'.
     Testing them at a level where they are absent anyway would pass vacuously. */
  const noExamples = PF.build('name ideas for a board game', { includeExamples: false, detail: 'detailed' });
  assert.strictEqual(sectionsOf(noExamples).indexOf('examples'), -1, 'examples section should be gone');
  const withExamples = PF.build('name ideas for a board game', { includeExamples: true, detail: 'detailed' });
  assert.ok(sectionsOf(withExamples).indexOf('examples') !== -1, 'examples section should be present when enabled');

  const noEdge = PF.build('name ideas for a board game', { includeEdgeCases: false, detail: 'detailed' });
  assert.strictEqual(sectionsOf(noEdge).indexOf('edge_cases'), -1, 'edge_cases section should be gone');
  const withEdge = PF.build('name ideas for a board game', { includeEdgeCases: true, detail: 'detailed' });
  assert.ok(sectionsOf(withEdge).indexOf('edge_cases') !== -1, 'edge_cases should be present when enabled');

  const noChecklist = PF.build('name ideas for a board game', { includeChecklist: false, detail: 'standard' });
  assert.strictEqual(sectionsOf(noChecklist).indexOf('quality_bar'), -1, 'quality_bar section should be gone');
  const withChecklist = PF.build('name ideas for a board game', { includeChecklist: true, detail: 'standard' });
  assert.ok(sectionsOf(withChecklist).indexOf('quality_bar') !== -1, 'quality_bar should be present when enabled');

  const noMethod = PF.build('name ideas for a board game', { includeMethod: false, detail: 'standard' });
  assert.strictEqual(sectionsOf(noMethod).indexOf('method'), -1, 'method section should be gone');

  const noOriginal = PF.build('name ideas for a board game', { includeOriginal: false });
  assert.strictEqual(sectionsOf(noOriginal).indexOf('original'), -1, 'original section should be gone');
  const withOriginal = PF.build('name ideas for a board game', { includeOriginal: true });
  assert.ok(withOriginal.markdown.indexOf('name ideas for a board game') !== -1, 'original text should be quoted back');
});

test('user slot overrides win over auto-detection', function () {
  const result = PF.build('summarize this for beginners', {
    audience: 'a hospital ethics board',
    tone: 'formal and cautious',
    length: '180 words',
    avoid: 'abbreviations',
    outputFormat: 'a single memo'
  });
  const text = result.markdown;
  assert.ok(text.indexOf('hospital ethics board') !== -1, 'audience override missing');
  assert.ok(text.indexOf('formal and cautious') !== -1, 'tone override missing');
  assert.ok(/180 words/.test(text), 'length override missing');
  assert.ok(text.indexOf('abbreviations') !== -1, 'avoid override missing');
  assert.ok(text.indexOf('a single memo') !== -1, 'format override missing');
});

test('unknowns become {{placeholders}} rather than invented facts', function () {
  const result = PF.build('write an email');
  assert.ok(/\{\{[a-z ]+\}\}/.test(result.markdown), 'expected at least one placeholder');
  assert.ok(/Fill these before sending/.test(result.markdown), 'expected a fill-in instruction');
});

/* --------------------------------------------------------------- robustness */
group('robustness');

test('empty and whitespace input still produce a usable brief', function () {
  ['', '   ', '\n\n'].forEach(function (input) {
    const result = PF.build(input);
    assert.ok(result.markdown.indexOf('# Role') === 0, 'empty input must still yield a brief');
  });
});

test('regex metacharacters and quotes in the input do not break the engine', function () {
  const nasty = 'fix .*$+^{}()|[]\\ this "quoted, with , specials" and a?(b|c)* [test] (again)';
  const result = PF.build(nasty);
  assert.ok(result.markdown.length > 200, 'brief should still build');
  JSON.parse(result.json);
  JSON.parse(result.messages);
});

test('unicode and emoji survive the round trip', function () {
  const result = PF.build('traduce esto al espa\u00f1ol y traduci\u00f3n de caf\u00e9 \u2014 na\u00efve caf\u00e9 \u{1F600}');
  assert.ok(result.markdown.length > 200);
  JSON.parse(result.json);
});

test('a very long input is handled without runaway growth', function () {
  const long = 'summarize this report. '.repeat(4000);
  const started = Date.now();
  const result = PF.build(long);
  assert.ok(Date.now() - started < 4000, 'build took too long on a long input');
  assert.ok(result.markdown.length < 9000,
    'a pasted wall of text must be excerpted, not duplicated: got ' + result.markdown.length + ' chars');
  assert.ok(/\[...excerpt/.test(result.markdown), 'the truncated original must be labelled as an excerpt');
});

test('output never contains undefined, NaN or [object', function () {
  const inputs = ['plan a trip', 'fix bug', '', '\u0e22\u0e31\u0e19\u0e2d\u0e30\u0e44\u0e23', '{"json": true}', 'a'.repeat(500)];
  inputs.forEach(function (input) {
    const result = PF.build(input, { detail: 'expert' });
    [result.markdown, result.plaintext, result.json, result.messages].forEach(function (view) {
      assert.ok(view.indexOf('undefined') === -1, 'found "undefined" for input: ' + input.slice(0, 24));
      assert.ok(view.indexOf('[object') === -1, 'found "[object" for input: ' + input.slice(0, 24));
      assert.ok(!/NaN/.test(view), 'found "NaN" for input: ' + input.slice(0, 24));
    });
  });
});

test('the engine is deterministic', function () {
  const options = { detail: 'detailed', audience: 'a teenager' };
  const a = PF.build('explain how vaccines work', options).markdown;
  const b = PF.build('explain how vaccines work', options).markdown;
  assert.strictEqual(a, b, 'identical input must yield identical output');
});

test('scoring rises from a vague brief to a structured one', function () {
  const vague = PF.score('help with stuff');
  const decent = PF.score('Draft a 120 word professional email to my manager about a deadline slip. Output plain text, no markdown. Verify the date before sending.');
  assert.ok(vague.value < 40, 'vague brief should score low, got ' + vague.value);
  assert.ok(decent.value > 60, 'specific brief should score high, got ' + decent.value);
  assert.ok(decent.value <= 100 && vague.value >= 0, 'scores must stay in range');
});

/* ---------------------------------------------------------------- examples */
group('the 25 examples');

test('the library holds exactly 25 examples with unique ids', function () {
  assert.strictEqual(EXAMPLES.length, 25, 'expected 25 examples, found ' + EXAMPLES.length);
  const ids = EXAMPLES.map(function (ex) { return ex.id; });
  assert.strictEqual(new Set(ids).size, 25, 'duplicate example id');
  assert.strictEqual(new Set(ids).size, ids.length);
  for (let i = 1; i <= 25; i++) assert.ok(ids.indexOf(i) !== -1, 'missing id ' + i);
});

test('every example has the fields the UI reads', function () {
  EXAMPLES.forEach(function (ex) {
    assert.ok(typeof ex.raw === 'string' && ex.raw.trim().length > 3, 'example ' + ex.id + ' needs raw text');
    assert.ok(typeof ex.title === 'string' && ex.title.length > 3, 'example ' + ex.id + ' needs a title');
    assert.ok(typeof ex.category === 'string' && ex.category.length > 2, 'example ' + ex.id + ' needs a category');
    assert.ok(typeof ex.why === 'string' && ex.why.length > 40, 'example ' + ex.id + ' needs a real explanation');
    if (ex.preset) {
      assert.strictEqual(typeof ex.preset, 'object', 'example ' + ex.id + ' preset must be an object');
      Object.keys(ex.preset).forEach(function (key) {
        assert.ok(typeof ex.preset[key] === 'string', 'example ' + ex.id + ' preset ' + key + ' must be a string');
      });
    }
  });
});

EXAMPLES.forEach(function (ex) {
  test('example ' + String(ex.id).padStart(2, '0') + ' builds and improves: ' + ex.title, function () {
    const options = Object.assign({ detail: 'standard' }, ex.preset || {});
    const result = PF.build(ex.raw, options);
    const sections = sectionsOf(result);

    assert.ok(result.markdown.startsWith('# Role'), 'must start with the Role section');
    assert.ok(sections.indexOf('objective') !== -1, 'objective section missing');
    assert.ok(sections.indexOf('quality_bar') !== -1, 'quality bar missing');
    assert.ok(result.analysis.intent.id !== 'general' || ex.category === 'Image', 'example ' + ex.id + ' should classify into a specific intent');
    assert.ok(result.scoreAfter.value > result.scoreBefore.value,
      'clarity must improve: ' + result.scoreBefore.value + ' -> ' + result.scoreAfter.value);
    assert.ok(result.scoreAfter.value >= 80, 'built brief should score at least 80, got ' + result.scoreAfter.value);
    assert.ok(result.markdown.length > result.analysis.raw.length + 200, 'output must be substantially richer than the input');

    const asJson = JSON.parse(result.json);
    assert.ok(asJson.original_request.toLowerCase().indexOf(ex.raw.toLowerCase().slice(0, 18)) !== -1,
      'original request must be preserved verbatim');
    assert.ok(asJson.constraints.length >= 1 && asJson.open_questions.length >= 1, 'constraints and open questions required');
    JSON.parse(result.messages);
  });
});

/* ------------------------------------------------- objective variants */
group('objective variants (broader + targeted)');

test('every build produces four objective variants', function () {
  const result = PF.build('polish the UI for a better taste.');
  assert.ok(Array.isArray(result.built.objectiveVariants), 'objectiveVariants must be an array');
  assert.strictEqual(result.built.objectiveVariants.length, 4, 'expected four variants, got ' + result.built.objectiveVariants.length);
});

test('each variant has all required fields', function () {
  const result = PF.build('write a python script to rename files.');
  const required = ['id', 'label', 'sub', 'task', 'barToClear', 'rationale', 'changes'];
  result.built.objectiveVariants.forEach(function (v) {
    required.forEach(function (key) {
      assert.ok(v[key] !== undefined && v[key] !== '', 'variant ' + v.id + ' missing ' + key);
    });
    assert.ok(Array.isArray(v.changes) && v.changes.length > 0, 'variant ' + v.id + ' changes must be non-empty');
  });
});

test('variant ids are broad, targeted, action, audience', function () {
  const result = PF.build('summarise this report.');
  const ids = result.built.objectiveVariants.map(function (v) { return v.id; });
  assert.deepStrictEqual(ids.sort(), ['action', 'audience', 'broad', 'targeted']);
});

test('variants are grammatically correct (capital start, period end)', function () {
  const result = PF.build('email my boss i will be late.');
  result.built.objectiveVariants.forEach(function (v) {
    assert.ok(/^[A-Z]/.test(v.task), 'variant ' + v.id + ' task must start with a capital: ' + v.task);
    assert.ok(/[.?!]$/.test(v.task), 'variant ' + v.id + ' task must end with sentence punctuation: ' + v.task);
    /* allow a closing quote after the final period ("Sure, here you go.") */
    assert.ok(/[.?!]["\u201d]?$/.test(v.barToClear), 'variant ' + v.id + ' bar must end with sentence punctuation: ' + v.barToClear);
  });
});

test('audience detection does not match adjectives ("a better taste")', function () {
  const analysis = PF.analyze('polish the UI for a better taste.');
  assert.ok(!analysis.audience || analysis.audience === '', 'audience should be empty for "a better taste", got: ' + analysis.audience);
});

test('quantities do not match deadlines ("15 days- add this rule")', function () {
  const analysis = PF.analyze('deleted on 15 days- add this rule');
  assert.ok(!analysis.quantities || analysis.quantities.length === 0, 'quantities should be empty for deadline input, got: ' + JSON.stringify(analysis.quantities));
});

test('broad variant includes audience and quality bar', function () {
  const result = PF.build('write an email.');
  const broad = result.built.objectiveVariants.find(function (v) { return v.id === 'broad'; });
  assert.ok(broad.task.toLowerCase().includes('write for'), 'broad variant should mention audience: ' + broad.task);
  assert.ok(broad.task.toLowerCase().includes('specific enough'), 'broad variant should mention quality bar: ' + broad.task);
});

test('targeted variant names the deliverable format', function () {
  const result = PF.build('write a table for beginners.');
  const targeted = result.built.objectiveVariants.find(function (v) { return v.id === 'targeted'; });
  assert.ok(targeted.task.toLowerCase().includes('deliver'), 'targeted variant should start with Deliver: ' + targeted.task);
});

test('action-oriented variant starts with a verb', function () {
  const result = PF.build('debug this crash.');
  const action = result.built.objectiveVariants.find(function (v) { return v.id === 'action'; });
  assert.ok(/^(build|create|write|make|polish|fix|debug|review|summarise|summarize|translate|explain|decide|plan|deliver|draft|audit|check|evaluate|assess|extract|compare|analyse|analyze|refactor|improve|convert|outline|prepare|produce|generate|brainstorm|condense|localise|localize)\b/i.test(action.task), 'action variant should start with a verb: ' + action.task);
});

test('audience-first variant starts with "For"', function () {
  const result = PF.build('write a table for beginners.');
  const audience = result.built.objectiveVariants.find(function (v) { return v.id === 'audience'; });
  assert.ok(audience.task.startsWith('For '), 'audience variant should start with "For": ' + audience.task);
});

/* ---------------------------------------------------------------- api layer */
group('provider key entry (regression: the key box must not be silently locked)');

const PFAPI = require(path.join(__dirname, '..', 'js', 'api.js'));

test('every provider declares a valid keyMode', function () {
  const allowed = ['server', 'none', 'optional', 'required'];
  Object.keys(PFAPI.PROVIDERS).forEach(function (id) {
    const preset = PFAPI.PROVIDERS[id];
    assert.ok(allowed.indexOf(preset.keyMode) !== -1, id + ' has an invalid keyMode: ' + preset.keyMode);
    assert.strictEqual(typeof preset.needsKey, 'boolean', id + ' needsKey must be a boolean');
    assert.ok(typeof preset.hint === 'string' && preset.hint.length > 10, id + ' needs a hint');
    /* a provider that requires a key can never claim it takes none */
    if (preset.needsKey) assert.strictEqual(preset.keyMode, 'required', id + ' needsKey/keyMode disagree');
  });
});

test('only server-held and keyless providers lock the box', function () {
  const locked = Object.keys(PFAPI.PROVIDERS).filter(function (id) {
    return PFAPI.PROVIDERS[id].keyMode === 'server' || PFAPI.PROVIDERS[id].keyMode === 'none';
  });
  assert.deepStrictEqual(locked.sort(), ['ollama', 'proxy'],
    'unexpected providers lock the key box: ' + locked.join(', '));
});

test('custom endpoints can always accept a typed key', function () {
  assert.ok(['optional', 'required'].indexOf(PFAPI.PROVIDERS.custom.keyMode) !== -1,
    'custom must allow a key - hosted gateways need one');
});

test('a key-requiring provider refuses to send without a key', async function () {
  const originalFetch = globalThis.fetch;
  let sent = false;
  globalThis.fetch = function () { sent = true; return Promise.reject(new Error('should not be called')); };
  try {
    await PFAPI.complete({ settings: { provider: 'openai', apiKey: '' }, user: 'test' });
    assert.fail('complete() should have thrown before any network call');
  } catch (error) {
    assert.ok(/no api key saved/i.test(error.message), 'unhelpful gate message: ' + error.message);
    assert.strictEqual(sent, false, 'a request was sent without a key');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('ollama is allowed through without a key', async function () {
  const originalFetch = globalThis.fetch;
  let sent = false;
  globalThis.fetch = function (url) {
    sent = true;
    assert.ok(String(url).endsWith('/chat/completions'), 'wrong ollama url: ' + url);
    return Promise.resolve({ ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: 'OK' } }] }) });
  };
  try {
    const reply = await PFAPI.complete({ settings: { provider: 'ollama' }, user: 'test' });
    assert.ok(sent, 'ollama should have been called');
    assert.strictEqual(reply, 'OK');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

/* -------------------------------------------------------------------- done */
queue.then(function () {
  console.log('\n' + '-'.repeat(58));
  console.log('  ' + passed + ' passed, ' + failed + ' failed');
  if (failed) {
    console.log('\n  Failures:');
    failures.forEach(function (f) { console.log('   - ' + f.name + ': ' + f.message); });
    process.exitCode = 1;
  } else {
    console.log('  All good.');
  }
  console.log('-'.repeat(58));
});
