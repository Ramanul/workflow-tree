'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Turns, fnv1a, isSensitiveName } = require('../core/parse');
const { detectCollisions, detectLoop, assessHealth } = require('../core/health');
const { Script, T0 } = require('./helpers');

const run = (s) => { const t = new Turns(); s.out.forEach((r) => t.push(r)); return t; };

test('fnv1a is deterministic and sensitive names are flagged', () => {
  assert.equal(fnv1a('a/b.js'), fnv1a('a/b.js'));
  assert.notEqual(fnv1a('shop/index.js'), fnv1a('blog/index.js'));
  for (const n of ['.env', '.env.local', 'id_rsa', 'server.pem', 'api_key.json', 'credentials.txt']) assert.equal(isSensitiveName(n), true, n);
  for (const n of ['app.js', 'index.html', 'README.md']) assert.equal(isSensitiveName(n), false, n);
});

test('collisions match same cwd+path across sessions and ignore same basename in different folders', () => {
  const s1 = new Script({ id: 's1' }).ask().use('Edit', { file_path: 'src/index.js' }).result();
  const s2 = new Script({ id: 's2' }).ask().use('Edit', { file_path: 'src/index.js' }).result();
  const s3 = new Script({ id: 's3' }).ask().use('Edit', { file_path: 'other/index.js' }).result();
  const items = [
    { id: 's1', turns: run(s1) },
    { id: 's2', turns: run(s2) },
    { id: 's3', turns: run(s3) },
  ];
  const cols = detectCollisions(items, T0 + 10000);
  assert.equal(cols.length, 1);
  assert.deepEqual(cols[0].sessionIds, ['s1', 's2']);
  assert.equal(cols[0].file, 'index.js');
  assert.equal(cols[0].level, 'sure');
});

test('sensitive colliding file name is redacted', () => {
  const s1 = new Script({ id: 's1' }).ask().use('Edit', { file_path: '.env.local' }).result();
  const s2 = new Script({ id: 's2' }).ask().use('Edit', { file_path: '.env.local' }).result();
  const cols = detectCollisions([{ id: 's1', turns: run(s1) }, { id: 's2', turns: run(s2) }], T0 + 10000);
  assert.equal(cols.length, 1);
  assert.equal(cols[0].file, '[redacted]');
});

test('loop detection triggers on 3 edit->test fail cycles and resets on passing test', () => {
  const s = new Script().ask()
    .use('Edit', { file_path: 'a.js' }).result()
    .use('Bash', { command: 'npm test' }).result(false)
    .use('Edit', { file_path: 'a.js' }).result()
    .use('Bash', { command: 'npm test' }).result(false)
    .use('Edit', { file_path: 'a.js' }).result()
    .use('Bash', { command: 'npm test' }).result(false);
  const t = run(s);
  const l = detectLoop(t.turn, T0 + 60000);
  assert.equal(l.active, true);
  assert.equal(l.kind, 'edit-fail');
  assert.equal(l.fails, 3);

  s.use('Bash', { command: 'npm test' }).result(true);
  const ok = detectLoop(run(s).turn, T0 + 70000);
  assert.equal(ok.active, false);

  const health = assessHealth([{ id: 'a', turns: t }], T0 + 60000);
  assert.equal(health.loopCount, 1);
  assert.equal(health.level, 'warn');
});
