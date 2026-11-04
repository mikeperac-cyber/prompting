/* ==========================================================================
   Prompt Forge - checklist evaluation.
   A deterministic rubric over a prompt, independent of the generator, so it
   can grade the rough input AND the produced prompt with the same yardstick.
   14 weighted criteria in 4 clusters; points always sum to 100 before
   penalties. No regex here is unbounded or backtracking-prone.
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) { module.exports = api; }
  root.PromptChecklist = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';

  var CLUSTERS = {
    objective: { id: 'objective', label: 'Objective', blurb: 'Is the ask unambiguous and is success defined?' },
    grounding: { id: 'grounding', label: 'Grounding', blurb: 'Does the model have the facts it needs?' },
    format: { id: 'format', label: 'Format', blurb: 'Is the shape of the answer pinned down?' },
    reliability: { id: 'reliability', label: 'Reliability', blurb: 'What stops it going wrong silently?' }
  };

  function lc(text) { return String(text == null ? '' : text).toLowerCase(); }
  function has(re, text) { return re.test(text); }
  function count(re, text) {
    var hits = String(text).match(re);
    return hits ? hits.length : 0;
  }
  function clip(text, max) {
    var s = String(text).replace(/\s+/g, ' ').trim();
    return s.length > max ? s.slice(0, max - 1) + '\u2026' : s;
  }

  /* "email" and "message" are verbs in the requests people actually write, so
     they belong here even though they are also nouns. */
  var VERB_RE = /\b(write|draft|create|build|make|fix|debug|review|refactor|explain|teach|summar(?:ise|ize|y)|condense|translat\w*|analys\w*|analyz\w*|compare|evaluate|decide|choose|plan|improve|rewrite|polish|generate|list|design|check|find|extract|convert|name|turn|help|give|produce|prepare|outline|recommend|identify|score|email|message|notify|compose|advise|request|propose|reply|respond)\b/g;
  var VAGUE = ['stuff', 'things', 'some', 'a few', 'etc', 'good', 'nice', 'better', 'interesting',
    'various', 'several', 'appropriate', 'relevant', 'quick', 'simple', 'easy', 'professional',
    'engaging', 'effective', 'modern', 'clean', 'about it', 'and so on'];

  /* Dangling references: text that points at material which is not present.
     Cheap, high-value check - it is the most common cause of a bad answer
     when a prompt is pasted into a fresh chat. Two distinct severities:
     pointing at a file or a past conversation is always broken, because the
     model can open neither; pointing "below" is only broken when nothing
     actually follows, so that one is conditional on material being absent. */
  var DANGLING = [
    { re: /\bthis (?:file|code|text|doc|document|data|csv|spreadsheet|script|function|error|screenshot|image)\b/g, label: 'refers to "this <thing>" with nothing attached' },
    { re: /\b(?:attached|enclosed)\b|\bin the (?:file|attachment|image)\b/g, label: 'assumes the model can open an attachment' },
    { re: /\bas (?:we|i) (?:discussed|said|mentioned|talked about)\b/g, label: 'relies on a conversation this chat does not have' },
    { re: /\bits (?:name|title|author|date|version)\b/g, label: 'assumes the model can see metadata' },
    { re: /\b(?:above|below)\b/g, label: 'points at material that is not in the prompt', onlyWithoutMaterial: true }
  ];

  function hasMaterial(text) {
    return /```/.test(text) || /\|.*\|/.test(text) || /"[^"]{20,}"/.test(text) ||
      /(^|[\n.])\s*(?:source|input|text|data|transcript|report|excerpt)\s*:/i.test(text) ||
      String(text).trim().split(/\s+/).length > 200;
  }

  /* ------------------------------------------------------------------ rubric
     Every criterion returns points between 0 and its weight, plus a short
     piece of evidence quoted from the prompt so the verdict is checkable
     rather than asserted. */
  var CRITERIA = [
    {
      id: 'ask', cluster: 'objective', label: 'One clear action', weight: 12,
      why: 'A model can satisfy a verb and an object; it cannot infer a task from a topic. "Reports" is a noun with no instruction attached to it.',
      fix: 'Open with a single imperative verb and its object: "Rewrite the three bullets below as...".',
      test: function (text, lower, ctx) {
        var verbs = count(VERB_RE, lower);
        var words = ctx.words;
        if (!verbs) {
          return { points: 0, evidence: words ? 'no action verb found in ' + words + ' words' : 'nothing to grade' };
        }
        if (words < 7) {
          return { points: 6, evidence: 'verb present but the ask is only ' + words + ' words long' };
        }
        return { points: 12, evidence: 'action verb present (' + words + ' words)' };
      }
    },
    {
      id: 'focus', cluster: 'objective', label: 'One dominant ask', weight: 8,
      why: 'Bundling five tasks into one prompt makes the model average them. Quality drops on each sub-task and nothing is done properly.',
      fix: 'Split the request, or number the parts and state the order and output for each.',
      test: function (text, lower, ctx) {
        var verbs = count(VERB_RE, lower);
        if (!verbs) return { points: 0, evidence: 'no discrete ask detected' };
        /* Several imperatives are only a problem when they are undifferentiated.
           A brief with labelled sections and numbered parts is decomposition,
           not clutter, so structure changes the reading of the verb count. */
        var enumerated = /(^|\n)\s*(?:\d+[.)]|[-*\u2022])\s+/.test(text) ||
          /(^|\n)\s*[A-Z][A-Z &/().-]{3,}\s*[:\n]/.test(text) ||
          /\b(?:step\s*\d|part\s*\d|phase\s*\d)\b/.test(lower);
        if (verbs <= 2) return { points: 8, evidence: verbs + ' action verb' + (verbs > 1 ? 's' : '') + ', focused' };
        if (enumerated && verbs <= 12) {
          return { points: 8, evidence: verbs + ' instructions, split into separate labelled parts' };
        }
        if (enumerated) return { points: 5, evidence: verbs + ' instructions across many sections - check none conflict' };
        if (verbs <= 4) return { points: 4, evidence: verbs + ' separate asks competing in one prompt' };
        return { points: 1, evidence: verbs + ' separate asks bundled together with no structure' };
      }
    },
    {
      id: 'outcome', cluster: 'objective', label: 'Success is defined', weight: 10,
      why: 'Without a stated finish line the model stops wherever it likes. A criterion you can test is the difference between an answer and a usable answer.',
      fix: 'Add a done-when line: what must be true, or what the result has to survive, before you accept it.',
      test: function (text, lower) {
        if (has(/(acceptance|criteria|success|definition of done|done when|works? when|so that|in order to|must (?:include|contain|pass|survive|compile|handle)|goal is|target:|quality (?:bar|checklist|standard)|before (?:this is )?(?:accepted|shipped))/, lower)) {
          return { points: 10, evidence: 'explicit success condition present' };
        }
        if (has(/(make sure|ensure|should (?:be|include|cover)|no errors|correct)/, lower)) {
          return { points: 5, evidence: 'soft quality hint but nothing testable' };
        }
        return { points: 0, evidence: 'no statement of what a good result looks like' };
      }
    },
    {
      id: 'context', cluster: 'grounding', label: 'Background supplied', weight: 10,
      why: 'Models fill gaps with the statistically average case. Your situation is not the average case, so unstated context becomes a plausible fabrication.',
      fix: 'State the three facts that change the answer: constraints, current state, and who is affected.',
      test: function (text, lower) {
        var signals = 0;
        if (has(/\b(because|since|given that|the situation|currently|background|context)\b/, lower)) signals++;
        if (has(/\b(my|our|we|i) \w/, lower)) signals++;
        if (has(/\b(team|company|client|customer|product|app|project|codebase|stack|deadline|budget|manager|boss|audience|users?)\b/, lower)) signals++;
        if (has(/\b(v\d|python|node|react|excel|sql|aws|docker|notion|figma|office|shopify|salesforce|\.py|\.js|\.csv|\.xlsx)\b/i, lower)) signals++;
        if (signals >= 3) return { points: 10, evidence: signals + ' separate context signals' };
        if (signals === 2) return { points: 6, evidence: signals + ' context signals, gaps remain' };
        if (signals === 1) return { points: 3, evidence: 'one thin context signal' };
        return { points: 0, evidence: 'no situation, constraints or current state given' };
      }
    },
    {
      id: 'inputs', cluster: 'grounding', label: 'Source material present', weight: 8,
      why: 'A prompt that points at material it does not include gets answered from imagination. This is the top cause of confident nonsense in a fresh chat.',
      fix: 'Paste the actual text, data or error output inside the prompt, delimited with quotes or fences.',
      test: function (text, lower, ctx) {
        var hasQuote = /"[^"]{20,}"|'[^']{20,}'/.test(text);
        var hasFence = /```|<\//.test(text);
        var hasUrl = /https?:\/\//.test(text);
        var hasFile = /\.[a-z0-9]{2,4}\b/i.test(text);
        var hasData = /[\{\[]/.test(text) && /[\}\]]/.test(text);
        var hasTable = /\|.*\|/.test(text);
        /* A reserved slot for the material counts as handled: {{PASTE_CSV}} or a
           labelled SOURCE section is the correct technique when the data is not
           in hand yet, so it must not score the same as ignoring inputs. */
        var hasSlot = /\{\{[^}]{2,40}\}\}/.test(text) ||
          /(^|\n)\s*(source|input|text|data|material|transcript|context below)\s*[:>]/i.test(text);
        if (hasFence || hasTable || (hasData && ctx.words > 120)) {
          return { points: 8, evidence: 'material is embedded in the prompt' };
        }
        if (hasQuote) return { points: 7, evidence: 'quoted source material included' };
        if (ctx.words > 260) return { points: 6, evidence: 'long prompt, source appears to be included' };
        if (hasSlot) return { points: 5, evidence: 'a labelled slot reserves the place for source material' };
        if (hasUrl || hasFile) return { points: 3, evidence: 'points at a file or link the model cannot open' };
        return { points: 0, evidence: 'no source material attached, quoted, or reserved' };
      }
    },
    {
      id: 'audience', cluster: 'grounding', label: 'Audience named', weight: 5,
      why: 'Reading level, vocabulary and what can be assumed all follow from who reads the result. Left unset, the model pitches at a generic adult.',
      fix: 'Name the reader and what they already know: "for a CFO who knows the budget but not the tech".',
      test: function (text, lower) {
        if (has(/(audience|reader|for (?:my|our|the|a|an|his|her|their|new|busy)|beginner|expert|student|executive|ceo|cto|cfo|manager|recruiter|client|customer|team|class|five[- ]year|8th[- ]grade|technical|non[- ]technical)/, lower)) {
          return { points: 5, evidence: 'reader identified' };
        }
        return { points: 0, evidence: 'nobody is named as the reader or user' };
      }
    },
    {
      id: 'unknowns', cluster: 'grounding', label: 'Gaps handled explicitly', weight: 7,
      why: 'A model would rather invent than stall. Unless you license it to say "unknown" or ask, every gap becomes a fabrication delivered with confidence.',
      fix: 'Add a policy line: "If a value is missing, write {{MISSING}} and list your assumptions at the end."',
      test: function (text, lower) {
        if (has(/(\{\{|placeholder|ask me|clarif\w*|if (?:any|there is|information is) missing|missing:|state your assumptions|list assumptions|say (?:i do not know|unknown)|do not guess|never invent|invent|assumptions)/, lower)) {
          return { points: 7, evidence: 'an explicit rule for missing information exists' };
        }
        if (has(/(assume|if needed|where unknown|optional)/, lower)) {
          return { points: 3, evidence: 'partial guidance, no fallback for hard gaps' };
        }
        return { points: 0, evidence: 'nothing stops the model inventing the missing pieces' };
      }
    },
    {
      id: 'structure', cluster: 'format', label: 'Output shape pinned', weight: 10,
      why: 'Format is the cheapest quality lever there is. Naming the structure removes an entire class of rework, and it is checkable in one glance.',
      fix: 'Declare the container and its parts: table with these columns, JSON with this schema, email with subject plus 3 short paragraphs.',
      test: function (text, lower) {
        if (has(/(json|schema|csv|yaml|markdown table|table with|columns?:|fields?:|key[- ]value|bullet(?:s| points)?|numbered|outline|subject line|email|memo|diff|front[- ]matter|headings?:|sections?:)/, lower)) {
          return { points: 10, evidence: 'output container named' };
        }
        if (has(/(format|list|steps|summary|paragraphs?|version|variants?)/, lower)) {
          return { points: 5, evidence: 'loose format hint, structure undefined' };
        }
        return { points: 0, evidence: 'no output format specified' };
      }
    },
    {
      id: 'length', cluster: 'format', label: 'Length bounded', weight: 6,
      why: 'Length is the axis models overshoot on most. A number is auditable; "short" is not, and every model reads it differently.',
      fix: 'Put a number on it: 120 words, 5 bullets of one line each, 3 options maximum.',
      test: function (text, lower) {
        if (has(/\d{1,4}\s*(words?|bullets?|items|points|paragraphs?|pages?|examples?|ideas|options|versions?|lines|steps|sources?|sentences?|characters?|rows?|columns?)/, lower)) {
          return { points: 6, evidence: 'numeric length bound present' };
        }
        if (has(/(no more than|at most|under |max(?:imum)?|one (?:line|paragraph|sentence)|short|concise|brief|single)/, lower)) {
          return { points: 3, evidence: 'bounded, but with a word instead of a number' };
        }
        return { points: 0, evidence: 'no limit on how long the answer may run' };
      }
    },
    {
      id: 'tone', cluster: 'format', label: 'Voice specified', weight: 4,
      why: 'Register is where drafts most often need a second pass. Naming it up front is cheaper than rewriting the whole piece afterwards.',
      fix: 'Give one register word plus one thing it must not sound like: "plain and direct, not salesy".',
      test: function (text, lower) {
        if (has(/(tone|voice|register|style:|professional|formal|casual|friendly|warm|direct|dry|playful|persuasive|academic|clinical|confident|plain (?:english|language)|empathetic|assertive|conversational|concise|terse|sparse|measured|diplomatic|blunt|upbeat|calm|restrained|neutral)/, lower)) {
          return { points: 4, evidence: 'voice or register stated' };
        }
        return { points: 0, evidence: 'no voice specified' };
      }
    },
    {
      id: 'example', cluster: 'format', label: 'Example provided', weight: 4,
      why: 'One worked example does more than a paragraph of description, because the model imitates structure and style directly instead of guessing them.',
      fix: 'Add one short input-to-output pair, even a rough one, and say "match this pattern".',
      test: function (text, lower) {
        if (has(/(example|e\.g\.|for instance|such as|like this|sample|follow this|match this|same pattern|template:|pattern:)/, lower)) {
          return { points: 4, evidence: 'an example or pattern to imitate is given' };
        }
        return { points: 0, evidence: 'no example to anchor the expected result' };
      }
    },
    {
      id: 'constraints', cluster: 'reliability', label: 'Limits and exclusions', weight: 6,
      why: 'Telling the model what to leave out prevents the expensive mistakes: invented numbers, unsupported claims, scope creep into files you did not touch.',
      fix: 'Write the exclusions you actually care about: do not change public APIs, no invented statistics, no marketing language.',
      test: function (text, lower) {
        var n = 0;
        if (has(/(must not|do not|don't|never|avoid|without|exclude|no \w+|only|keep|stay|limit|refrain|nevertheless)/, lower)) n++;
        if (has(/(must|should|required|mandatory|always|stick to|adhere|respect)/, lower)) n++;
        if (has(/(instead of|rather than|not \w+ (?:or|and) \w+)/, lower)) n++;
        if (n >= 2) return { points: 6, evidence: 'both inclusions and exclusions stated' };
        if (n === 1) return { points: 3, evidence: 'some limits stated, one-sided' };
        return { points: 0, evidence: 'nothing is ruled in or out' };
      }
    },
    {
      id: 'verify', cluster: 'reliability', label: 'Self-check requested', weight: 6,
      why: 'A verification pass catches the errors that cost real time: broken code paths, arithmetic slips, missed requirements. It is cheap to ask for.',
      fix: 'Require a check before the answer: "verify every figure against the source, then list what you could not verify."',
      test: function (text, lower) {
        if (has(/(verify|validat\w*|check (?:your|each|every|against)|test (?:it|each|your)|double[- ]check|prove|confirm|re-?read|sanity[- ]check|quality checklist|before answering|before you (?:answer|reply)|run the)/, lower)) {
          return { points: 6, evidence: 'a verification step is required' };
        }
        if (has(/(careful|accurate|correct|precise|exact)/, lower)) {
          return { points: 2, evidence: 'accuracy requested, but no mechanism to check it' };
        }
        return { points: 0, evidence: 'no instruction to check the work' };
      }
    },
    {
      id: 'steps', cluster: 'reliability', label: 'Work decomposed', weight: 4,
      why: 'Sequencing the steps lowers the chance of a skipped stage, and it makes a wrong answer traceable to the step that caused it.',
      fix: 'For anything multi-part, list the stages in order and say what each one must produce.',
      test: function (text, lower) {
        if (has(/(step[- ]by[- ]step|first[, :]|then|next,|finally|stage|phase|sequence|workflow|process:|break (?:it |this )?down|ordered|in this order|approach:|method:)/, lower)) {
          return { points: 4, evidence: 'the work is sequenced' };
        }
        if (has(/(how to|way to|guide|framework)/, lower)) {
          return { points: 2, evidence: 'process implied, not ordered' };
        }
        return { points: 0, evidence: 'no ordering or staging for multi-part work' };
      }
    }
  ];

  /* --------------------------------------------------------------- penalties */
  function vagueHits(lower) {
    var found = [];
    VAGUE.forEach(function (word) {
      var re = new RegExp('(^|[^a-z])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)');
      if (re.test(lower) && found.indexOf(word) === -1) found.push(word);
    });
    return found;
  }
  function danglingHits(text) {
    var found = [];
    var material = hasMaterial(text);
    DANGLING.forEach(function (entry) {
      if (entry.onlyWithoutMaterial && material) return;
      var re = new RegExp(entry.re.source, 'i');
      var m = String(text).match(re);
      if (m && found.indexOf(entry.label) === -1) found.push(m[0].toLowerCase() + ' - ' + entry.label);
    });
    return found;
  }

  function gradeOf(value) {
    if (value >= 90) return { key: 'production', label: 'Production ready', note: 'Ship it. Every cluster is covered.' };
    if (value >= 75) return { key: 'solid', label: 'Solid', note: 'Will produce a good answer. Close the gaps below for a great one.' };
    if (value >= 60) return { key: 'workable', label: 'Workable', note: 'You will get something usable and then iterate.' };
    if (value >= 40) return { key: 'thin', label: 'Thin', note: 'Expect to rewrite the result. The gaps are structural, not cosmetic.' };
    return { key: 'rewrite', label: 'Needs rewriting', note: 'The model will guess at most of this. Fix the top three gaps first.' };
  }

  /* ---------------------------------------------------------------- evaluate */
  function evaluate(text, options) {
    var opts = options || {};
    var raw = text == null ? '' : String(text);
    var lower = lc(raw);
    var trimmed = raw.trim();
    var words = trimmed ? trimmed.split(/\s+/).length : 0;
    var ctx = { words: words };

    var items = [];
    var clusters = {};
    Object.keys(CLUSTERS).forEach(function (key) {
      clusters[key] = { id: key, label: CLUSTERS[key].label, blurb: CLUSTERS[key].blurb, points: 0, max: 0 };
    });

    CRITERIA.forEach(function (criterion) {
      var result;
      try {
        result = criterion.test(raw, lower, ctx) || { points: 0, evidence: 'no signal' };
      } catch (e) {
        /* a single broken heuristic must never take the panel down */
        result = { points: 0, evidence: 'criterion could not be evaluated' };
      }
      var points = Math.max(0, Math.min(criterion.weight, Math.round(Number(result.points) || 0)));
      var ratio = criterion.weight ? points / criterion.weight : 0;
      var status = ratio >= 0.999 ? 'pass' : ratio > 0 ? 'partial' : 'fail';
      var cluster = clusters[criterion.cluster];
      cluster.points += points;
      cluster.max += criterion.weight;
      items.push({
        id: criterion.id,
        label: criterion.label,
        cluster: criterion.cluster,
        weight: criterion.weight,
        points: points,
        max: criterion.weight,
        status: status,
        why: criterion.why,
        fix: criterion.fix,
        evidence: clip(result.evidence || '', 120)
      });
    });

    var subtotal = 0;
    items.forEach(function (item) { subtotal += item.points; });

    var vague = opts.strict === false ? [] : vagueHits(lower);
    var dangling = opts.strict === false ? [] : danglingHits(raw);
    var vaguePenalty = words >= 220 ? Math.min(4, vague.length) : Math.min(8, vague.length * 2);
    var danglingPenalty = words >= 220 ? Math.min(3, dangling.length) : Math.min(6, dangling.length * 3);

    var value = Math.max(0, Math.min(100, Math.round(subtotal - vaguePenalty - danglingPenalty)));

    var clusterList = Object.keys(clusters).map(function (key) {
      var c = clusters[key];
      c.pct = c.max ? Math.round((c.points / c.max) * 100) : 0;
      return c;
    });

    var failing = items.filter(function (item) { return item.status !== 'pass'; })
      .sort(function (a, b) {
        /* biggest recoverable points first, then the heavier criterion */
        return (b.max - b.points) - (a.max - a.points) || b.weight - a.weight;
      });

    return {
      value: value,
      grade: gradeOf(value),
      words: words,
      subtotal: subtotal,
      penalties: {
        vague: { points: vaguePenalty, hits: vague.slice(0, 6) },
        dangling: { points: danglingPenalty, hits: dangling.slice(0, 4) }
      },
      clusters: clusterList,
      items: items,
      counts: {
        pass: items.filter(function (i) { return i.status === 'pass'; }).length,
        partial: items.filter(function (i) { return i.status === 'partial'; }).length,
        fail: items.filter(function (i) { return i.status === 'fail'; }).length
      },
      topFixes: failing.slice(0, 3).map(function (item) {
        return { id: item.id, label: item.label, fix: item.fix, recoverable: item.max - item.points };
      })
    };
  }

  /* Compares two reports and describes the movement, used for the before/after
     header. Pure, so it can be unit tested without a DOM. */
  function compare(before, after) {
    if (!before || !after) return null;
    var gained = [];
    var lost = [];
    after.items.forEach(function (item) {
      var prev = null;
      before.items.forEach(function (b) { if (b.id === item.id) prev = b; });
      if (!prev) return;
      if (item.points > prev.points) gained.push(item.label);
      if (item.points < prev.points) lost.push(item.label);
    });
    return {
      delta: after.value - before.value,
      gained: gained,
      lost: lost,
      verdict: after.value >= 90 ? 'Production ready' : after.value >= 75 ? 'Solid' : after.value >= 60 ? 'Workable' : after.value >= 40 ? 'Still thin' : 'Still needs work'
    };
  }

  return {
    VERSION: VERSION,
    CLUSTERS: CLUSTERS,
    CRITERIA: CRITERIA.map(function (c) {
      return { id: c.id, label: c.label, cluster: c.cluster, weight: c.weight, why: c.why, fix: c.fix };
    }),
    evaluate: evaluate,
    compare: compare
  };
});
