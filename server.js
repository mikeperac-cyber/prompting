/* ==========================================================================
   Prompt Forge - local server (Node edition, zero dependencies).
   Same contract as server.py: serves the page and proxies POST /api/enhance.

   Usage
     node server.js
     $env:PROMPT_FORGE_API_KEY="sk-..."; node server.js        (PowerShell)
     PROMPT_FORGE_API_KEY=sk-... node server.js                 (bash)
   ========================================================================== */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const HERE = __dirname;
const HOST = process.env.PROMPT_FORGE_HOST || '127.0.0.1';
const PORT = parseInt(process.env.PROMPT_FORGE_PORT || '8765', 10);
const UPSTREAM_BASE = (process.env.PROMPT_FORGE_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
const DEFAULT_MODEL = process.env.PROMPT_FORGE_MODEL || 'gpt-4o-mini';
const TIMEOUT_MS = parseInt(process.env.PROMPT_FORGE_TIMEOUT || '90000', 10);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.ico': 'image/x-icon'
};

function apiKey() {
  return process.env.PROMPT_FORGE_API_KEY || process.env.OPENAI_API_KEY || '';
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise(function (resolve, reject) {
    const max = limit || 1500000;
    let size = 0;
    const chunks = [];
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > max) {
        reject(new Error('Request body too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () { resolve(Buffer.concat(chunks).toString('utf8')); });
    req.on('error', reject);
  });
}

function resolveStatic(rawPath) {
  let pathname = decodeURIComponent(url.parse(rawPath).pathname || '/');
  if (pathname === '/') pathname = '/index.html';
  const target = path.normalize(path.join(HERE, pathname));
  if (target !== HERE && !target.startsWith(HERE + path.sep)) return null;
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) return null;
  return target;
}

function serveStatic(req, res, rawPath) {
  const target = resolveStatic(rawPath);
  if (!target) return sendJson(res, 404, { ok: false, error: 'Not found: ' + rawPath });
  fs.readFile(target, function (error, data) {
    if (error) return sendJson(res, 500, { ok: false, error: 'Could not read file: ' + error.message });
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

async function handleEnhance(req, res) {
  let payload;
  try {
    payload = JSON.parse((await readBody(req)) || '{}');
  } catch (error) {
    return sendJson(res, 400, { ok: false, error: 'Invalid JSON body: ' + error.message });
  }
  const userPrompt = String(payload.user || '').trim();
  if (!userPrompt) return sendJson(res, 400, { ok: false, error: "Missing 'user' message." });

  const key = apiKey();
  if (!key) {
    return sendJson(res, 503, {
      ok: false,
      error: 'No API key on the server. Set PROMPT_FORGE_API_KEY and restart, or choose Ollama in API settings.'
    });
  }

  const model = String(payload.model || DEFAULT_MODEL);
  const messages = [];
  if (String(payload.system || '').trim()) messages.push({ role: 'system', content: String(payload.system) });
  messages.push({ role: 'user', content: userPrompt });

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);
  try {
    const upstream = await fetch(UPSTREAM_BASE + '/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key, Accept: 'application/json' },
      body: JSON.stringify({
        model: model,
        messages: messages,
        temperature: typeof payload.temperature === 'number' ? payload.temperature : 0.4,
        max_tokens: payload.max_tokens || 1600
      })
    });
    const text = await upstream.text();
    if (!upstream.ok) {
      return sendJson(res, 502, { ok: false, error: 'Upstream returned HTTP ' + upstream.status + ': ' + text.slice(0, 600) });
    }
    let data;
    try { data = JSON.parse(text); }
    catch (parseError) { return sendJson(res, 502, { ok: false, error: 'Upstream replied with non-JSON text: ' + text.slice(0, 300) }); }

    let content = '';
    const choice = data.choices && data.choices[0];
    if (choice) {
      content = choice.message && choice.message.content;
      if (Array.isArray(content)) content = content.map(function (part) { return part.text || ''; }).join('');
      if (!content) content = choice.text || '';
    }
    if (!content) return sendJson(res, 502, { ok: false, error: 'Upstream reply had no text: ' + text.slice(0, 300) });

    return sendJson(res, 200, { ok: true, content: String(content).trim(), model: data.model || model, usage: data.usage || {} });
  } catch (error) {
    if (error && error.name === 'AbortError') {
      return sendJson(res, 504, { ok: false, error: 'Upstream timed out after ' + Math.round(TIMEOUT_MS / 1000) + 's.' });
    }
    return sendJson(res, 502, { ok: false, error: 'Proxy failure: ' + (error && error.message ? error.message : String(error)) });
  } finally {
    clearTimeout(timer);
  }
}

const server = http.createServer(function (req, res) {
  const pathname = url.parse(req.url).pathname || '/';

  if (pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true, service: 'prompt-forge', keyConfigured: Boolean(apiKey()),
      upstream: UPSTREAM_BASE, defaultModel: DEFAULT_MODEL
    });
  }
  if (pathname === '/api/enhance') {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Use POST for /api/enhance.' });
    handleEnhance(req, res);
    return;
  }
  if (pathname.startsWith('/api/')) return sendJson(res, 404, { ok: false, error: 'Unknown endpoint.' });
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
  serveStatic(req, res, req.url);
});

let attemptPort = PORT;

server.listen(attemptPort, HOST, function onListening() {
  const line = '-'.repeat(64);
  console.log(line);
  console.log('  Prompt Forge (node)');
  console.log('  page    : http://' + HOST + ':' + server.address().port);
  console.log('  proxy   : POST /api/enhance -> ' + UPSTREAM_BASE + '/chat/completions');
  console.log('  model   : ' + DEFAULT_MODEL);
  console.log('  key     : ' + (apiKey() ? 'key loaded' : 'NO KEY - API mode falls back to the local engine'));
  if (server.address().port !== PORT) {
    console.log('  NOTE    : port ' + PORT + ' was busy, using ' + server.address().port + ' instead');
  }
  console.log('  Ctrl+C to stop');
  console.log(line);
});

server.on('error', function (error) {
  if (error && error.code === 'EADDRINUSE' && attemptPort < PORT + 10) {
    attemptPort += 1;          /* another program owns it - move along and say so */
    server.listen(attemptPort, HOST);
    return;
  }
  if (error && error.code === 'EADDRINUSE') {
    console.error('Ports ' + PORT + '-' + (PORT + 10) + ' are all busy. Pick one:');
    console.error('  PowerShell:  $env:PROMPT_FORGE_PORT=8899; node server.js');
    console.error('  bash:        PROMPT_FORGE_PORT=8899 node server.js');
    process.exit(1);
  }
  throw error;
});
