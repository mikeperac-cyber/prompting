'use strict';
const assert = require('assert');
const PF = require('../js/enhancer.js');
const api = require('../js/api.js');
const L = require('../js/promptforge.js');

/* module contract */
assert.strictEqual(typeof L.renderPromptForge, 'function');
assert.deepStrictEqual(L.TARGET_MODELS.map(t => t.id).sort(), ['claude','gemini','general','gpt','local','reasoning']);
assert.deepStrictEqual(L.MODES.map(m => m.id).sort(), ['analytical','coding_agentic','creative','deep_architect','quick_polish']);

/* normalization */
assert.strictEqual(L.normalizeTargetModel('Claude'), 'claude');
assert.strictEqual(L.normalizeTargetModel('anthropic'), 'claude');
assert.strictEqual(L.normalizeTargetModel('GPT-4o'), 'gpt');
assert.strictEqual(L.normalizeTargetModel('OpenAI'), 'gpt');
assert.strictEqual(L.normalizeTargetModel('Gemini'), 'gemini');
assert.strictEqual(L.normalizeTargetModel('o-series'), 'reasoning');
assert.strictEqual(L.normalizeTargetModel('DeepSeek-R1'), 'reasoning');
assert.strictEqual(L.normalizeTargetModel('Ollama local llama'), 'local');
assert.strictEqual(L.normalizeTargetModel(''), 'general');
assert.strictEqual(L.normalizeMode('Quick Polish'), 'quick_polish');
assert.strictEqual(L.normalizeMode('Deep Architect'), 'deep_architect');
assert.strictEqual(L.normalizeMode('Coding/Agentic'), 'coding_agentic');
assert.strictEqual(L.normalizeMode('Creative'), 'creative');
assert.strictEqual(L.normalizeMode('Analytical'), 'analytical');
assert.strictEqual(L.normalizeMode(''), 'quick_polish');

const raw = 'email my boss i will be late, make it professional';

/* exact 4-section layout, in order */
for (const targetModel of ['general','claude','gpt','gemini','reasoning','local']) {
  const r = PF.build(raw, { targetModel, mode: 'deep_architect' });
  const pf = r.promptforge;
  const i1 = pf.indexOf('## 1. Diagnostic Breakdown');
  const i2 = pf.indexOf('## 2. Enhanced Prompt');
  const i3 = pf.indexOf('## 3. Variables and Placeholders');
  const i4 = pf.indexOf('## 4. Quality and Verification');
  assert.ok(i1 === 0 && i2 > i1 && i3 > i2 && i4 > i3, '4 sections in order for ' + targetModel);
  // diagnostic breakdown: 2-3 bullets in section 1
  const sec1 = pf.slice(i1, i2).split('\n').filter(l => l.startsWith('- '));
  assert.ok(sec1.length >= 2 && sec1.length <= 3, '2-3 bullets, got ' + sec1.length);
  // section 2 is a fenced markdown block containing the enhanced prompt
  assert.ok(/```markdown\n[\s\S]+\n```/.test(pf.slice(i2, i3)), 'fenced markdown in section 2');
}

/* Target_Model / Mode / Tone_or_Format (+ spec aliases) */
let r = PF.build(raw, { Target_Model: 'Claude', Mode: 'Coding/Agentic', Tone_or_Format: 'terse' });
assert.strictEqual(r.targetModel, 'Claude');
assert.strictEqual(r.mode, 'Coding/Agentic');
assert.strictEqual(r.toneOrFormat, 'terse');
assert.ok(r.promptforge.includes('Coding/Agentic'));
assert.ok(r.promptforge.includes('terse'));

/* model-family adaptation */
const claudePf = PF.build(raw, { targetModel: 'claude', mode: 'deep_architect' }).promptforge;
assert.ok(claudePf.includes('<instructions>') && claudePf.includes('<constraints>') && claudePf.includes('<output_format>'), 'Claude XML boundaries');

const gptPf = PF.build(raw, { targetModel: 'gpt' }).promptforge;
assert.ok(!gptPf.includes('<instructions>'), 'GPT uses markdown not XML');
assert.ok(/formatting contract/i.test(gptPf), 'GPT explicit formatting contract');

const gemPf = PF.build(raw, { targetModel: 'gemini' }).promptforge;
assert.ok(!gemPf.includes('<instructions>') && /formatting contract/i.test(gemPf), 'Gemini structured markdown');

