/* ==========================================================================
   Prompt Forge - checklist rubric tests.  node test/checklist.test.js
   Guards both the contract (shapes, weights) and the calibration (a rough
   one-liner must score low, a real brief must score high), because a rubric
   that drifts silently is worse than no rubric.
   ========================================================================== */
'use strict';

const assert = require('assert');
const path = require('path');

const C = require(path.join(__dirname, '..', 'js', 'checklist.js'));
const PF = require(path.join(__dirname, '..', 'js', 'enhancer.js'));
const EXAMPLES = require(path.join(__dirname, '..', 'js', 'examples.js'));

let passed = 0;
let failed = 0;
const failures = [];
let queue = Promise.resolve();

function group(title) { queue = queue.then(function () { console.log('\n' + title); }); }
function test(name, fn) {
  queue = queue.then(function () {
    return Promise.resolve().then(fn).then(function () {
      passed++;
      console.log('  ok   ' + name);
    }).catch(function (error) {
      failed++;
      failures.push({ name: name, message: error && error.message ? error.message : String(error) });
      console.log('  FAIL ' + name + '\n         ' + (error && error.message ? error.message : error));
    });
  });
}

const EXCELLENT = 'ROLE: You are a senior technical editor. TASK: Cut the excerpt under SOURCE to 120 words without losing any named figure. AUDIENCE: a CFO who knows the budget but not the engineering. FORMAT: one paragraph, then a 3-bullet list of what you removed and why. LENGTH: exactly 120 words for the paragraph. TONE: plain and direct, not salesy. SOURCE: {{PASTE_EXCERPT}} EXAMPLE: keep the margin figure intact, drop the vendor anecdote. CONSTRAINTS: do not invent numbers, do not add hedging, no em dashes. If a figure is ambiguous write {{CHECK}} rather than choosing one. VERIFY: recount the words and confirm every retained number appears verbatim in SOURCE before answering. DONE WHEN: the paragraph is 120 words and every figure is traceable.';

const SOLID = 'Draft a 70 word follow up email to a client who has not replied for two weeks. Tone warm but unhurried, no guilt trip. Audience: a busy procurement lead. End with one easy yes or no question. If the project name is unclear use {{PROJECT}}.';

/* --------------------------------------------------------------- contract */
group('rubric contract');

test('exposes evaluate, compare, CLUSTERS and CRITERIA', function () {
  assert.strictEqual(typeof C.evaluate, 'function');
  assert.strictEqual(typeof C.compare, 'function');
  assert.ok(C.CLUSTERS && typeof C.CLUSTERS === 'object');
  assert.ok(Array.isArray(C.CRITERIA));
});

test('criteria weights sum to exactly 100', function () {
  const total = C.CRITERIA.reduce(function (sum, c) { return sum + c.weight; }, 0);
  assert.strictEqual(total, 100, 'weights summed to ' + total);
});

test('14 criteria across 4 clusters, each with why and fix copy', function () {
  assert.strictEqual(C.CRITERIA.length, 14);
  assert.strictEqual(Object.keys(C.CLUSTERS).length, 4);
  C.CRITERIA.forEach(function (c) {
    assert.ok(c.id && c.label, 'criterion missing id or label');
    assert.ok(C.CLUSTERS[c.cluster], 'criterion ' + c.id + ' has unknown cluster');
    assert.ok(c.why && c.why.length > 30, c.id + ' needs a real explanation');
    assert.ok(c.fix && c.fix.length > 20, c.id + ' needs an actionable fix');
  });
});

test('report shape is complete and internally consistent', function () {
  const r = C.evaluate(SOLID);
  ['value', 'grade', 'words', 'subtotal', 'penalties', 'clusters', 'items', 'counts', 'topFixes'].forEach(function (key) {
    assert.ok(r[key] !== undefined, 'missing ' + key);
  });
  assert.strictEqual(r.items.length, 14);
  assert.strictEqual(r.counts.pass + r.counts.partial + r.counts.fail, 14);
  assert.ok(r.value >= 0 && r.value <= 100);
  r.clusters.forEach(function (c) {
    assert.ok(c.max > 0 && c.points <= c.max, c.id + ' points exceed max');
    assert.ok(c.pct >= 0 && c.pct <= 100);
  });
});

test('every item status matches its points', function () {
  C.evaluate(SOLID).items.forEach(function (item) {
    if (item.status === 'pass') assert.strictEqual(item.points, item.max, item.id);
    if (item.status === 'fail') assert.strictEqual(item.points, 0, item.id);
    if (item.status === 'partial') {
      assert.ok(item.points > 0 && item.points < item.max, item.id + ' partial out of range');
    }
  });
});

