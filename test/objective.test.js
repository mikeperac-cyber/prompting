/* ==========================================================================
   Prompt Forge - objective enhancement tests.  node test/objective.test.js
   Regression guard for the fix that stops rough input being pasted verbatim
   into the Objective section. The objective must be rewritten, not copied;
   the verbatim input lives in the Original section instead.
   ========================================================================== */
'use strict';

const assert = require('assert');
const path = require('path');

const PF = require(path.join(__dirname, '..', 'js', 'enhancer.js'));

let passed = 0, failed = 0;
const failures = [];
function group(t) { console.log('\n' + t); }
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; failures.push(name + ': ' + e.message); console.log('  FAIL ' + name + '\n         ' + e.message); }
}

const SCREENSHOT_INPUT = 'polish the UI for a better taste.\n' +
  'make sure the data is persistent and always available. (clipboard history can only be deleted on 15 days- add this rule)\n' +
  'build automatic labeling and tagging\n' +
  'build a button to turn any line into a task or enable grouping';

group('objective is rewritten, not copied');

test('conversational filler is converted to an imperative', function () {
  const r = PF.build(SCREENSHOT_INPUT);
  const task = r.built.sections.objective[0];
  assert.ok(!/make sure/i.test(task), 'raw "make sure" leaked into the objective: ' + task);
  assert.ok(/ensure/i.test(task), '"make sure" should become "Ensure": ' + task);
});

test('every sentence is capitalised and properly punctuated', function () {
  const r = PF.build(SCREENSHOT_INPUT);
  const task = r.built.sections.objective[0];
  task.split(/(?<=[.!?])\s+/).filter(Boolean).forEach(function (sentence) {
    assert.ok(/^[A-Z]/.test(sentence), 'sentence not capitalised: ' + sentence);
    assert.ok(/[.!?]$/.test(sentence), 'sentence has no end punctuation: ' + sentence);
  });
});

test('the verbatim input is preserved in the Original section, not the Objective', function () {
  const r = PF.build(SCREENSHOT_INPUT);
  const objective = r.built.sections.objective.join(' ');
  const original = (r.built.sections.original || []).join(' ');
  /* the Original section normalises whitespace, so compare the same way */
  const verbatim = SCREENSHOT_INPUT.replace(/\s+/g, ' ').trim();
  assert.ok(original.indexOf(verbatim) !== -1, 'verbatim input must survive in Original, got: ' + original);
  assert.ok(objective.indexOf('make sure') === -1, 'objective must not carry the raw phrasing');
});

test('multi-line input keeps every distinct ask', function () {
  const r = PF.build(SCREENSHOT_INPUT);
  const task = r.built.sections.objective[0].toLowerCase();
  ['polish the ui', 'persistent', 'labeling', 'enable grouping'].forEach(function (needle) {
    assert.ok(task.indexOf(needle) !== -1, 'lost an ask: "' + needle + '" not in objective');
  });
});

test('empty and gibberish input still produce a usable objective', function () {
  ['', '   ', '???', 'zzz qqq'].forEach(function (input) {
    const r = PF.build(input);
    const task = r.built.sections.objective[0];
    /* gibberish cannot be enhanced into meaning, so only require that it is
       not empty, capitalised, and never leaks internals */
    assert.ok(task && task.length > 3, 'objective empty for input: ' + JSON.stringify(input));
    assert.ok(!/undefined|NaN/.test(task), 'leaked for input: ' + JSON.stringify(input));
    assert.ok(/^[A-Z]/.test(task), 'objective not capitalised for input: ' + JSON.stringify(input));
  });
});

test('objective does not duplicate the original section', function () {
  const r = PF.build('make sure the report is accurate and brief.');
  const task = r.built.sections.objective[0];
  assert.ok(!/^make sure/i.test(task), 'objective repeats the raw opening: ' + task);
});

console.log('\n' + '-'.repeat(58));
console.log('  ' + passed + ' passed, ' + failed + ' failed');
if (failed) failures.forEach(function (f) { console.log('  - ' + f); });
console.log('-'.repeat(58));
process.exit(failed ? 1 : 0);
