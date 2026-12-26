'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { TEXT, T, set, span } = require('../ui/i18n');
const demo = require('../ui/demo');
const state = require('../core/state');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const OWN = [
  'ui/app.js', 'ui/link.js', 'ui/notify.js', 'ui/themes.js', 'ui/art-dom.js', 'ui/art-skins.js', 'ui/flow-colors.js', 'ui/index.html', 'ui/app.css',
  'core/parse.js', 'core/cost.js', 'core/health.js', 'core/history.js', 'core/alerts.js', 'core/state.js', 'core/claude.js', 'core/git-stat.js', 'core/sources.js', 'core/otlp.js', 'core/share.js', 'core/local-server.js',
  'bin/workflow-tree.js', 'main.js', 'preload.js',
];

test('both languages have the same texts, with the same places to fill in', () => {
  assert.deepStrictEqual(Object.keys(TEXT.ro).sort(), Object.keys(TEXT.en).sort());
  const holes = (v) => [...new Set((typeof v === 'string' ? v : Object.values(v).join(' ')).match(/\{\w+\}/g) || [])].filter((h) => h !== '{n}').sort();
  for (const k of Object.keys(TEXT.ro)) {
    assert.deepStrictEqual(holes(TEXT.ro[k]), holes(TEXT.en[k]), k);
    assert.strictEqual(typeof TEXT.ro[k], typeof TEXT.en[k], k);
    if (typeof TEXT.ro[k] === 'object') { assert.deepStrictEqual(Object.keys(TEXT.ro[k]), ['one', 'few', 'other'], k); assert.deepStrictEqual(Object.keys(TEXT.en[k]), ['one', 'other'], k); }
  }
});

test('every text the code asks for exists, and every text is used', () => {
  const code = read('ui/app.js') + read('ui/index.html') + read('ui/i18n.js').slice(read('ui/i18n.js').indexOf('const LANGS'));
  const asked = new Set([...code.matchAll(/\bT\('([\w.]+)'[,)]/g), ...code.matchAll(/data-t="([\w.]+)"/g)].map((m) => m[1]));
  for (const k of asked) assert.ok(k in TEXT.en, 'missing ' + k);
  const made = /^(badge|do|why|status|step|tip|leaf|key|theme|help|result|empty|req|st|phone\.off|alert|set)\./; // built from a code at run time, checked below
  const literal = new Set([...code.matchAll(/'([\w.]+)'/g)].map((m) => m[1]));
  for (const k of Object.keys(TEXT.en)) assert.ok(asked.has(k) || literal.has(k) || made.test(k), 'unused ' + k);
});

test('every code a state can carry has words in both languages', () => {
  const src = read('core/state.js'), whys = [...src.matchAll(/why: '(\w+)'/g), ...src.matchAll(/\? '(\w+)' : turn\.interrupted \? '(\w+)' : '(\w+)'/g)].flatMap((m) => m.slice(1));
  assert.ok(whys.length >= 9);
  const kinds = [...read('core/parse.js').match(/STEP_OF = \{([^}]+)\}/)[1].matchAll(/(\w+):/g)].map((m) => m[1]);
  for (const lang of ['ro', 'en']) {
    for (const w of new Set([...whys, 'long', 'interrupted'])) assert.ok(TEXT[lang]['why.' + w], lang + ' why.' + w);
    for (const k of [...kinds, 'think']) assert.ok(TEXT[lang]['do.' + k], lang + ' do.' + k);
    for (const s of ['working', 'waiting', 'stopped', 'unknown']) assert.ok(TEXT[lang]['status.' + s]);
    for (const b of ['you', 'auto', 'unknown', 'last']) assert.ok(TEXT[lang]['req.' + b]);
    for (const m of read('ui/themes.js').matchAll(/\{ id: '(\w+)'/g)) assert.ok(TEXT[lang]['theme.' + m[1]], m[1]);
  }
});

test('Romanian words live only in the language file and in the example', () => {
  for (const f of OWN) assert.ok(!/[ăâîșțĂÂÎȘȚ]/.test(read(f)), f);
});

