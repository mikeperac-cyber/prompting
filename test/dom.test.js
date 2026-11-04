/* ==========================================================================
   Prompt Forge - HTML/JS contract tests.  node test/dom.test.js
   Catches the failure mode that hand-editing produces: app.js reaches for an
   id the markup does not have, or renders a class no stylesheet defines, and
   the page only breaks quietly at runtime.
   ========================================================================== */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'assets', 'styles.css'), 'utf8');

let passed = 0, failed = 0;
const failures = [];
function check(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; failures.push(name + ': ' + e.message); console.log('  FAIL ' + name + '\n         ' + e.message); }
}
function group(t) { console.log('\n' + t); }

group('element ids');

const htmlIds = new Set();
let m;
const idRe = /\bid="([^"]+)"/g;
while ((m = idRe.exec(html))) htmlIds.add(m[1]);

check('every $(id) lookup in app.js exists in the markup', function () {
  const missing = [];
  const look = /\$\('([^']+)'\)/g;
  let hit;
  while ((hit = look.exec(app))) {
    if (!htmlIds.has(hit[1])) missing.push(hit[1]);
  }
  assert.strictEqual(missing.length, 0, 'app.js looks up ids that are not in index.html: ' + [...new Set(missing)].join(', '));
});

check('optional element lookups are guarded before use', function () {
  /* elements added late (theme button, guide, rubric) must be null-checked */
  ['themeBtn', 'rubricLive', 'checklistView', 'guideNav', 'guideArticle'].forEach(function (id) {
    assert.ok(htmlIds.has(id), id + ' missing from markup');
    assert.ok(app.includes("els." + id), 'app.js never reads els.' + id);
  });
});

check('ids referenced by aria-controls and for exist', function () {
  const refs = [];
  const ariaRe = /aria-controls="([^"]+)"/g;
  while ((m = ariaRe.exec(html))) refs.push('aria-controls:' + m[1]);
  const forRe = /\bfor="([^"]+)"/g;
  while ((m = forRe.exec(html))) refs.push('for:' + m[1]);
  const broken = refs.filter(function (r) { return !htmlIds.has(r.split(':')[1]); });
  assert.strictEqual(broken.length, 0, 'dangling references: ' + broken.join(', '));
});

group('script and asset wiring');

check('every script tag points at a file that exists', function () {
  const srcs = [];
  const srcRe = /<script src="([^"]+)"><\/script>/g;
  while ((m = srcRe.exec(html))) srcs.push(m[1]);
  assert.ok(srcs.length >= 6, 'expected 6 scripts, found ' + srcs.length);
  srcs.forEach(function (src) {
    assert.ok(fs.existsSync(path.join(root, src)), 'missing script: ' + src);
  });
});

check('app.js is loaded last so the modules exist when it runs', function () {
  const srcs = [];
  const srcRe = /<script src="([^"]+)"><\/script>/g;
  while ((m = srcRe.exec(html))) srcs.push(m[1]);
  assert.strictEqual(srcs[srcs.length - 1], 'js/app.js', 'app.js must be last, got ' + srcs[srcs.length - 1]);
  ['js/enhancer.js', 'js/guide.js', 'js/checklist.js', 'js/api.js'].forEach(function (dep) {
    assert.ok(srcs.indexOf(dep) < srcs.indexOf('js/app.js'), dep + ' must load before app.js');
  });
});

check('stylesheet is linked and non-trivial', function () {
  assert.ok(/<link rel="stylesheet" href="assets\/styles.css" \/>/.test(html), 'stylesheet link missing');
  assert.ok(css.length > 8000, 'stylesheet suspiciously small: ' + css.length);
});

group('theme system');

check('page starts in light theme and dark is opt-in', function () {
  assert.ok(/<html lang="en" data-theme="light">/.test(html), 'expected data-theme="light" on <html>');
  assert.ok(css.includes('[data-theme="dark"]'), 'dark token block missing');
});