test('no evidence or fix string leaks undefined, NaN or null', function () {
  [EXCELLENT, SOLID, '', '   ', '\u{1f600}\u{1f680} \u{4e2d}\u{6587}', 'a'.repeat(9000), 'x'.repeat(300)].forEach(function (text) {
    const r = C.evaluate(text);
    const blob = JSON.stringify(r);
    ['undefined', 'NaN', '[object Object]'].forEach(function (needle) {
      assert.strictEqual(blob.indexOf(needle), -1, needle + ' leaked into the report');
    });
  });
});

/* ------------------------------------------------------------ edge cases */
group('edge cases');

test('empty and whitespace-only input is handled', function () {
  ['', '   ', '\n\n\t ', null, undefined].forEach(function (input) {
    const r = C.evaluate(input);
    assert.strictEqual(r.value, 0, 'empty input must score 0');
    assert.strictEqual(r.words, 0);
    assert.strictEqual(r.grade.key, 'rewrite');
    assert.strictEqual(r.items.length, 14);
  });
});

test('a single word still produces a full report', function () {
  const r = C.evaluate('help');
  assert.strictEqual(r.items.length, 14);
  assert.ok(r.value < 40);
});

test('unicode, emoji and right-to-left text do not break it', function () {
  ['\u{1f680} \u{4e2d}\u{6587} \u{4e66}\u{5199}', '\u0627\u0643\u062a\u0628 \u0631\u0633\u0627\u0644\u0629', '\u202e write an email'].forEach(function (t) {
    const r = C.evaluate(t);
    assert.ok(typeof r.value === 'number' && !isNaN(r.value));
  });
});

test('very long input does not blow up or over-score', function () {
  const huge = 'Summarise the following report and list risks. ' + 'lorem ipsum dolor sit amet consectetur '.repeat(2500);
  const started = Date.now();
  const r = C.evaluate(huge);
  assert.ok(Date.now() - started < 3000, 'evaluation took too long');
  assert.ok(r.words > 1000);
  assert.ok(r.value <= 100);
});

test('no criterion can throw the panel down', function () {
  /* strings crafted to stress the regexes with unmatched delimiters */
  ['{{{', '}}}', '```', '"""', '|.|.|', 'e.g. e.g.', 'step 9 step 8', '\u0000\u0001'].forEach(function (t) {
    assert.doesNotThrow(function () { C.evaluate(t); }, 'threw on ' + JSON.stringify(t));
  });
});

/* ------------------------------------------------------------ behaviour */
group('behaviour');

test('is deterministic - same input, identical report', function () {
  const a = JSON.stringify(C.evaluate(EXCELLENT));
  for (let i = 0; i < 5; i++) {
    assert.strictEqual(JSON.stringify(C.evaluate(EXCELLENT)), a, 'run ' + i + ' differed');
  }
});

test('vague wording is penalised against the same prompt without it', function () {
  const vague = C.evaluate('write some good things about my product for the team, keep it professional and interesting, add stuff etc');
  const clean = C.evaluate('Write 3 bullet points about {{PRODUCT}} for the {{TEAM}}. Each bullet is one sentence naming one measured benefit.');
  assert.ok(vague.penalties.vague.points > 0, 'vague words should incur a penalty, got ' + vague.penalties.vague.points);
  assert.ok(clean.penalties.vague.points === 0, 'clean prompt should not be penalised: ' + JSON.stringify(clean.penalties.vague.hits));
  assert.ok(clean.value > vague.value);
});

test('dangling references to unpasted material are penalised', function () {
  const dangling = C.evaluate('Summarise this file for my manager and list the risks in the attached spreadsheet, as we discussed.');
  const attached = C.evaluate('Summarise the report below for my manager and list the risks. Report: revenue fell 4 percent in Q3 and two vendors churned.');
  assert.ok(dangling.penalties.dangling.points > 0, 'expected a dangling-reference penalty');
  assert.ok(attached.penalties.dangling.points === 0, 'clean text penalised: ' + JSON.stringify(attached.penalties.dangling.hits));
});

test('strict:false disables penalties without breaking the shape', function () {
  const loose = C.evaluate('write some good stuff about this file', { strict: false });
  assert.strictEqual(loose.penalties.vague.points, 0);
  assert.strictEqual(loose.penalties.dangling.points, 0);
  assert.strictEqual(loose.value, Math.min(100, loose.subtotal));
});

test('improving a prompt raises the score, criterion by criterion', function () {
  const steps = [
    'email my boss',
    'email my boss that i will be late',
    'Write an email to my boss saying I will arrive at 9:40 because of a road closure.',
    'Write a 40 word email to my manager: I will arrive 9:40 due to a road closure. Audience: a manager who only needs the impact. No apology spiral. Use {{TIME}} if unsure.'
  ];
  let previous = -1;
  steps.forEach(function (text) {
    const value = C.evaluate(text).value;
    assert.ok(value > previous, 'score did not improve: ' + value + ' after ' + previous + ' for: ' + text);
    previous = value;
  });
});

