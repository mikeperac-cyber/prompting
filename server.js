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

/* Simple in-memory rate limiter for API endpoints.
   Configurable via PROMPT_FORGE_RATE_MAX (default 60) and
   PROMPT_FORGE_RATE_WINDOW (ms, default 60000). Set max to 0 to disable. */
const RATE_MAX = parseInt(process.env.PROMPT_FORGE_RATE_MAX || '60', 10);
const RATE_WINDOW = parseInt(process.env.PROMPT_FORGE_RATE_WINDOW || '60000', 10);
const requestCounts = Object.create(null);
let lastRatePrune = 0;

function checkRateLimit(req, res) {
  if (RATE_MAX <= 0) return true;
  const ip = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let record = requestCounts[ip];
  if (!record || now > record.resetTime) {
    record = { count: 0, resetTime: now + RATE_WINDOW };
    requestCounts[ip] = record;
  }
  record.count += 1;
  /* Drop expired windows at most once per rate window, so a long-lived server
     does not hold one entry per distinct client forever. */
  if (RATE_WINDOW > 0 && now - lastRatePrune >= RATE_WINDOW) {
    lastRatePrune = now;
    for (const key of Object.keys(requestCounts)) {
      if (now > requestCounts[key].resetTime) delete requestCounts[key];
    }
  }
  if (record.count > RATE_MAX) {
    const retryAfter = Math.ceil((record.resetTime - now) / 1000);
    res.setHeader('Retry-After', String(retryAfter));
    sendJson(res, 429, { ok: false, error: 'Too many requests. Try again in ' + retryAfter + 's.' });
    return false;
  }
  return true;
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

/* Coercion mirrors server.py's coerce_float/coerce_int so both servers accept
   exactly the same inputs instead of one raising where the other answers. */
function temperatureOf(payload) {
  return typeof payload.temperature === 'number' ? payload.temperature : 0.4;
}
function maxTokensOf(payload) {
  return Number.isInteger(payload.max_tokens) && payload.max_tokens > 0 ? payload.max_tokens : 1600;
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

/* Pathname of a request target, parsed with the WHATWG URL API instead of the
   deprecated url.parse() (DEP0169 flags it as having security-relevant
   parsing differences). It never throws on any target an HTTP client can
   send, so no try/catch is needed. */
function requestPathname(rawPath) {
  try {
    return new URL(rawPath, 'http://localhost').pathname || '/';
  } catch (error) {
    return '/';
  }
}

/* Mirrors server.py's BAD_PERCENT_ESCAPE: a '%' not followed by two hex
   digits. The WHATWG parser preserves such escapes verbatim in pathname. */
const BAD_PERCENT_ESCAPE = /%(?![0-9A-Fa-f]{2})/;

function resolveStatic(rawPath) {
  let pathname;
  try {
    pathname = decodeURIComponent(requestPathname(rawPath));
  } catch (error) {
    /* A malformed percent-escape ("GET /%") must answer 400, never throw out
       of the request handler - an uncaught URIError here exits the process. */
    return { badRequest: true };
  }
  if (pathname === '/') pathname = '/index.html';
  const target = path.normalize(path.join(HERE, pathname));
  if (target !== HERE && !target.startsWith(HERE + path.sep)) return null;
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) return null;
  return target;
}

function serveStatic(req, res, rawPath) {
  const target = resolveStatic(rawPath);
  if (target && target.badRequest) {
    return sendJson(res, 400, { ok: false, error: 'Malformed URL encoding.' });
  }
  if (!target) return sendJson(res, 404, { ok: false, error: 'Not found: ' + rawPath });
  fs.readFile(target, function (error, data) {
    if (error) return sendJson(res, 500, { ok: false, error: 'Could not read file: ' + error.message });
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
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
        temperature: temperatureOf(payload),
        max_tokens: maxTokensOf(payload)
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

async function handleEvren(req, res) {
  const port = server.address().port;
  const host = String(req.headers.host || '').toLowerCase();
  const allowed = ['localhost:' + port, '127.0.0.1:' + port, '[::1]:' + port];
  const remote = req.socket.remoteAddress;
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote) || !allowed.includes(host) || String(req.headers.origin || '').toLowerCase() !== 'http://' + host) return sendJson(res, 403, {ok:false, error:'Evren proxy is available only to this local page.'});
  if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) return sendJson(res, 415, {ok:false, error:'Expected JSON.'});
  const key = String(req.headers['x-prompt-forge-key'] || '');
  if (!key || key.length > 8192 || /[\r\n]/.test(key)) return sendJson(res, 400, {ok:false, error:'Enter a valid Evren API key.'});
  let payload, suffix, options;
  try {
    payload = JSON.parse((await readBody(req)) || '{}');
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error();
    if (payload.action === 'models') { suffix = '/models'; options = {method:'GET'}; }
    else if (payload.action === 'chat' && String(payload.model || '').trim() && String(payload.user || '').trim()) {
      suffix = '/chat/completions';
      const messages = [];
      if (payload.system) messages.push({role:'system', content:String(payload.system)});
      messages.push({role:'user', content:String(payload.user)});
      options = {method:'POST', body:JSON.stringify({model:String(payload.model), messages:messages, temperature:temperatureOf(payload), max_tokens:maxTokensOf(payload)})};
    } else throw new Error();
  } catch (e) { return sendJson(res, 400, {ok:false, error:'Invalid Evren request.'}); }
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);
  try {
    options.headers = {Authorization:'Bearer ' + key, 'Content-Type':'application/json', Accept:'application/json'};
    options.signal = controller.signal; options.redirect = 'error';
    const upstream = await fetch('https://evren-llmapi.ssyz.org.tr/v1' + suffix, options);
    if (!upstream.ok) return sendJson(res, upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502, {ok:false, error:'Evren returned HTTP ' + upstream.status + '. Check the key, model, and service access.'});
    const data = await upstream.json();
    if (payload.action === 'models' && Array.isArray(data.data)) return sendJson(res, 200, {data:data.data.filter(item => item && typeof item.id === 'string').map(item => ({id:item.id}))});
    const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error();
    return sendJson(res, 200, {choices:[{message:{content:content}}]});
  } catch (e) { return sendJson(res, 502, {ok:false, error:'Could not reach Evren or read its response.'}); }
  finally { clearTimeout(timer); }
}