const reasoningPf = PF.build(raw, { targetModel: 'reasoning', mode: 'deep_architect' }).promptforge;
const reasoningSec2 = reasoningPf.slice(reasoningPf.indexOf('## 2.'), reasoningPf.indexOf('## 3.'));
assert.ok(!/step[- ]by[- ]step|think step/i.test(reasoningSec2), 'reasoning strips artificial think-step-by-step');
assert.ok(!/# Method/.test(reasoningSec2), 'reasoning drops manual method micromanagement');
assert.ok(reasoningSec2.includes('# Output format') || reasoningSec2.includes('<output_format>'), 'reasoning keeps exact output schema');

const localPf = PF.build(raw, { targetModel: 'local' }).promptforge;
assert.ok(/1-shot skeleton/i.test(localPf), 'local/small model gets a 1-shot structural example');
assert.ok(/Ultra-explicit, linear, concrete/.test(localPf), 'local explicit constraints');

/* modes */
const quick = PF.build(raw, { mode: 'quick_polish' }).promptforge;
const deep = PF.build(raw, { mode: 'deep_architect' }).promptforge;
assert.ok(deep.length > quick.length, 'deep architect is fuller than quick polish');
const coding = PF.build('fix my react app, it keeps throwing a traceback', { mode: 'coding_agentic' }).promptforge;
assert.ok(/verify|test|do not invent APIs/i.test(coding), 'coding/agentic adds verification + no invented APIs');
const creative = PF.build('write a poem', { mode: 'creative' }).promptforge;
assert.ok(/cliche|voice|rhythm/i.test(creative), 'creative adds voice/rhythm + negative cliches');
const analytical = PF.build('analyze this dataset', { mode: 'analytical' }).promptforge;
assert.ok(/assumption|uncertainty|schema/i.test(analytical), 'analytical separates evidence + schema');

/* placeholders */
assert.deepStrictEqual(L.extractPlaceholders('a {{x}} b {{ x }} c [PASTE_TARGET_AUDIENCE]'), ['x','PASTE_TARGET_AUDIENCE']);
const ph = PF.build('make my email sound professional', { mode: 'deep_architect' }).promptforge;
assert.ok(ph.includes('## 3. Variables and Placeholders'));

/* render view + enhancer integration */
const built = PF.build(raw, { targetModel: 'claude', mode: 'deep_architect' }).built;
const view = PF.render(built, 'promptforge');
assert.ok(view.startsWith('## 1. Diagnostic Breakdown'));
// original 4 views still intact
for (const v of ['markdown','plaintext','json','messages']) assert.ok(PF.render(built, v).length > 0);

/* API layer wiring: META_MODEL_SYSTEM + STRUCTURE_SPEC + adaptation */
for (const mode of ['api','hybrid']) {
  const req = api.buildEnhanceRequest(raw, { targetModel:'claude', mode:'deep_architect', toneOrFormat:'concise', visualMode:'none', length:'50 words', avoid:'tables' }, 'LOCAL DRAFT', mode);
  assert.ok(req.system.includes('elite prompt engineer'), 'META_MODEL_SYSTEM wired');
  assert.ok(req.system.includes('# Role') && req.system.includes('# If something is missing'), 'STRUCTURE_SPEC wired');
  assert.ok(/TARGET MODEL: Claude/.test(req.system), 'target model adaptation in system');
  assert.ok(/MODE: Deep Architect/.test(req.system), 'mode instruction in system');
  assert.ok(/Tone\/format preference: concise/.test(req.system), 'tone/format preference in system');
  // existing safeguards preserved
  assert.ok(/data/i.test(req.system) && /invent/i.test(req.system));
  assert.ok(req.user.includes(raw));
  assert.ok(req.user.includes('50 words') && req.user.includes('tables'));
  assert.ok(/Mermaid/i.test(req.user) && /JSON/.test(req.user));
  assert.ok(/none.*(no|omit|do not|disable)/i.test(req.user), 'visual none suppression preserved');
  assert.ok(req.user.includes('targetModel: claude') && req.user.includes('mode: deep_architect'), 'slots passthrough');
  assert.strictEqual(req.user.includes('LOCAL DRAFT'), mode === 'hybrid');
  assert.ok(req.user.includes('SOURCE DATA') && req.user.includes('END SOURCE DATA'), 'source treated as data');
}

console.log('PromptForge layout + adaptation checks passed');