test('topFixes are sorted by recoverable points and only list gaps', function () {
  const r = C.evaluate('email my boss i will be late');
  assert.ok(r.topFixes.length > 0 && r.topFixes.length <= 3);
  for (let i = 1; i < r.topFixes.length; i++) {
    assert.ok(r.topFixes[i - 1].recoverable >= r.topFixes[i].recoverable, 'fixes not sorted by recoverable points');
  }
  r.topFixes.forEach(function (fix) {
    const item = r.items.filter(function (i) { return i.id === fix.id; })[0];
    assert.ok(item && item.status !== 'pass', 'topFixes listed a passing criterion');
    assert.ok(fix.fix && fix.fix.length > 20);
  });
});

test('compare() reports the delta and the moved criteria', function () {
  const before = C.evaluate('email my boss i will be late');
  const after = C.evaluate(EXCELLENT);
  const delta = C.compare(before, after);
  assert.ok(delta.delta > 0);
  assert.ok(delta.gained.length > 3, 'expected several improved criteria');
  assert.ok(Array.isArray(delta.lost));
  assert.strictEqual(delta.delta, after.value - before.value);
  assert.strictEqual(C.compare(null, after), null);
});

/* ---------------------------------------------------------- calibration */
group('calibration against the 25 examples');

const table = EXAMPLES.map(function (example) {
  const raw = C.evaluate(example.raw);
  const built = PF.build(example.raw);
  const out = C.evaluate(built.markdown);
  return { id: example.id, category: example.category, raw: raw.value, out: out.value };
});

test('every rough example input scores below 45', function () {
  const offenders = table.filter(function (row) { return row.raw >= 45; });
  assert.strictEqual(offenders.length, 0, 'too generous: ' + JSON.stringify(offenders));
});

test('every engine output scores 80 or above', function () {
  const offenders = table.filter(function (row) { return row.out < 80; });
  assert.strictEqual(offenders.length, 0, 'engine output scored low: ' + JSON.stringify(offenders));
});

test('the engine improves the score for all 25 examples', function () {
  const offenders = table.filter(function (row) { return row.out <= row.raw; });
  assert.strictEqual(offenders.length, 0, 'no improvement for: ' + JSON.stringify(offenders));
});

test('a hand-written expert prompt reaches production grade', function () {
  const r = C.evaluate(EXCELLENT);
  assert.ok(r.value >= 88, 'excellent prompt scored only ' + r.value + ' (' + r.grade.key + ')');
  assert.strictEqual(r.grade.key, 'production');
});

test('a competent working prompt lands in the middle band, not the top', function () {
  const r = C.evaluate(SOLID);
  assert.ok(r.value >= 55 && r.value < 95, 'solid prompt scored ' + r.value + ', outside the expected band');
});

test('grade key always agrees with the numeric band', function () {
  [[EXCELLENT, 'production'], [SOLID, null], ['email my boss', 'rewrite']].forEach(function (pair) {
    const r = C.evaluate(pair[0]);
    const expected = r.value >= 90 ? 'production' : r.value >= 75 ? 'solid' : r.value >= 60 ? 'workable' : r.value >= 40 ? 'thin' : 'rewrite';
    assert.strictEqual(r.grade.key, expected, 'value ' + r.value + ' labelled ' + r.grade.key);
    if (pair[1]) assert.strictEqual(r.grade.key, pair[1]);
    assert.ok(r.grade.label && r.grade.note);
  });
});

/* --------------------------------------------------------------- report */
queue = queue.then(function () {
  const raws = table.map(function (r) { return r.raw; });
  const outs = table.map(function (r) { return r.out; });
  const mean = function (list) { return (list.reduce(function (a, b) { return a + b; }, 0) / list.length).toFixed(1); };
  const min = function (list) { return Math.min.apply(null, list); };
  const max = function (list) { return Math.max.apply(null, list); };
  console.log('\ncalibration across ' + EXAMPLES.length + ' examples');
  console.log('  rough input   min ' + min(raws) + '  mean ' + mean(raws) + '  max ' + max(raws));
  console.log('  engine output min ' + min(outs) + '  mean ' + mean(outs) + '  max ' + max(outs));
  console.log('  hand-written excellent: ' + C.evaluate(EXCELLENT).value);
  console.log('\n' + '-'.repeat(58));
  console.log('  ' + passed + ' passed, ' + failed + ' failed');
  if (failed) {
    console.log('\nfailures:');
    failures.forEach(function (f) { console.log('  - ' + f.name + ': ' + f.message); });
  }
  console.log('-'.repeat(58));
  process.exit(failed ? 1 : 0);
});
