'use strict';
global.fetch = async function (url, options) {
  if (!String(url).startsWith('https://evren-llmapi.ssyz.org.tr/v1/') || options.headers.Authorization !== 'Bearer fake-key' || options.redirect !== 'error') throw new Error('unexpected upstream request');
  return {ok:true,status:200,json:async () => String(url).endsWith('/models') ? {data:[{id:'test-model'}]} : {choices:[{message:{content:'OK'}}]}};
};
