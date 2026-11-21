'use strict';
const assert = require('assert');
const api = require('../js/api.js');
for (const mode of ['api','hybrid']) {
  const raw = 'First line\n' + 'long source '.repeat(40) + '\nLast line';
  const r = api.buildEnhanceRequest(raw, {length:'50 words',avoid:'tables',visualMode:'both'}, 'LOCAL DRAFT', mode);
  assert(r.user.includes(raw));
  assert(r.user.includes('50 words') && r.user.includes('tables'));
  assert(r.user.includes('both') && /Mermaid/i.test(r.user) && /JSON/.test(r.user));
  assert(/data/i.test(r.system) && /invent/i.test(r.system));
  assert.strictEqual(r.user.includes('LOCAL DRAFT'), mode === 'hybrid');
}

(async function () {
  const prior = global.fetch;
  let headers;
  global.fetch = async function (_url, request) { headers = request.headers; return {ok:true,status:200,text:async () => JSON.stringify({choices:[{message:{content:'ok'}}]})}; };
  try {
    assert.strictEqual(await api.complete({settings:{provider:'openrouter',apiKey:'test'},system:'s',user:'u'}), 'ok');
    assert(headers['HTTP-Referer'], 'OpenRouter referer missing');
  } finally { global.fetch = prior; }
})().catch(function (e) { console.error(e); process.exitCode=1; });
for (const mode of ['api','hybrid']) {
  const req = api.buildEnhanceRequest('Write an email', {visualMode:'none',intentId:'email'}, '', mode);
  assert(/none.*(?:no|omit|do not|disable)/i.test(req.user), 'none must explicitly suppress visual templates');
  assert(req.user.includes('email'), 'explicit intent override missing');
}

console.log('API request checks passed');