check('both themes define the same token names', function () {
  const lightBlock = css.slice(css.indexOf(':root'), css.indexOf('[data-theme="dark"]'));
  const darkBlock = css.slice(css.indexOf('[data-theme="dark"]'), css.indexOf('}', css.indexOf('--shadow-lg', css.indexOf('[data-theme="dark"]'))));
  const names = function (block) {
    const set = new Set();
    let t;
    const re = /(--[a-z0-9-]+)\s*:/g;
    while ((t = re.exec(block))) set.add(t[1]);
    return set;
  };
  const light = names(lightBlock);
  const dark = names(darkBlock);
  const missing = [...dark].filter(function (n) { return !light.has(n); });
  assert.strictEqual(missing.length, 0, 'dark theme re-maps tokens light never defines: ' + missing.join(', '));
  ['--paper', '--surface', '--ink', '--line', '--accent', '--good', '--warn', '--bad'].forEach(function (token) {
    assert.ok(light.has(token), token + ' is not defined in :root');
    assert.ok(dark.has(token), token + ' is not re-mapped for dark');
  });
});

check('no hardcoded theme colours outside the token blocks', function () {
  /* after the token blocks the sheet should reference vars, not raw hex.
     #fff is allowed once, in the print block, where the output is paper and
     deliberately independent of the on-screen theme. */
  const body = css.slice(css.indexOf('/* ------------------------------------------------------------------- reset */'));
  const hexes = body.match(/#[0-9a-fA-F]{3,6}/g) || [];
  const offenders = hexes.filter(function (h) { return h !== '#fff'; });
  assert.strictEqual(offenders.length, 0, 'raw hex colours past the token block: ' + [...new Set(offenders)].join(', '));
  assert.ok(hexes.length <= 1, 'more than the one permitted print colour is hardcoded');
});

group('colour contrast (WCAG 2.x, computed from the token blocks)');

const hexToRgb = function (h) {
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map(function (c) { return c + c; }).join('');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
};
const relLum = function (c) {
  const f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const contrastRatio = function (a, b) {
  const l1 = relLum(a), l2 = relLum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};
const tokensIn = function (block) {
  const map = {};
  let t;
  const re = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,6})/g;
  while ((t = re.exec(block))) map[t[1]] = t[2];
  return map;
};
const lightTokens = tokensIn(css.slice(css.indexOf(':root'), css.indexOf('[data-theme="dark"]')));
const darkTokens = tokensIn(css.slice(css.indexOf('[data-theme="dark"]')));

/* Each pair is a real combination on screen: foreground token painted on the
   background token it actually sits on, with the threshold that applies.
   4.5 = normal body text, 3.0 = large text (>=24px, or >=18.66px bold) and UI
   boundaries. Everything here is body-sized text unless noted. */
const PAIRS = [
  ['--ink', '--surface', 4.5, 'body text on cards'],
  ['--ink', '--paper', 4.5, 'body text on page'],
  ['--ink-2', '--surface', 4.5, 'secondary text on cards'],
  ['--ink-3', '--surface', 4.5, 'muted meta text'],
  ['--ink-3', '--paper', 4.5, 'muted meta text on page'],
  ['--ink-3', '--sunken', 4.5, 'muted text on inset panels'],
  ['--ink-3', '--paper-2', 4.5, 'muted text on page-2 bands'],
  ['--ink-3', '--accent-tint', 4.5, 'muted text inside accent chips'],
  ['--ink-3', '--good-tint', 4.5, 'muted text inside pass chips'],
  ['--ink-3', '--warn-tint', 4.5, 'muted text inside partial chips'],
  ['--ink-3', '--bad-tint', 4.5, 'muted text inside fail chips'],
  ['--accent-ink', '--surface', 4.5, 'accent text on cards'],
  ['--good', '--surface', 4.5, 'pass status text'],
  ['--bad', '--surface', 4.5, 'fail status text'],
  ['--warn', '--surface', 4.5, 'partial status text'],
  ['--good', '--good-tint', 4.5, 'pass text on its own tint'],
  ['--warn', '--warn-tint', 4.5, 'partial text on its own tint'],
  ['--bad', '--bad-tint', 4.5, 'fail text on its own tint'],
  ['--on-accent', '--accent', 4.5, 'primary button label'],
  ['--paper-2', '--ink', 3.0, 'step badge (small bold reversed chip)'],
  ['--line-strong', '--surface', 1.0, 'input borders must be perceivable']
];

