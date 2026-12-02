'use strict';
const assert = require('assert');
const PF = require('../js/enhancer.js');

/* "take a few words -> build a well-structured prompt about/around/for it" */

function obj(md) { return (md.split('# Objective')[1] || '').split('# ')[1] || (md.split('# Objective')[1] || ''); }

for (const seed of ['pasta recipe', 'tax advice', 'weekend trip', 'quantum computing', 'dog training', 'climate change']) {
  const r = PF.build(seed, { mode: 'deep_architect' });
  const md = r.markdown;

  // imperative, well-structured objective about the topic (not a bare noun phrase)
  assert.ok(md.includes('Produce a complete, well-structured, accurate output about'), seed + ': imperative objective');
  assert.ok(md.toLowerCase().includes(seed.split(' ')[0].toLowerCase()), seed + ': topic retained');
  assert.ok(/about\/around\/for this topic/.test(md), seed + ': about/around/for coverage');
  assert.ok(!/^\*\*Task:\*\*\s*[A-Z][a-z]+(?: [a-z]+)?\.\s*$/m.test(md.split('# Objective')[1] || ''), seed + ': not a bare noun phrase');

  // honesty: no invented facts, {{placeholder}} + stated-assumption fallback, verbatim original
  assert.ok(/\{\{placeholder\}\}|\{\{missing detail\}\}/.test(md), seed + ': placeholder');
  assert.ok(md.includes('never invent facts') || md.includes('without inventing it'), seed + ': no invented facts');
  assert.ok(md.includes('# Original request (verbatim)') && md.includes(seed), seed + ': verbatim preserved');
  assert.ok(md.includes('Only a brief seed was given'), seed + ': seed context');

  // structure still complete
  for (const h of ['# Role', '# Objective', '# Requirements', '# Constraints', '# Quality bar', '# If something is missing']) {
    assert.ok(md.includes(h), seed + ': has ' + h);
  }

  // a bare topic seed is the subject; do NOT demand the user paste source material
  assert.ok(!r.json.includes('the actual material'), seed + ': no paste-material gap for a topic seed');

  // richer than before, deterministic
  assert.ok(r.scoreAfter.value > r.scoreBefore.value, seed + ': score rises');
  assert.deepStrictEqual(PF.build(seed, { mode: 'deep_architect' }).markdown, md, seed + ': deterministic');

  // PromptForge 4-section view also works on a few-word seed
  assert.ok(r.promptforge.includes('## 1. Diagnostic Breakdown') && r.promptforge.includes('## 2. Enhanced Prompt'), seed + ': 4-section');
}

// single word
const one = PF.build('pasta', {});
assert.ok(one.markdown.includes('about Pasta') && one.markdown.includes('Only a brief seed was given'));

// domain calibration kicks in for a bare topic (tax -> finance guardrail + specialist role)
const tax = PF.build('tax advice', {});
assert.ok(tax.markdown.includes('Not financial advice'), 'finance guardrail');
assert.ok(/# Role\nYou are a finance specialist/.test(tax.markdown), 'domain-calibrated role');

/* NOT minimal: explicit task verb, or a question, or a real brief -> no scaffold wrap */
const verb = PF.build('write pasta recipe', {});
assert.ok(!verb.markdown.includes('Produce a complete, well-structured, accurate output about'), 'verb-led not wrapped');
assert.ok(!verb.markdown.includes('Only a brief seed was given'), 'verb-led not seed');

const q = PF.build('what is quantum computing', {});
assert.ok(!q.markdown.includes('Only a brief seed was given'), 'question not seed');

const brief = PF.build('please explain quantum computing to a beginner in simple terms', {});
assert.ok(!brief.markdown.includes('Only a brief seed was given'), 'longer brief not seed');

// user slots still win over minimal-seed scaffolding
const slotted = PF.build('pasta recipe', { role: 'a Michelin chef', outputFormat: 'numbered steps', tone: 'warm' });
assert.ok(slotted.markdown.includes('You are a Michelin chef'), 'role override wins');
assert.ok(slotted.markdown.includes('Required deliverable: numbered steps'), 'format override');
assert.ok(slotted.markdown.includes('warm'), 'tone override');

console.log('minimal-seed checks passed');
