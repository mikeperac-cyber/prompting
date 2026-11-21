'use strict';
const assert = require('assert'), fs = require('fs');
const html = fs.readFileSync('index.html','utf8'), app = fs.readFileSync('js/app.js','utf8');
assert(/<textarea[^>]*id="output"/.test(html), 'output should be an editable textarea');
assert(/id="visualMode"/.test(html), 'visual selection missing');
assert(/addEventListener\('input'/.test(app) && /editedViews/.test(app), 'edits must be retained per view');
assert(/selected provider/i.test(html), 'provider disclosure missing');
console.log('editor contract checks passed');