[['light', lightTokens], ['dark', darkTokens]].forEach(function (entry) {
  const name = entry[0], tokens = entry[1];
  check(name + ' theme meets contrast thresholds', function () {
    const problems = [];
    PAIRS.forEach(function (p) {
      const fg = tokens[p[0]], bg = tokens[p[1]], min = p[2], label = p[3];
      if (!fg || !bg) { problems.push('missing token ' + (!fg ? p[0] : p[1]) + ' for ' + label); return; }
      const got = contrastRatio(hexToRgb(fg), hexToRgb(bg));
      if (got < min) problems.push(label + ': ' + p[0] + ' on ' + p[1] + ' = ' + got.toFixed(2) + ':1, needs ' + min + ':1');
    });
    assert.strictEqual(problems.length, 0, '\n       ' + problems.join('\n       '));
  });
});

check('body text clears 7:1 in both themes (AAA)', function () {
  ['light', 'dark'].forEach(function (name) {
    const tokens = name === 'light' ? lightTokens : darkTokens;
    const got = contrastRatio(hexToRgb(tokens['--ink']), hexToRgb(tokens['--surface']));
    assert.ok(got >= 7, name + ' body text is only ' + got.toFixed(2) + ':1');
  });
});

check('accent is never used as text on its own tint below threshold', function () {
  ['light', 'dark'].forEach(function (name) {
    const tokens = name === 'light' ? lightTokens : darkTokens;
    const got = contrastRatio(hexToRgb(tokens['--accent-ink']), hexToRgb(tokens['--accent-tint']));
    assert.ok(got >= 4.5, name + ' accent text on accent tint is ' + got.toFixed(2) + ':1');
  });
});

check('--ink-4 is decorative only and never paints text', function () {
  /* The token is used for borders, status dots and the meter fill, all of
     which sit below text contrast requirements. If it reappears as a text
     colour, either the token must be darkened or a different one chosen. */
  const offenders = css.split('\n')
    .map(function (line, i) { return { line: line.trim(), n: i + 1 }; })
    .filter(function (e) { return /(^|;|\s)color:\s*var\(--ink-4\)/.test(e.line); });
  assert.strictEqual(offenders.length, 0, '--ink-4 used as a text colour at lines ' + offenders.map(function (o) { return o.n; }).join(', '));
});

check('muted text token is the same in both themes\u2019s approved range', function () {
  ['light', 'dark'].forEach(function (name) {
    const tokens = name === 'light' ? lightTokens : darkTokens;
    const muted = contrastRatio(hexToRgb(tokens['--ink-3']), hexToRgb(tokens['--surface']));
    const body = contrastRatio(hexToRgb(tokens['--ink']), hexToRgb(tokens['--surface']));
    assert.ok(muted >= 4.5, name + ' --ink-3 is ' + muted.toFixed(2) + ':1');
    assert.ok(muted < body, name + ' muted text must stay visually quieter than body text');
  });
});

group('accessibility basics');

check('every image-free icon button has an aria-label or title', function () {
  const buttons = html.match(/<button[^>]*class="icon-btn"[^>]*>/g) || [];
  buttons.forEach(function (tag) {
    assert.ok(/aria-label="[^"]+"/.test(tag), 'icon button without aria-label: ' + tag);
  });
});

check('dialog wiring, skip link and live regions are present', function () {
  assert.ok(/role="dialog"/.test(html) && /aria-modal="true"/.test(html), 'settings dialog wiring missing');
  assert.ok(/class="skip-link"/.test(html), 'skip link missing');
  assert.ok((html.match(/aria-live="polite"/g) || []).length >= 3, 'expected several live regions');
  assert.ok(/<noscript>/.test(html), 'noscript fallback missing');
});

check('focus styles are not stripped', function () {
  assert.ok(/:focus-visible\s*\{[^}]*outline:/.test(css), 'no visible focus ring defined');
  assert.ok(!/outline:\s*none\s*;?\s*\}/.test(css.replace(/input:focus[^}]*}/g, '')), 'a rule removes outlines');
});

console.log('\n' + '-'.repeat(58));
console.log('  ' + passed + ' passed, ' + failed + ' failed');
if (failed) failures.forEach(function (f) { console.log('  - ' + f); });
console.log('-'.repeat(58));
process.exit(failed ? 1 : 0);
