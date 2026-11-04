/* ==========================================================================
   Prompt Forge - UI controller.
   Wires the local engine, the API layer, the example library and history.
   No framework, no build step.
   ========================================================================== */
(function () {
  'use strict';

  var PF = window.PromptForge;
  var PFAPI = window.PromptForgeAPI;
  var EXAMPLES = window.PromptExamples || [];

  var LS_SETTINGS = 'promptforge.settings.v1';
  var LS_HISTORY = 'promptforge.history.v1';

  function $(id) { return document.getElementById(id); }

  var els = {
    engineMode: $('engineMode'), serverPill: $('serverPill'), serverDot: $('serverDot'), serverLabel: $('serverLabel'),
    settingsBtn: $('settingsBtn'), sheet: $('settingsSheet'), backdrop: $('sheetBackdrop'), sheetClose: $('sheetClose'),
    input: $('input'), scoreInputValue: $('scoreInputValue'), scoreInputFill: $('scoreInputFill'),
    diagnosis: $('diagnosis'), enhanceBtn: $('enhanceBtn'), status: $('status'),
    slotRole: $('slotRole'), slotAudience: $('slotAudience'), slotTone: $('slotTone'),
    slotLength: $('slotLength'), slotFormat: $('slotFormat'), slotContext: $('slotContext'), slotAvoid: $('slotAvoid'),
    tgExamples: $('tgExamples'), tgMethod: $('tgMethod'), tgEdge: $('tgEdge'),
    tgChecklist: $('tgChecklist'), tgOriginal: $('tgOriginal'), tgCritique: $('tgCritique'),
    output: $('output'), scoreDelta: $('scoreDelta'), metaLine: $('metaLine'),
    copyBtn: $('copyBtn'), downloadBtn: $('downloadBtn'), againBtn: $('againBtn'),
    randomBtn: $('randomBtn'), pasteBtn: $('pasteBtn'), clearBtn: $('clearBtn'), clearHistoryBtn: $('clearHistoryBtn'),
    historyList: $('historyList'), exampleGrid: $('exampleGrid'), exampleSearch: $('exampleSearch'),
    categoryChips: $('categoryChips'), exampleCount: $('exampleCount'), toasts: $('toasts'),
    apiProvider: $('apiProvider'), apiModel: $('apiModel'), apiBaseUrl: $('apiBaseUrl'), apiKey: $('apiKey'),
    keyNote: $('keyNote'), keySwitchBtn: $('keySwitchBtn'),
    apiTemp: $('apiTemp'), apiTimeout: $('apiTimeout'), apiStyleNote: $('apiStyleNote'),
    apiSave: $('apiSave'), apiTest: $('apiTest'), apiForget: $('apiForget'), apiTestResult: $('apiTestResult')
  };

  var state = {
    engine: 'hybrid',
    view: 'markdown',
    detail: 'standard',
    last: null,        /* last PF.build result */
    lastText: '',      /* what is currently displayed */
    lastApiText: '',
    busy: false,
    abort: null,
    health: null,      /* last /api/health payload */
    filter: 'All',
    query: ''
  };

  /* ------------------------------------------------------------- storage */
  function storageGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (e) { return fallback; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function defaultSettings() {
    return { engine: 'hybrid', provider: 'proxy', model: '', baseUrl: '', apiKey: '', temperature: 0.4, timeoutSec: 60, styleNote: '' };
  }
  function readSettings() {
    var stored = storageGet(LS_SETTINGS, {});
    var base = defaultSettings();
    Object.keys(base).forEach(function (k) {
      if (stored[k] !== undefined && stored[k] !== null) base[k] = stored[k];
    });
    /* the key itself is stored separately so "Forget key" is easy and explicit */
    base.apiKey = storageGet(LS_SETTINGS + '.key', '') || '';
    return base;
  }
  function writeSettings(settings) {
    var withoutKey = {};
    Object.keys(settings).forEach(function (k) { if (k !== 'apiKey') withoutKey[k] = settings[k]; });
    storageSet(LS_SETTINGS, withoutKey);
    storageSet(LS_SETTINGS + '.key', settings.apiKey || '');
  }

  /* ---------------------------------------------------------- small ui bits */
  function toast(message, kind) {
    var node = document.createElement('div');
    node.className = 'toast' + (kind ? ' toast-' + kind : '');
    node.textContent = message;
    els.toasts.appendChild(node);
    setTimeout(function () {
      node.classList.add('toast-out');
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 350);
    }, 3800);
  }
  function setStatus(message, kind) {
    els.status.textContent = message || '';
    els.status.className = 'status' + (kind ? ' status-' + kind : '');
  }
  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function slug(text) {
    return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'prompt';
  }

  /* ------------------------------------------------------------ read form */
  function readOptions() {
    return {
      detail: state.detail,
      role: els.slotRole.value.trim(),
      audience: els.slotAudience.value.trim(),
      tone: els.slotTone.value.trim(),
      length: els.slotLength.value.trim(),
      outputFormat: els.slotFormat.value.trim(),
      context: els.slotContext.value.trim(),
      avoid: els.slotAvoid.value.trim(),
      includeExamples: els.tgExamples.checked,
      includeMethod: els.tgMethod.checked,
      includeEdgeCases: els.tgEdge.checked,
      includeChecklist: els.tgChecklist.checked,
      includeOriginal: els.tgOriginal.checked,
      askBeforeAnswering: true,
      styleNote: readSettings().styleNote || ''
    };
  }

  /* ----------------------------------------------------------- live analysis */
  var analyzeTimer = null;
  function scheduleAnalyze() {
    if (analyzeTimer) clearTimeout(analyzeTimer);
    analyzeTimer = setTimeout(runAnalyze, 220);
  }
  function runAnalyze() {
    var text = els.input.value;
    if (!text.trim()) {
      setMeter(0);
      els.diagnosis.innerHTML = 'Start typing &mdash; the engine detects intent, audience, format and what is missing.';
      return;
    }
    var analysis = PF.analyze(text);
    var scored = PF.score(text);
    setMeter(scored.value);

    var parts = [];
    parts.push('<strong>' + escapeHtml(analysis.intent.label) + '</strong> <span class="muted">(' + escapeHtml(analysis.confidence || 'detected') + ')</span>');
    if (analysis.domain) parts.push('domain: ' + escapeHtml(analysis.domain.label));
    if (analysis.tech.length) parts.push('stack: ' + escapeHtml(analysis.tech.slice(0, 4).join(', ')));
    var slots = [];
    if (analysis.audience) slots.push('audience ' + analysis.audience);
    if (analysis.tone) slots.push('tone ' + analysis.tone);
    if (analysis.outputFormat) slots.push('format ' + analysis.outputFormat);
    if (analysis.quantities.length) slots.push('length rule found');
    if (slots.length) parts.push('<span class="ok">detected &rarr; ' + escapeHtml(slots.join(' \u00b7 ')) + '</span>');
    if (analysis.missing.length) {
      parts.push('<span class="warn">missing: ' + escapeHtml(analysis.missing.map(function (m) { return m.slot; }).join(', ')) + '</span>');
    } else {
      parts.push('<span class="ok">nothing important is missing</span>');
    }
    els.diagnosis.innerHTML = parts.join(' &nbsp;\u2022&nbsp; ');
  }
  function setMeter(value) {
    els.scoreInputValue.textContent = String(value);
    els.scoreInputFill.style.width = value + '%';
    els.scoreInputFill.className = 'meter-fill' + (value >= 70 ? ' is-good' : value >= 40 ? ' is-mid' : ' is-low');
  }

  /* -------------------------------------------------------------- rendering */
  function showText(text, meta) {
    state.lastText = text;
    els.output.textContent = text;
    els.output.scrollTop = 0;
    if (meta !== undefined) els.metaLine.textContent = meta;
  }
  function viewFor(result, view) {
    if (view === 'plaintext') return result.plaintext;
    if (view === 'json') return result.json;
    if (view === 'messages') return result.messages;
    return result.markdown;
  }
  function paintResult() {
    var result = state.last;
    if (!result) return;
    if (state.view !== 'markdown' && state.lastApiText) {
      /* the API returns prose markdown; JSON / plain-text / messages views are
         rebuilt from the local structure so they stay machine-readable */
      showText(viewFor(result, state.view), 'API output is markdown prose \u00b7 this ' + state.view + ' view is rebuilt from the local engine');
      return;
    }
    showText(viewFor(result, state.view));
  }
  function paintScores(result) {
    var before = result.scoreBefore.value, after = result.scoreAfter.value;
    var gain = Math.max(0, after - before);
    els.scoreDelta.hidden = false;
    els.scoreDelta.innerHTML = '<span class="delta-before">' + before + '</span>' +
      '<span class="delta-arrow">&rarr;</span>' +
      '<strong class="delta-after">' + after + '</strong>' +
      '<span class="delta-gain">+' + gain + ' clarity</span>';
  }

  /* ------------------------------------------------------------ enhancement */
  function slotSummary(options) {
    var lines = [];
    if (options.role) lines.push('- role override: ' + options.role);
    if (options.audience) lines.push('- audience: ' + options.audience);
    if (options.tone) lines.push('- tone: ' + options.tone);
    if (options.length) lines.push('- length: ' + options.length);
    if (options.outputFormat) lines.push('- required format: ' + options.outputFormat);
    if (options.context) lines.push('- background the user supplied: ' + options.context.replace(/\s+/g, ' '));
    if (options.avoid) lines.push('- must not include: ' + options.avoid);
    if (options.styleNote) lines.push('- standing style rule: ' + options.styleNote);
    return lines.length ? lines.join('\n') : '- (none supplied)';
  }

  function buildApiRequest(raw, options, localResult) {
    var mode = state.engine;
    if (mode === 'api') {
      return {
        system: PFAPI.META_MODEL_SYSTEM,
        user: [
          'Rewrite the rough request below into a structured brief.',
          '',
          PFAPI.STRUCTURE_SPEC,
          '',
          'Detail level: ' + options.detail + '.',
          'Authoritative slot values from the user (keep them exactly):',
          slotSummary(options),
          '',
          'ROUGH REQUEST (the only source of truth about the user\'s situation):',
          raw
        ].join('\n')
      };
    }
    return {
      system: PFAPI.META_MODEL_SYSTEM,
      user: [
        'Improve the DRAFT BRIEF below. Keep its section structure and its intent. Do not answer the underlying task.',
        'Make it sharper: replace vague phrases with specifics or {{placeholders}}, delete padding, make every requirement testable, and keep only guardrails that could actually fire.',
        '',
        'ROUGH REQUEST (the only source of truth about the user\'s situation):',
        raw,
        '',
        'AUTHORITATIVE USER SLOTS (never contradict these):',
        slotSummary(options),
        '',
        'DRAFT BRIEF TO IMPROVE:',
        localResult.markdown,
        '',
        PFAPI.STRUCTURE_SPEC,
        '',
        'Return the improved brief only, starting with "# Role".'
      ].join('\n')
    };
  }

  function critiqueRequest(raw, draft) {
    return {
      system: 'You are a ruthless prompt auditor. You find the weakness that would make a model produce a mediocre answer, then you fix it. You return only the corrected brief.',
      user: [
        'Audit this brief against the original request. Check for:',
        '1. Any instruction a model could quietly ignore.',
        '2. Any invented fact about the user that is not in the original request.',
        '3. Missing format, length, audience or verification rules.',
        '4. Padding, duplication or section bloat.',
        '5. Ambiguous wording where two readings give two different answers.',
        'Fix what you find and return the final brief only, starting with "# Role".',
        '',
        'ORIGINAL REQUEST:',
        raw,
        '',
        'BRIEF TO AUDIT:',
        draft
      ].join('\n')
    };
  }

  async function enhance(useApi) {
    var raw = els.input.value.trim();
    if (!raw) {
      setStatus('Type something first - even five words is enough.', 'warn');
      els.input.focus();
      return;
    }
    if (state.busy) return;

    var options = readOptions();
    var localResult = PF.build(raw, options);
    state.last = localResult;
    state.lastApiText = '';
    paintScores(localResult);
    state.view = 'markdown';
    syncTabs();
    showText(localResult.markdown, 'local engine \u00b7 ' + localResult.title.toLowerCase() + ' \u00b7 ' + localResult.markdown.length + ' characters');
    pushHistory(raw, options);

    if (!useApi || state.engine === 'local') {
      setStatus(state.engine === 'local' ? 'Done locally - nothing left this browser.' : 'Done.', 'ok');
      return;
    }

    var settings = readSettings();
    var needsKey = PFAPI.PROVIDERS[settings.provider] && PFAPI.PROVIDERS[settings.provider].needsKey;
    if (needsKey && !settings.apiKey) {
      setStatus('Saved locally. To refine with an API, add your key in API settings.', 'warn');
      toast('No API key saved for ' + PFAPI.PROVIDERS[settings.provider].label + '.', 'warn');
      return;
    }
    /* Don't fire a request the local proxy is certain to refuse. */
    if (settings.provider === 'proxy' && state.health && state.health.ok && state.health.keyConfigured === false) {
      setStatus('Done locally. The proxy has no key yet: set PROMPT_FORGE_API_KEY and restart server.py to refine with an API.', 'warn');
      return;
    }

    state.busy = true;
    els.enhanceBtn.disabled = true;
    els.enhanceBtn.querySelector('.btn-label').textContent = 'Refining\u2026';
    setStatus('Sending to ' + (settings.provider === 'proxy' ? 'local proxy' : PFAPI.PROVIDERS[settings.provider].label) + '\u2026');
    var started = Date.now();
    state.abort = new AbortController();

    try {
      var req = buildApiRequest(raw, options, localResult);
      var apiText = await PFAPI.complete({
        settings: settings, system: req.system, user: req.user,
        timeoutMs: (settings.timeoutSec || 60) * 1000, signal: state.abort.signal
      });

      if (els.tgCritique.checked) {
        els.enhanceBtn.querySelector('.btn-label').textContent = 'Auditing\u2026';
        setStatus('Running the self-critique pass\u2026');
        var audit = critiqueRequest(raw, apiText);
        apiText = await PFAPI.complete({
          settings: settings, system: audit.system, user: audit.user,
          timeoutMs: (settings.timeoutSec || 60) * 1000, signal: state.abort.signal
        });
      }

      apiText = String(apiText || '').trim();
      if (!apiText) throw new Error('The model returned an empty brief.');

      state.lastApiText = apiText;
      showText(apiText, 'refined by ' + settings.provider + ' \u00b7 ' + (settings.model || PFAPI.PROVIDERS[settings.provider].model) +
        ' \u00b7 ' + ((Date.now() - started) / 1000).toFixed(1) + 's \u00b7 ' + apiText.length + ' characters');
      var afterScore = PF.score(apiText);
      state.last.scoreAfter = afterScore;
      paintScores({ scoreBefore: localResult.scoreBefore, scoreAfter: afterScore });
      setStatus('Refined with the API. Local draft is one click away: press Re-run.', 'ok');
    } catch (error) {
      var message = error && error.message ? error.message : String(error);
      setStatus('API failed - the local draft above is still usable.', 'error');
      toast(message, 'error');
      if (window.console && console.warn) console.warn('[Prompt Forge] API refinement failed:', error);
    } finally {
      state.busy = false;
      state.abort = null;
      els.enhanceBtn.disabled = false;
      els.enhanceBtn.querySelector('.btn-label').textContent = 'Enhance prompt';
    }
  }

  /* ---------------------------------------------------------------- history */
  function pushHistory(raw, options) {
    var list = storageGet(LS_HISTORY, []);
    if (!Array.isArray(list)) list = [];
    var key = raw.trim().toLowerCase();
    list = list.filter(function (item) { return String(item.raw || '').trim().toLowerCase() !== key; });
    list.unshift({ raw: raw.trim(), options: options, at: Date.now() });
    storageSet(LS_HISTORY, list.slice(0, 25));
    renderHistory();
  }
  function renderHistory() {
    var list = storageGet(LS_HISTORY, []);
    if (!Array.isArray(list) || !list.length) {
      els.historyList.innerHTML = '<li class="muted tiny">Nothing yet.</li>';
      return;
    }
    els.historyList.innerHTML = '';
    list.slice(0, 8).forEach(function (item, index) {
      var li = document.createElement('li');
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'history-item';
      button.textContent = item.raw.length > 78 ? item.raw.slice(0, 78) + '\u2026' : item.raw;
      button.title = new Date(item.at).toLocaleString();
      button.addEventListener('click', function () {
        els.input.value = item.raw;
        applyOptions(item.options || {});
        runAnalyze();
        enhance(state.engine !== 'local');
      });
      li.appendChild(button);
      els.historyList.appendChild(li);
      if (index === 0) li.classList.add('is-new');
    });
  }
  function applyOptions(options) {
    if (options.role !== undefined) els.slotRole.value = options.role;
    if (options.audience !== undefined) els.slotAudience.value = options.audience;
    if (options.tone !== undefined) els.slotTone.value = options.tone;
    if (options.length !== undefined) els.slotLength.value = options.length;
    if (options.outputFormat !== undefined) els.slotFormat.value = options.outputFormat;
    if (options.context !== undefined) els.slotContext.value = options.context;
    if (options.avoid !== undefined) els.slotAvoid.value = options.avoid;
    if (typeof options.includeExamples === 'boolean') els.tgExamples.checked = options.includeExamples;
    if (typeof options.includeMethod === 'boolean') els.tgMethod.checked = options.includeMethod;
    if (typeof options.includeEdgeCases === 'boolean') els.tgEdge.checked = options.includeEdgeCases;
    if (typeof options.includeChecklist === 'boolean') els.tgChecklist.checked = options.includeChecklist;
    if (typeof options.includeOriginal === 'boolean') els.tgOriginal.checked = options.includeOriginal;
    if (options.detail && SECTION_KEYS[options.detail]) setDetail(options.detail);
  }
  var SECTION_KEYS = { compact: 1, standard: 1, detailed: 1, expert: 1 };

  /* ---------------------------------------------------------------- examples */
  function categories() {
    var seen = [], out = ['All'];
    EXAMPLES.forEach(function (ex) { if (seen.indexOf(ex.category) === -1) { seen.push(ex.category); out.push(ex.category); } });
    return out;
  }
  function renderChips() {
    els.categoryChips.innerHTML = '';
    categories().forEach(function (cat) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip' + (state.filter === cat ? ' is-on' : '');
      chip.textContent = cat;
      chip.addEventListener('click', function () { state.filter = cat; renderChips(); renderExamples(); });
      els.categoryChips.appendChild(chip);
    });
  }
  function renderExamples() {
    var query = state.query.toLowerCase();
    var visible = EXAMPLES.filter(function (ex) {
      var matchesFilter = state.filter === 'All' || ex.category === state.filter;
      var matchesQuery = !query ||
        ex.title.toLowerCase().indexOf(query) !== -1 ||
        ex.raw.toLowerCase().indexOf(query) !== -1 ||
        ex.category.toLowerCase().indexOf(query) !== -1 ||
        String(ex.id).indexOf(query) !== -1;
      return matchesFilter && matchesQuery;
    });

    els.exampleGrid.innerHTML = '';
    visible.forEach(function (ex) {
      var card = document.createElement('article');
      card.className = 'example-card';

      var head = document.createElement('div');
      head.className = 'example-head';
      var num = document.createElement('span');
      num.className = 'example-num';
      num.textContent = String(ex.id).padStart(2, '0');
      var cat = document.createElement('span');
      cat.className = 'example-cat';
      cat.textContent = ex.category;
      var title = document.createElement('h3');
      title.textContent = ex.title;
      head.appendChild(num); head.appendChild(cat); head.appendChild(title);

      var raw = document.createElement('p');
      raw.className = 'example-raw';
      raw.textContent = '"' + ex.raw + '"';

      var why = document.createElement('p');
      why.className = 'example-why';
      why.textContent = ex.why;

      var use = document.createElement('button');
      use.type = 'button';
      use.className = 'btn btn-tiny example-use';
      use.textContent = 'Load this example';
      use.addEventListener('click', function () { loadExample(ex); });

      card.appendChild(head); card.appendChild(raw); card.appendChild(why); card.appendChild(use);
      els.exampleGrid.appendChild(card);
    });

    els.exampleCount.textContent = 'Showing ' + visible.length + ' of ' + EXAMPLES.length + ' examples.' +
      (visible.length === 0 ? ' Clear the search or pick another category.' : '');
  }
  function loadExample(ex) {
    els.input.value = ex.raw;
    var blank = readOptions();
    applyOptions({
      role: '', audience: '', tone: '', length: '', outputFormat: '', context: '', avoid: '',
      includeExamples: blank.includeExamples, includeMethod: blank.includeMethod,
      includeEdgeCases: blank.includeEdgeCases, includeChecklist: blank.includeChecklist,
      includeOriginal: blank.includeOriginal, detail: state.detail
    });
    if (ex.preset) applyOptions(ex.preset);
    runAnalyze();
    enhance(false);
    document.getElementById('input').scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast('Example ' + ex.id + ' loaded: ' + ex.title, 'ok');
  }

  /* ---------------------------------------------------------------- settings */
  var KEY_NOTES = {
    server: 'Locked on purpose: with the local proxy the key lives in the PROMPT_FORGE_API_KEY ' +
      'environment variable on your machine, so it never reaches the browser. Set it, restart ' +
      'server.py, and this box stays empty.',
    none: 'Locked on purpose: Ollama runs on this machine and takes no key.',
    optional: 'Optional here. Local gateways such as LM Studio need none; hosted ones (Together, ' +
      'Groq, Azure) do.',
    required: 'Type and then press Save settings. It is kept in this browser\'s localStorage only.'
  };

  function syncProviderFields() {
    var id = els.apiProvider.value;
    var preset = PFAPI.PROVIDERS[id];
    if (!preset) return;
    var mode = preset.keyMode || (preset.needsKey ? 'required' : 'none');
    els.apiBaseUrl.placeholder = preset.baseUrl || '(same origin)';
    els.apiModel.placeholder = preset.model;
    els.apiKey.disabled = (mode === 'server' || mode === 'none');
    els.apiKey.placeholder = mode === 'required' ? 'Paste your key'
      : mode === 'optional' ? 'optional - paste a key for hosted gateways'
        : 'no key needed';
    els.keyNote.textContent = KEY_NOTES[mode] || '';
    /* give people an exit when the box is locked but they just want to paste a key */
    els.keySwitchBtn.hidden = !els.apiKey.disabled;
    els.apiTestResult.textContent = preset.hint;
  }

  function switchToKeyEntry() {
    var current = els.apiProvider.value;
    var target = current === 'ollama' ? 'custom' : 'openai';
    els.apiProvider.value = target;
    syncProviderFields();
    els.apiKey.disabled = false;
    els.apiKey.focus();
    toast('Switched to ' + PFAPI.PROVIDERS[target].label +
      '. Paste the key, then press Save settings.', 'ok');
  }
  function fillSettingsForm() {
    var settings = readSettings();
    els.apiProvider.value = settings.provider;
    els.apiModel.value = settings.model || '';
    els.apiBaseUrl.value = settings.baseUrl || '';
    els.apiKey.value = settings.apiKey || '';
    els.apiTemp.value = String(settings.temperature);
    els.apiTimeout.value = String(settings.timeoutSec);
    els.apiStyleNote.value = settings.styleNote || '';
    syncProviderFields();
  }
  function collectSettings() {
    return {
      engine: state.engine,
      provider: els.apiProvider.value,
      model: els.apiModel.value.trim(),
      baseUrl: els.apiBaseUrl.value.trim(),
      apiKey: els.apiKey.value.trim(),
      temperature: Math.max(0, Math.min(2, parseFloat(els.apiTemp.value) || 0.4)),
      timeoutSec: Math.max(5, Math.min(300, parseInt(els.apiTimeout.value, 10) || 60)),
      styleNote: els.apiStyleNote.value.trim()
    };
  }
  function openSheet() {
    fillSettingsForm();
    els.sheet.hidden = false;
    els.backdrop.hidden = false;
    els.sheet.classList.add('is-open');
    els.apiProvider.focus();
  }
  function closeSheet() {
    els.sheet.classList.remove('is-open');
    els.sheet.hidden = true;
    els.backdrop.hidden = true;
    els.settingsBtn.focus();
  }

  function checkServer() {
    if (location.protocol === 'file:') {
      els.serverDot.className = 'dot dot-off';
      els.serverLabel.textContent = 'file:// mode (proxy off)';
      return;
    }
    fetch('api/health', { cache: 'no-store' }).then(function (response) {
      return response.ok ? response.json() : null;
    }).then(function (data) {
      state.health = data && data.ok ? data : null;
      if (data && data.ok) {
        els.serverDot.className = 'dot dot-on';
        els.serverLabel.textContent = data.keyConfigured ? 'proxy ready \u00b7 key set' : 'proxy ready \u00b7 no key yet';
      } else {
        els.serverDot.className = 'dot dot-off';
        els.serverLabel.textContent = 'proxy offline';
      }
    }).catch(function () {
      state.health = null;
      els.serverDot.className = 'dot dot-off';
      els.serverLabel.textContent = 'proxy offline';
    });
  }

  /* ------------------------------------------------------------- clipboard */
  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall through to the legacy path */ }
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(area);
      return !!ok;
    } catch (e) { return false; }
  }
  function downloadText(text, filename) {
    try {
      var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      return true;
    } catch (e) { return false; }
  }

  /* ------------------------------------------------------------ view state */
  function syncTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
      var on = tab.getAttribute('data-view') === state.view;
      tab.classList.toggle('is-on', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function setDetail(level) {
    if (!SECTION_KEYS[level]) return;
    state.detail = level;
    Array.prototype.forEach.call(document.querySelectorAll('.seg'), function (button) {
      var on = button.getAttribute('data-detail') === level;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }
  function refreshLocalIfReady() {
    if (state.last && els.input.value.trim()) enhance(false);
  }

  /* ------------------------------------------------------------------ events */
  function bindEvents() {
    els.input.addEventListener('input', scheduleAnalyze);
    els.enhanceBtn.addEventListener('click', function () { enhance(state.engine !== 'local'); });

    document.addEventListener('keydown', function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        enhance(state.engine !== 'local');
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        els.exampleSearch.focus();
        els.exampleSearch.select();
      } else if (event.key === 'Escape' && !els.sheet.hidden) {
        closeSheet();
      }
    });

    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
      tab.addEventListener('click', function () {
        state.view = tab.getAttribute('data-view');
        syncTabs();
        paintResult();
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll('.seg'), function (button) {
      button.addEventListener('click', function () {
        setDetail(button.getAttribute('data-detail'));
        refreshLocalIfReady();
      });
    });

    [els.tgExamples, els.tgMethod, els.tgEdge, els.tgChecklist, els.tgOriginal].forEach(function (box) {
      box.addEventListener('change', refreshLocalIfReady);
    });
    [els.slotRole, els.slotAudience, els.slotTone, els.slotLength, els.slotFormat, els.slotAvoid, els.slotContext]
      .forEach(function (field) { field.addEventListener('change', refreshLocalIfReady); });

    els.randomBtn.addEventListener('click', function () {
      if (!EXAMPLES.length) return;
      loadExample(EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]);
    });
    els.pasteBtn.addEventListener('click', async function () {
      try {
        var text = await navigator.clipboard.readText();
        if (text) { els.input.value = text; runAnalyze(); toast('Pasted from clipboard.', 'ok'); }
        else toast('The clipboard is empty.', 'warn');
      } catch (e) {
        toast('The browser blocked clipboard reading. Use Ctrl+V in the box.', 'warn');
        els.input.focus();
      }
    });
    els.clearBtn.addEventListener('click', function () {
      els.input.value = '';
      state.last = null; state.lastApiText = ''; state.lastText = '';
      els.output.innerHTML = '<span class="placeholder">Your enhanced prompt appears here.</span>';
      els.metaLine.textContent = '';
      els.scoreDelta.hidden = true;
      runAnalyze();
      els.input.focus();
    });
    els.clearHistoryBtn.addEventListener('click', function () {
      storageSet(LS_HISTORY, []);
      renderHistory();
      toast('History cleared.', 'ok');
    });

    els.copyBtn.addEventListener('click', async function () {
      if (!state.lastText) { toast('Nothing to copy yet.', 'warn'); return; }
      var ok = await copyText(state.lastText);
      toast(ok ? 'Copied to the clipboard.' : 'Copy blocked by the browser - select the text and press Ctrl+C.', ok ? 'ok' : 'warn');
    });
    els.downloadBtn.addEventListener('click', function () {
      if (!state.lastText) { toast('Nothing to download yet.', 'warn'); return; }
      var extension = state.view === 'json' ? '.json' : state.view === 'messages' ? '.json' : state.view === 'plaintext' ? '.txt' : '.md';
      var name = 'prompt-' + slug((state.last && state.last.title) || 'brief') + extension;
      var ok = downloadText(state.lastText, name);
      toast(ok ? 'Saved ' + name : 'Download blocked by the browser.', ok ? 'ok' : 'warn');
    });
    els.againBtn.addEventListener('click', function () { enhance(state.engine !== 'local'); });

    els.exampleSearch.addEventListener('input', function () {
      state.query = els.exampleSearch.value.trim();
      renderExamples();
    });

    els.engineMode.addEventListener('change', function () {
      state.engine = els.engineMode.value;
      var settings = collectSettings();
      settings.engine = state.engine;
      writeSettings(settings);
      var notes = {
        local: 'Local engine only. Nothing leaves this browser.',
        hybrid: 'The local engine drafts first, then the API tightens it. Cheaper and more reliable than asking the model from scratch.',
        api: 'API only. The local engine still scores your input, but the brief comes from the model.'
      };
      toast(notes[state.engine] || 'Engine switched.', 'ok');
      if (state.engine !== 'local') checkServer();
    });

    els.settingsBtn.addEventListener('click', openSheet);
    els.sheetClose.addEventListener('click', closeSheet);
    els.backdrop.addEventListener('click', closeSheet);
    els.apiProvider.addEventListener('change', syncProviderFields);
    els.keySwitchBtn.addEventListener('click', switchToKeyEntry);
    els.apiSave.addEventListener('click', function () {
      var settings = collectSettings();
      settings.engine = state.engine;
      writeSettings(settings);
      toast('Settings saved on this device.', 'ok');
      checkServer();
    });
    els.apiForget.addEventListener('click', function () {
      var settings = collectSettings();
      settings.apiKey = '';
      writeSettings(settings);
      els.apiKey.value = '';
      toast('Key removed from this browser.', 'ok');
    });
    els.apiTest.addEventListener('click', async function () {
      var settings = collectSettings();
      els.apiTest.disabled = true;
      els.apiTestResult.textContent = 'Testing\u2026';
      try {
        var reply = await PFAPI.testConnection(settings);
        els.apiTestResult.textContent = 'Connected. Model replied: ' + String(reply).slice(0, 80);
        toast('Connection OK.', 'ok');
      } catch (error) {
        els.apiTestResult.textContent = (error && error.message) || String(error);
        toast('Connection failed - see the message in the panel.', 'error');
      } finally {
        els.apiTest.disabled = false;
      }
    });
  }

  /* -------------------------------------------------------------------- init */
  function init() {
    var settings = readSettings();
    if (settings.engine) { state.engine = settings.engine; els.engineMode.value = settings.engine; }
    bindEvents();
    renderChips();
    renderExamples();
    renderHistory();
    fillSettingsForm();
    setDetail('standard');
    syncTabs();
    runAnalyze();
    checkServer();
    setInterval(checkServer, 30000);
    window.addEventListener('beforeunload', function () {
      if (state.abort) { try { state.abort.abort(); } catch (e) { /* ignore */ } }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
