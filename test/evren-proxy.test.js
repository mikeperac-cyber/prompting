'use strict';
const assert = require('assert');
const api = require('../js/api.js');
(async function () {
  const oldFetch = global.fetch;
  let seen = [];
  global.fetch = async function (url, request) {
    seen.push({url, request});
    let body = JSON.parse(request.body);
    return {ok:true,status:200,text:async () => JSON.stringify(body.action === 'models' ? {data:[{id:'demo'}]} : {choices:[{message:{content:'OK'}}]})};
  };
  try {
    let settings={provider:'evren',apiKey:'test-only',model:'demo'};
    assert.deepStrictEqual(await api.listModels(settings), ['demo']);
    assert.strictEqual(seen[0].url,'/api/evren');
    assert.strictEqual(seen[0].request.headers['X-Prompt-Forge-Key'],'test-only');
    assert.strictEqual(await api.complete({settings,system:'s',user:'u'}),'OK');
    assert.strictEqual(seen[1].url,'/api/evren');
    assert.strictEqual(JSON.parse(seen[1].request.body).action,'chat');
  } finally { global.fetch=oldFetch; }
  console.log('Evren proxy client checks passed');
})().catch(e => {console.error(e); process.exitCode=1;});
