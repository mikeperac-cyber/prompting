/* ==========================================================================
   Prompt Forge - prompt pack quality gate.
   node test/prompts.test.js
   docs/PROMPTS.md ships finished prompts; this test re-runs each one through
   the same 14-criterion rubric the live checklist uses and fails the build if
   any of them drops out of the "production ready" band (>= 90). A prompt pack
   that quietly rots is worse than no pack at all.
   ========================================================================== */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const RUBRIC = require('../js/checklist.js');
const file = path.join(__dirname, '..', 'docs', 'PROMPTS.md');
const markdown = fs.readFileSync(file, 'utf8');

/* Fences tagged `prompt`. Inner fences are not used, so a non-greedy match
   across the tag is enough. */
const blocks = [];
const fence = /```prompt\n([\s\S]*?)```/g;
let match;
while ((match = fence.exec(markdown)) !== null) {
  blocks.push(match[1]);
}

assert(blocks.length >= 10, 'expected at least 10 prompts in docs/PROMPTS.md, found ' + blocks.length);

/* Every app category must be represented, or the pack silently thins out. */
const REQUIRED = ['Code', 'Writing', 'Email', 'Planning', 'Decisions', 'Learning',
  'Data', 'Marketing', 'Career', 'Productivity', 'Image'];
for (const category of REQUIRED) {
  assert(new RegExp('^## \\d+\\. ' + category + '\\b', 'm').test(markdown),
    'missing a ' + category + ' prompt in docs/PROMPTS.md');
}

let passed = 0;
let failed = 0;

blocks.forEach(function (prompt, index) {
  const title = (markdown.slice(0, markdown.indexOf(prompt)).split('\n').reverse()
    .find(function (line) { return /^## \d+\./.test(line); }) || ('prompt ' + (index + 1)))
    .replace(/^## \d+\.\s*/, '').trim();
  const report = RUBRIC.evaluate(prompt);
  const label = String(index + 1).padStart(2, ' ') + '. ' + title;

  try {
    assert(report.value >= 90,
      'scored ' + report.value + '/' + 100 + ' (' + report.grade.label + ')');
    assert.strictEqual(report.penalties.vague.points, 0,
      'vague-word penalty: ' + report.penalties.vague.hits.join(', '));
    assert.strictEqual(report.penalties.dangling.points, 0,
      'dangling-reference penalty: ' + report.penalties.dangling.hits.join(', '));
    assert.strictEqual(report.counts.fail, 0,
      'failed criteria: ' + report.items.filter(function (i) { return i.status === 'fail'; })
        .map(function (i) { return i.label; }).join(', '));
    passed++;
    console.log('  ok   ' + label + '  ' + report.value + '/100');
  } catch (error) {
    failed++;
    console.log('  FAIL ' + label + '\n         ' + error.message);
    report.topFixes.forEach(function (fix) {
      console.log('         - ' + fix.label + ' (+' + fix.recoverable + '): ' + fix.fix);
    });
  }
});

console.log('\n' + '-'.repeat(56));
console.log('  ' + passed + ' passed, ' + failed + ' failed');
console.log('-'.repeat(56));
process.exit(failed ? 1 : 0);
