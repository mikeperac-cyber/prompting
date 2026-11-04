/* ==========================================================================
   Prompt Forge - guide content tests.  node test/guide.test.js
   The guide is data, so these tests are schema and hygiene checks: if a
   playbook is half-written or a field is renamed, the UI would render empty
   panels, which is exactly the kind of mistake these catch.
   ========================================================================== */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const GUIDE = require(path.join(__dirname, '..', 'js', 'guide.js'));

const EXPECTED_IDS = ['code-build', 'code-debug', 'code-review', 'email', 'prose-edit', 'summarize',
  'research', 'extract', 'decide', 'ideate', 'teach', 'translate', 'data-sql', 'plan', 'market',
  'career', 'imagegen', 'agents'];
const PLAYBOOK_KEYS = ['id', 'name', 'tagline', 'when', 'shift', 'anatomy', 'template', 'rewrite', 'failureModes', 'checklist'];

let passed = 0, failed = 0;
const failures = [];
function check(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; failures.push(name + ': ' + e.message); console.log('  FAIL ' + name + '\n         ' + e.message); }
}
function group(t) { console.log('\n' + t); }

group('guide shape');

check('exports version, 8 principles and 18 playbooks', function () {
  assert.ok(GUIDE.version);
  assert.strictEqual(GUIDE.principles.length, 8);
  assert.strictEqual(GUIDE.playbooks.length, 18);
});

check('playbook ids are exactly the documented set, in order', function () {
  assert.deepStrictEqual(GUIDE.playbooks.map(function (p) { return p.id; }), EXPECTED_IDS);
});

check('every playbook has every required field', function () {
  GUIDE.playbooks.forEach(function (p) {
    PLAYBOOK_KEYS.forEach(function (key) {
      assert.ok(p[key] !== undefined && p[key] !== null, p.id + ' is missing ' + key);
    });
    assert.ok(p.rewrite.before && p.rewrite.after && p.rewrite.note, p.id + ' rewrite incomplete');
  });
});

check('every principle has id, title, rule, why, bad and good', function () {
  GUIDE.principles.forEach(function (p) {
    ['id', 'title', 'rule', 'why', 'bad', 'good'].forEach(function (key) {
      assert.ok(p[key] && String(p[key]).length > (key === 'id' ? 3 : 8), p.id + ' missing or thin field: ' + key);
    });
    assert.ok(p.good.length > p.bad.length, p.id + ': the improved version should carry more than the weak one');
  });
});

group('content substance');

check('anatomy is 5-7 ordered parts, each with a purpose', function () {
  GUIDE.playbooks.forEach(function (p) {
    assert.ok(p.anatomy.length >= 5 && p.anatomy.length <= 7, p.id + ' anatomy length ' + p.anatomy.length);
    p.anatomy.forEach(function (a) {
      assert.ok(a.section && a.purpose, p.id + ' anatomy item missing section or purpose');
      assert.ok(a.purpose.length > 25, p.id + ' anatomy purpose too thin: ' + a.section);
    });
  });
});

check('templates are usable: 10-26 lines, placeholders, imperative', function () {
  GUIDE.playbooks.forEach(function (p) {
    const lines = p.template.split('\n');
    assert.ok(lines.length >= 10 && lines.length <= 26, p.id + ' template lines ' + lines.length);
    assert.ok(/\{\{.+?\}\}/.test(p.template), p.id + ' template has no {{placeholder}}');
    assert.ok(p.template.length > 400, p.id + ' template too short');
  });
});

check('every template reserves a place for source material or context', function () {
  const ok = /source|context|text|schema|subject|truth|brief|decision|objective|goal|reader|environment|engine|translate|explain|topic/i;
  GUIDE.playbooks.forEach(function (p) {
    assert.ok(ok.test(p.template), p.id + ' template names no input section');
  });
});

check('failure modes are 3-4 and each has symptom plus fix', function () {
  GUIDE.playbooks.forEach(function (p) {
    assert.ok(p.failureModes.length >= 3 && p.failureModes.length <= 4, p.id + ' failureModes ' + p.failureModes.length);
    p.failureModes.forEach(function (f) {
      assert.ok(f.name && f.symptom && f.fix, p.id + ' failure mode incomplete: ' + f.name);
      assert.ok(f.fix.length > 25, p.id + ' fix not actionable: ' + f.name);
    });
  });
});

check('checklists are exactly 6 short imperative items', function () {
  GUIDE.playbooks.forEach(function (p) {
    assert.strictEqual(p.checklist.length, 6, p.id + ' checklist length');
    p.checklist.forEach(function (c) {
      assert.ok(c.length > 10 && c.length <= 72, p.id + ' checklist item out of range: ' + c);
    });
  });
});

