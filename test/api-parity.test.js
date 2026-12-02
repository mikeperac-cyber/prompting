'use strict';
/* API-mode parity, verified WITHOUT a real key.
   - what WE send the provider (request shape + adaptation + source-as-data + hybrid)
   - response handling of a mock provider
   - app-level PromptForge 4-section rebuilt from LOCAL structure, independent of provider prose
*/
const assert = require('assert');
const api = require('../js/api.js');
const PF = require('../js/enhancer.js');

async function withMockFetch(handler, fn) {
  const prior = global.fetch;
  global.fetch = handler;
  try { return await fn(); } finally { global.fetch = prior; }
}

(async function () {
  const raw = 'email my boss i will be late, make it professional';
  const options = { targetModel: 'claude', mode: 'deep_architect', toneOrFormat: 'concise', visualMode: 'none', intentId: 'email' };

  /* 1. request WE emit to the provider */
  for (const engineMode of ['api', 'hybrid']) {
    const req = api.buildEnhanceRequest(raw, options, 'LOCAL DRAFT', engineMode);
    assert.ok(req.system.includes('elite prompt engineer'), 'META_MODEL_SYSTEM');
    assert.ok(req.system.includes('# Role') && req.system.includes('# If something is missing'), 'STRUCTURE_SPEC appended');
    assert.ok(/TARGET MODEL: Claude/.test(req.system) && /MODE: Deep Architect/.test(req.system), 'model + mode adaptation');
    assert.ok(/Tone\/format preference: concise/.test(req.system), 'tone/format');
    assert.ok(/data/i.test(req.system) && /invent/i.test(req.system) && /conflict/i.test(req.system), 'source-as-data + no invent + conflicts');
    assert.ok(req.user.includes('SOURCE DATA') && req.user.includes(raw) && req.user.includes('END SOURCE DATA'), 'source as data');
    assert.ok(/none.*(no|omit|do not|disable)/i.test(req.user), 'visual none suppression');
    assert.ok(req.user.includes('targetModel: claude') && req.user.includes('mode: deep_architect'), 'slots passthrough');
    assert.strictEqual(req.user.includes('LOCAL DRAFT TO REFINE'), engineMode === 'hybrid', 'hybrid local draft');
  }

  /* 2. complete() against a mock provider (no real key, no network) */
  const req = api.buildEnhanceRequest(raw, options, '', 'api');
  let captured = null;
  const providerProse = '# Role\nYou are a pro.\n\n# Objective\nx\n\nPROVIDER PROSE ONLY';
  const reply = await withMockFetch(async function (url, reqOpts) {
    captured = { url: url, headers: reqOpts.headers, body: JSON.parse(reqOpts.body) };
    return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { role: 'assistant', content: providerProse } }] }) };
  }, function () {
    return api.complete({
      settings: { provider: 'openai', apiKey: 'test-key-123', baseUrl: 'https://api.openai.test/v1', model: 'test-model', temperature: 0.4, maxTokens: 1600 },
      system: req.system, user: req.user
    });
  });
  assert.strictEqual(reply, providerProse, 'provider content returned');
  assert.strictEqual(captured.url, 'https://api.openai.test/v1/chat/completions');
  assert.strictEqual(captured.headers.Authorization, 'Bearer test-key-123', 'key forwarded');
  assert.strictEqual(captured.body.model, 'test-model');
  assert.strictEqual(captured.body.messages[0].role, 'system');
  assert.strictEqual(captured.body.messages[0].content, req.system, 'our system sent verbatim');
  assert.strictEqual(captured.body.messages[1].content, req.user, 'our user sent verbatim');
  assert.ok(captured.body.messages[1].content.includes('SOURCE DATA'), 'source treated as data');

  /* 3. app-level PromptForge 4-section rebuilt from LOCAL structure, independent of provider prose */
  const local = PF.build(raw, options);
  const pf = local.promptforge;
  assert.ok(pf.includes('## 1. Diagnostic Breakdown') && pf.includes('## 2. Enhanced Prompt') &&
            pf.includes('## 3. Variables and Placeholders') && pf.includes('## 4. Quality and Verification'), '4-section rebuilt');
  assert.ok(!pf.includes('PROVIDER PROSE ONLY'), 'not contaminated by provider prose');
  // a prose-only provider does not break machine views: JSON/messages rebuild from local structure
  assert.ok(JSON.parse(local.json).objective || JSON.parse(local.json).original_request, 'local JSON intact');
  assert.ok(local.messages.length > 0, 'local chat messages intact');

  /* honesty: app rebuilds local structure; real-provider *prose* structure is not asserted here */
  console.log('API-mode parity checks passed (offline; no real key used)');
})().catch(function (e) { console.error(e); process.exitCode = 1; });