test('Romanian numbers follow the grammar', () => {
  set('ro');
  assert.strictEqual(T('now.some', { n: 1 }), 'O sesiune lucrează');
  assert.strictEqual(T('now.some', { n: 3 }), '3 sesiuni lucrează');
  assert.strictEqual(T('now.some', { n: 20 }), '20 de sesiuni lucrează');
  assert.strictEqual(T('now.some', { n: 101 }), '101 sesiuni lucrează');
  assert.strictEqual(span(3 * 3600000 + 5 * 60000), '3 h 5 min');
  assert.strictEqual(span(25 * 3600000), 'o zi');
  set('en');
  assert.strictEqual(T('files', { n: 1 }), 'one file changed');
});

test('the example always says it is an example, starts busy, finishes and starts over', () => {
  const t0 = Date.UTC(2026, 0, 1), d = demo.create(t0);
  let most = 0, least = 9;
  for (let s = 0; s < 260; s++) {
    const x = d.read(t0 + s * 1000, s % 2 ? 'ro' : 'en');
    assert.strictEqual(x.demo, true);
    assert.strictEqual(x.sessions.length, 3);
    assert.ok(x.sessions.every((q) => q.sure && q.status !== 'unknown' && q.title));
    most = Math.max(most, x.totals.working); least = Math.min(least, x.totals.working);
    state.treeOf(x.sessions);
  }
  assert.strictEqual(most, 2); assert.strictEqual(least, 0);
});

test('the online demo starts with the example, a page of the app asks the app', () => {
  const vm = require('node:vm'), html = (...f) => fs.readFileSync(path.join(root, ...f, 'index.html'), 'utf8').match(/<html[^>]*>/)[0];
  const kind = (tag) => { const window = {}; vm.runInNewContext(fs.readFileSync(path.join(root, 'ui', 'link.js'), 'utf8'), { window, location: { protocol: 'https:', hash: '' }, document: { documentElement: { hasAttribute: (n) => tag.includes(' ' + n) } } }); return window.WTLink.kind; };
  assert.strictEqual(kind(html('docs', 'demo')), 'none');
  assert.strictEqual(kind(html('ui')), 'remote');
});
test('the online demo is made from the present code', () => {
  const text = (...f) => fs.readFileSync(path.join(root, ...f), 'utf8').replace(/\r\n/g, '\n'), out = path.join(root, 'docs', 'demo');
  for (const f of fs.readdirSync(out).filter((n) => /\.(js|css)$/.test(n))) assert.equal(text('docs', 'demo', f) === text('ui', f), true, f + ': run npm run build:web');
  for (const f of fs.readdirSync(path.join(out, 'core'))) assert.equal(text('docs', 'demo', 'core', f) === text('core', f), true, 'core/' + f + ': run npm run build:web');
});

test('the label above the tree never calls an example real', () => {
  const { origin } = require('../ui/i18n'), example = demo.create(Date.now()).read(Date.now(), 'en');
  assert.strictEqual(origin({ state: example }), 'badge.demo', 'started with --demo: it comes from the server, like real data');
  assert.strictEqual(origin({ example: {}, state: example }), 'badge.demo');
  assert.strictEqual(origin({ state: { demo: false } }), 'badge.live');
  assert.strictEqual(origin({ state: { demo: false }, lost: true }), 'badge.lost');
  assert.strictEqual(origin({ state: null }), 'badge.reading');
  assert.strictEqual(origin({ file: {}, state: { demo: false } }), 'badge.file');
});

test('the app opens no connection of its own and loads nothing from the internet', () => {
  for (const f of OWN) {
    const urls = (read(f).match(/https?:\/\/[^\s'"`)]+/g) || []);
    assert.deepStrictEqual(urls, [], f);
  }
  assert.ok(!/require\('(https?|net|dgram|tls)'\)/.test(['main.js', 'preload.js', 'core/claude.js', 'core/state.js', 'core/parse.js', 'core/cost.js', 'core/health.js', 'core/history.js', 'core/alerts.js'].map(read).join('\n')));
});

test('title masking defaults are wired in UI and documented for OBS', () => {
  const app = read('ui/app.js');
  for (const token of ['showObsTitles', 'maskTitles', 'hideTitles', 'exportState']) {
    assert.ok(app.includes(token), 'missing ' + token);
  }
  assert.ok(read('ui/index.html').includes('id="hide-titles"'));
  assert.ok(read('OBS.md').includes('?titles=1'));
});
