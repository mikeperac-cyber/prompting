'use strict';
const assert = require('assert');
const PF = require('../js/enhancer.js');
const cases = require('./fixtures/prompt-quality.json');
for (const item of cases) {
  const input = item.input;
  const output = PF.build(input, {}).markdown;
  assert(output.toLowerCase().includes(input.toLowerCase()), 'missing input: ' + input);
  assert(!output.includes('150-300 words'), 'arbitrary default: ' + input);
}
const source = 'Please rewrite the following text:\n' + 'First line of source material. '.repeat(12) + '\nLast line must stay.';
assert(PF.build(source, {}).markdown.includes(source), 'complete multiline source was lost');
assert.strictEqual(PF.analyze('write an email explaining a code bug').intent.id, 'general');
assert.strictEqual(PF.build('write an email explaining a code bug', {intentId:'email'}).analysis.intent.id, 'email');

const brief = PF.build('email boss late', {}).markdown;
assert(!/shorter variant|\{\{tone\}\}|\{\{length\}\}/i.test(brief), 'brief adds unnecessary output or placeholders');
assert(!/email, code/.test(PF.build('write an email explaining a code bug', {}).markdown), 'mixed intent adds contradictory formats');
const planning = PF.build('Plan a signup flow for a small app', {}).markdown;
assert(!/work backwards from the deadline|size tasks in hours|scope-cut rule/i.test(planning), 'unrequested project-management rules added');
const language = PF.build('Türkçe yanıt ver', {}).markdown;
assert(!/plain professional English/.test(language), 'must not impose English');
assert.strictEqual(PF.analyze('Summarize the minutes and translate them').intent.id, 'general');
assert.strictEqual(PF.analyze('Write an email and build a Python script').intent.id, 'general');
const compact = PF.build('draft a note', {detail:'compact',length:'50 words',avoid:'tables',tone:'warm'}).markdown;
for (const x of ['50 words','tables','warm']) assert(compact.includes(x), 'compact lost ' + x);
const source2 = 'one\n\n\n    two';
assert(PF.build(source2, {}).plaintext.includes(source2), 'plain text lost source whitespace');
const ctx = 'source:\n\n    indented code';
assert(PF.build('explain this', {context:ctx}).markdown.includes(ctx), 'context indentation lost');
assert(!/No preamble/.test(PF.build('Write a preamble to the constitution', {}).markdown), 'unrequested preamble ban');
const c = PF.build('Write in a table. Do not use a table.', {}).markdown;
assert(/conflict/i.test(c), 'conflicting requirements should be surfaced');

const indented = '    first\n\n    last  ';
assert(PF.build('explain this', {context:indented}).markdown.includes(indented), 'context boundaries must survive');
assert(/conflict/i.test(PF.build('Use exactly 10 words and exactly 20 words').markdown), 'contradictory lengths should be flagged');

console.log('prompt quality checks passed');