check('playbooks are distinct, not one template reworded', function () {
  const names = GUIDE.playbooks.map(function (p) { return p.name.toLowerCase(); });
  const taglines = GUIDE.playbooks.map(function (p) { return p.tagline.toLowerCase(); });
  const shifts = GUIDE.playbooks.map(function (p) { return p.shift.toLowerCase(); });
  [names, taglines, shifts].forEach(function (list) {
    assert.strictEqual(new Set(list).size, list.length, 'duplicate text detected: ' + list.join(' | '));
  });
  /* no two playbooks may share a whole failure-mode name */
  const fmNames = [].concat.apply([], GUIDE.playbooks.map(function (p) {
    return p.failureModes.map(function (f) { return f.name.toLowerCase(); });
  }));
  assert.strictEqual(new Set(fmNames).size, fmNames.length, 'a failure mode name is reused across playbooks');
});

check('each playbook speaks to its own domain, not generic advice', function () {
  const vocabulary = {
    'code-build': /dry run|stdlib|exit|contract/i,
    'code-debug': /stack|trace|symptom|ruled out|diff/i,
    'code-review': /severity|blocker|diff|scope/i,
    'email': /subject|ask|hedg|channel/i,
    'prose-edit': /voice|change log|sentence|invariant/i,
    'summarize': /altitude|omit|verbatim|coverage/i,
    'research': /citation|recall|provenance|not found/i,
    'extract': /schema|null|json|normalis/i,
    'decide': /weight|option|revers|constraint/i,
    'ideate': /diverge|cliche|angle|mechanism/i,
    'teach': /analogy|misconception|prerequisit|concept/i,
    'translate': /register|glossary|placeholder|localis/i,
    'data-sql': /grain|join|schema|engine|fan-out/i,
    'plan': /milestone|critical path|deadline|slack/i,
    'market': /objection|variant|claim|channel/i,
    'career': /bullet|recruiter|quantif|invent/i,
    'imagegen': /lens|light|palette|aspect|avoid/i,
    'agents': /tool|idempot|permission|stopping/i
  };
  GUIDE.playbooks.forEach(function (p) {
    const blob = p.shift + ' ' + p.template + ' ' + p.failureModes.map(function (f) { return f.name + f.symptom + f.fix; }).join(' ');
    assert.ok(vocabulary[p.id].test(blob), p.id + ' shows no domain-specific vocabulary');
  });
});

group('file hygiene');

check('file is ASCII only - no smart quotes, emoji or dashes', function () {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'guide.js'), 'utf8');
  const bad = [];
  for (let i = 0; i < src.length; i++) {
    if (src.charCodeAt(i) > 126) { bad.push(src[i] + '(U+' + src.charCodeAt(i).toString(16) + ')'); if (bad.length > 5) break; }
  }
  assert.strictEqual(bad.length, 0, 'non-ascii: ' + bad.join(' '));
});

check('ES5 only: no let/const declarations, arrows or template literals', function () {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'guide.js'), 'utf8');
  /* prose contains the English words "let" and "const", so only match declarations */
  [/\blet\s+[A-Za-z_$][\w$]*\s*=/, /\bconst\s+[A-Za-z_$][\w$]*\s*=/, /\bvar\s+[A-Za-z_$][\w$]*\s*=>/, /=>/, /`/].forEach(function (re) {
    assert.strictEqual(re.test(src), false, 'found ES6+ syntax matching ' + re);
  });
});

check('no field is empty, and no placeholder marker survives', function () {
  const walk = function (node, trail) {
    if (typeof node === 'string') {
      assert.ok(node.trim().length > 0, 'empty string at ' + trail);
      return;
    }
    if (Array.isArray(node)) { node.forEach(function (n, i) { walk(n, trail + '[' + i + ']'); }); return; }
    if (node && typeof node === 'object') {
      Object.keys(node).forEach(function (k) { walk(node[k], trail + '.' + k); });
    }
  };
  walk(GUIDE, 'guide');
  const blob = JSON.stringify(GUIDE);
  ['TODO', 'FIXME', 'Lorem', '[object Object]', 'None defined'].forEach(function (needle) {
    assert.strictEqual(blob.indexOf(needle), -1, 'found ' + needle);
  });
});

check('no filler phrases the brief forbade', function () {
  const blob = JSON.stringify(GUIDE).toLowerCase();
  /* multi-word phrases only: single banned words legitimately appear inside the
     BANNED lists, where quoting the cliche is the point */
  ['it is important to note', 'game chang', 'unlock the power', 'delve into', 'revolutionise your', 'elevate your', 'seamless experience'].forEach(function (needle) {
    assert.strictEqual(blob.indexOf(needle), -1, 'cliche present: ' + needle);
  });
});

console.log('\n' + '-'.repeat(58));
console.log('  ' + passed + ' passed, ' + failed + ' failed');
if (failed) { failures.forEach(function (f) { console.log('  - ' + f); }); }
console.log('-'.repeat(58));
process.exit(failed ? 1 : 0);
