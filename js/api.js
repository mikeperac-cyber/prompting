/* ==========================================================================
   Prompt Forge - API layer.
   One entry point, several back ends. Everything is plain fetch so the page
   stays dependency-free and works straight off the file system.

   Modes
     proxy      -> same-origin /api/enhance on server.py / server.js
                   (the API key lives in a server environment variable)
     openai     -> OpenAI chat completions
     openrouter -> OpenRouter (many models, one key)
     anthropic  -> Anthropic messages
     ollama     -> Ollama's OpenAI-compatible endpoint on this machine
     custom     -> any OpenAI-compatible /chat/completions endpoint
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) { module.exports = api; }
  root.PromptForgeAPI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* keyMode decides whether the key box is editable:
       server   -> the local proxy holds the key in an env var, never the browser
       none     -> this provider takes no key
       optional -> a key may be typed, but is not required
       required -> a key must be typed before anything can work
     needsKey stays the hard gate used before sending a request. */
  var PROVIDERS = {
    proxy: {
      label: 'Local proxy server',
      baseUrl: '',
      model: 'gpt-4o-mini',
      needsKey: false,
      keyMode: 'server',
      hint: 'Run python server.py, then keep the key in PROMPT_FORGE_API_KEY.'
    },
    openai: {
      label: 'OpenAI',
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-4o-mini',
      needsKey: true,
      keyMode: 'required',
      hint: 'Keys start with sk-. Keys from platform.openai.com work here.'
    },
    openrouter: {
      label: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'openai/gpt-4o-mini',
      needsKey: true,
      keyMode: 'required',
      hint: 'One key, many models. Model ids look like anthropic/claude-3.5-sonnet.'
    },
    anthropic: {
      label: 'Anthropic',
      baseUrl: 'https://api.anthropic.com/v1',
      model: 'claude-3-5-haiku-latest',
      needsKey: true,
      keyMode: 'required',
      hint: 'Needs the anthropic-version header, which this client sends for you.'
    },
    ollama: {
      label: 'Ollama (local, no key)',
      baseUrl: 'http://localhost:11434/v1',
      model: 'llama3.1',
      needsKey: false,
      keyMode: 'none',
      hint: 'Start Ollama, then run: ollama pull llama3.1. Nothing leaves this machine.'
    },
    custom: {
      label: 'Custom OpenAI-compatible',
      baseUrl: 'http://localhost:1234/v1',
      model: 'local-model',
      needsKey: false,
      keyMode: 'optional',
      hint: 'Works with LM Studio, vLLM, llama.cpp server, Together, Groq and Azure-style gateways. Hosted gateways need a key; local ones usually do not.'
    }
  };

  var META_MODEL_SYSTEM = 'You are an elite prompt engineer. You rewrite rough user requests into structured briefs that get better answers from a language model. You never answer the user\'s underlying task yourself - you only produce the improved prompt. You output the brief and nothing else.';

  var STRUCTURE_SPEC = [
    'Use exactly these markdown sections, in this order, omitting any that genuinely do not apply:',
    '# Role',
    '# Objective',
    '# Context',
    '# Requirements',
    '# Constraints',
    '# Method',
    '# Output format',
    '# Tone and style',
    '# Reference pattern',
    '# Edge cases and guardrails',
    '# Quality bar - check before answering',
    '# If something is missing',
    'Rules for the rewrite:',
    '- Keep the user\'s intent; never answer the underlying task.',
    '- Turn every vague word into a specific, or into a {{placeholder}} the user must fill.',
    '- Add only structure and reasoning, never invented facts about the user\'s situation.',
    '- Requirements and quality checks must be verifiable, not aspirational.',
    '- No preamble, no commentary, no closing note. Start with "# Role".'
  ].join('\n');

  function trimEndSlash(url) { return String(url || '').replace(/\/+$/, ''); }

  function withDefaults(settings) {
    var id = settings && settings.provider && PROVIDERS[settings.provider] ? settings.provider : 'proxy';
    var preset = PROVIDERS[id];
    return {
      provider: id,
      baseUrl: trimEndSlash((settings && settings.baseUrl) || preset.baseUrl),
      model: (settings && settings.model) || preset.model,
      apiKey: (settings && settings.apiKey) || '',
      temperature: settings && typeof settings.temperature === 'number' ? settings.temperature : 0.4,
      timeoutMs: (settings && settings.timeoutMs) || 60000,
      maxTokens: (settings && settings.maxTokens) || 1600
    };
  }

  function friendlyError(status, bodyText, provider) {
    var message = '';
    try {
      var parsed = JSON.parse(bodyText);
      message = (parsed.error && (parsed.error.message || parsed.error)) || parsed.message || bodyText;
    } catch (e) {
      message = bodyText || ('HTTP ' + status);
    }
    if (typeof message !== 'string') message = JSON.stringify(message);
    message = message.slice(0, 400);

    var advice = '';
    if (status === 401 || status === 403) advice = ' The key was rejected or lacks access to this model.';
    else if (status === 404) advice = ' Wrong base URL or model id for this provider.';
    else if (status === 429) advice = ' Rate limited or out of credit - wait, or pick a cheaper model.';
    else if (status >= 500) advice = ' The provider is having trouble; try again or switch model.';
    if (provider === 'ollama' && /fetch failed|Failed to fetch|NetworkError/i.test(message)) {
      advice += ' Is Ollama running? Try: ollama serve';
    }
    return new Error('[' + provider + ' ' + status + '] ' + message + advice);
  }

  async function requestJson(url, options) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, options.timeoutMs || 60000);
    var externalSignal = options.signal;
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else externalSignal.addEventListener('abort', function () { controller.abort(); });
    }
    try {
      var fetchOptions = {
        method: options.method || 'POST',
        headers: options.headers || {},
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal
      };
      var response = await fetch(url, fetchOptions);
      var text = await response.text();
      if (!response.ok) throw friendlyError(response.status, text, options.label || 'api');
      try { return JSON.parse(text); }
      catch (parseError) { throw new Error('[' + (options.label || 'api') + '] Reply was not valid JSON: ' + text.slice(0, 200)); }
    } catch (error) {
      if (error && error.name === 'AbortError') {
        throw new Error('Timed out after ' + Math.round((options.timeoutMs || 60000) / 1000) + 's. Raise the timeout in API settings, or try a smaller model.');
      }
      if (error instanceof TypeError) {
        throw new Error('Could not reach ' + url + '. This is usually CORS or the service being offline. Fix: run python server.py and switch the provider to "Local proxy server".');
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  function chatCompletionPayload(model, system, user, temperature, maxTokens) {
    var payload = { model: model, temperature: temperature, messages: [] };
    if (system) payload.messages.push({ role: 'system', content: system });
    payload.messages.push({ role: 'user', content: user });
    if (maxTokens) { payload.max_tokens = maxTokens; }
    return payload;
  }

  function pickChatContent(data) {
    if (data && data.choices && data.choices.length) {
      var message = data.choices[0].message;
      if (message && typeof message.content === 'string' && message.content.trim()) return message.content.trim();
      if (message && message.content && Array.isArray(message.content)) {
        return message.content.map(function (p) { return p.text || ''; }).join('').trim();
      }
      if (typeof data.choices[0].text === 'string') return data.choices[0].text.trim();
    }
    if (data && data.content && typeof data.content === 'string') return data.content.trim();
    throw new Error('The API replied, but not in a shape this page understands: ' + JSON.stringify(data).slice(0, 200));
  }

  function pickAnthropicContent(data) {
    if (data && Array.isArray(data.content)) {
      var text = data.content.filter(function (part) { return part && part.type === 'text'; })
        .map(function (part) { return part.text; }).join('').trim();
      if (text) return text;
    }
    throw new Error('Anthropic reply had no text block: ' + JSON.stringify(data).slice(0, 200));
  }

  /* ------------------------------------------------------------- main call */
  async function complete(options) {
    var settings = withDefaults(options.settings);
    var system = options.system || '';
    var user = String(options.user || '');
    var provider = settings.provider;
    var maxTokens = options.maxTokens || settings.maxTokens;

    if (provider === 'proxy') {
      var data = await requestJson('/api/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        label: 'proxy',
        timeoutMs: settings.timeoutMs,
        signal: options.signal,
        body: {
          model: settings.model,
          system: system,
          user: user,
          temperature: settings.temperature,
          max_tokens: maxTokens
        }
      });
      if (data && data.ok === false) throw new Error(data.error || 'The local proxy reported an unknown error.');
      if (data && typeof data.content === 'string' && data.content.trim()) return data.content.trim();
      throw new Error('The proxy replied without content. Check that server.py was started with PROMPT_FORGE_API_KEY set.');
    }

    if (PROVIDERS[provider].needsKey && !settings.apiKey) {
      throw new Error('No API key saved for ' + PROVIDERS[provider].label + '. Open API settings, or switch the engine to "Local engine (offline)".');
    }

    if (provider === 'anthropic') {
      var anth = await requestJson(settings.baseUrl + '/messages', {
        method: 'POST',
        label: 'anthropic',
        timeoutMs: settings.timeoutMs,
        signal: options.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': settings.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: {
          model: settings.model,
          max_tokens: maxTokens,
          temperature: settings.temperature,
          system: system,
          messages: [{ role: 'user', content: user }]
        }
      });
      return pickAnthropicContent(anth);
    }

    var headers = { 'Content-Type': 'application/json' };
    if (settings.apiKey) headers.Authorization = 'Bearer ' + settings.apiKey;
    if (provider === 'ollama' && !settings.apiKey) headers.Authorization = 'Bearer ollama';
    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = root && root.location ? root.location.origin : 'https://promptforge.local';
      headers['X-Title'] = 'Prompt Forge';
    }

    var reply = await requestJson(settings.baseUrl + '/chat/completions', {
      method: 'POST',
      label: provider,
      timeoutMs: settings.timeoutMs,
      signal: options.signal,
      headers: headers,
      body: chatCompletionPayload(settings.model, system, user, settings.temperature, maxTokens)
    });
    return pickChatContent(reply);
  }

  async function testConnection(settings) {
    return complete({
      settings: settings,
      system: 'Reply with exactly the two letters OK and nothing else.',
      user: 'Connection test. Reply with exactly: OK',
      maxTokens: 20
    });
  }

  return {
    PROVIDERS: PROVIDERS,
    META_MODEL_SYSTEM: META_MODEL_SYSTEM,
    STRUCTURE_SPEC: STRUCTURE_SPEC,
    complete: complete,
    testConnection: testConnection,
    withDefaults: withDefaults
  };
});
