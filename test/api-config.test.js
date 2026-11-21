'use strict';
const assert = require('assert');
const api = require('../js/api.js');
const zero = api.withDefaults({provider:'openai',temperature:0,timeoutSec:15});
assert.strictEqual(zero.temperature,0);
assert.strictEqual(zero.timeoutMs,15000);
assert.strictEqual(api.withDefaults({provider:'proxy'}).model,'');
assert.strictEqual(api.validateSettings({provider:'openai',apiKey:'secret',baseUrl:'http://example.com/v1'}).ok,false);
assert.strictEqual(api.validateSettings({provider:'custom',baseUrl:'http://localhost:1234/v1'}).ok,true);
assert.strictEqual(api.validateSettings({provider:'openai',apiKey:'secret',baseUrl:'https://example.com/v1/path?key=secret'}).ok,false);
assert.strictEqual(api.validateSettings({provider:'openai',apiKey:'',baseUrl:'https://api.openai.com/v1'}).ok,false);
assert.strictEqual(api.validateSettings({provider:'proxy'}).ok,true);
console.log('configuration validation passed');
assert.strictEqual(api.PROVIDERS.evren.baseUrl,'https://evren-llmapi.ssyz.org.tr/v1');
assert.strictEqual(api.validateSettings({provider:'evren',apiKey:'secret'}).ok,false);
const switched = api.switchProvider({provider:'openai',apiKey:'old',baseUrl:'https://old.example/v1',model:'old-model',temperature:0}, 'evren');
assert.deepStrictEqual([switched.provider, switched.apiKey, switched.baseUrl, switched.model, switched.temperature], ['evren','','','',0]);
assert.strictEqual(typeof api.listModels, 'function', 'model discovery should be available');
(async function () {
 const original = global.fetch; let url, request;
 global.fetch = async function (u, r) { url=u; request=r; return {ok:true,status:200,text:async () => JSON.stringify({data:[{id:'model-a'},{id:'model-b'}]})}; };
 try {
   const models = await api.listModels({provider:'evren',apiKey:'test-secret'});
   assert.deepStrictEqual(models,['model-a','model-b']);
   assert.strictEqual(url,'/api/evren');
   assert.strictEqual(request.method,'POST');
   assert.strictEqual(request.headers['X-Prompt-Forge-Key'],'test-secret');
 } finally { global.fetch=original; }
})().catch(function (error) { console.error(error); process.exitCode=1; });