const server = http.createServer(function (req, res) {
  const pathname = requestPathname(req.url);

  /* A percent escape that is not two hex digits is a malformed request
     target. Answer 400 before any routing - server.py applies the identical
     check to the identical path portion so the two servers stay in step. */
  if (BAD_PERCENT_ESCAPE.test(pathname)) {
    return readBody(req).then(
      function () { return sendJson(res, 400, { ok: false, error: 'Malformed URL encoding.' }); },
      function () { return sendJson(res, 400, { ok: false, error: 'Malformed URL encoding.' }); }
    );
  }

  if (pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      service: 'prompt-forge',
      version: '1.0.0',
      keyConfigured: Boolean(apiKey()),
      upstream: UPSTREAM_BASE,
      defaultModel: DEFAULT_MODEL,
      uptime: process.uptime(),
      memory: (function () {
        /* One snapshot: process.memoryUsage() walks every memory pool, so
           calling it three times does the work three times. */
        const usage = process.memoryUsage();
        return { rss: usage.rss, heapUsed: usage.heapUsed, heapTotal: usage.heapTotal };
      })(),
      timestamp: new Date().toISOString()
    });
  }
  if (pathname === '/api/evren') {
    if (req.method !== 'POST') return sendJson(res, 405, {ok:false, error:'Use POST for /api/evren.'});
    if (!checkRateLimit(req, res)) return;
    handleEvren(req, res);
    return;
  }
  if (pathname === '/api/enhance') {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Use POST for /api/enhance.' });
    if (!checkRateLimit(req, res)) return;
    handleEnhance(req, res);
    return;
  }
  if (pathname.startsWith('/api/')) {
    /* Drain the request body before answering, otherwise a client still
       sending bytes can see a connection reset instead of this 404. */
    return readBody(req).then(
      function () { return sendJson(res, 404, { ok: false, error: 'Unknown endpoint.' }); },
      function () { return sendJson(res, 404, { ok: false, error: 'Unknown endpoint.' }); }
    );
  }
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
