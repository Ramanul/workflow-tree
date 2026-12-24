'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Turns } = require('../core/parse');
const { build } = require('../core/state');
const { MAX_TURNS, toMarkdown } = require('../core/history');
const { deriveAlerts } = require('../core/alerts');
const { Script, T0 } = require('./helpers');

const run = (s) => { const t = new Turns(); s.out.forEach((r) => t.push(r)); return t; };

test('Turns history archives previous turns and caps at MAX_TURNS without leaking sensitive names', () => {
  const s = new Script();
  for (let i = 0; i < MAX_TURNS + 5; i++) {
    s.ask('secret prompt text ' + i).use('Edit', { file_path: i === 0 ? '.env' : 'f' + i + '.js' }).result().end().wait(1000);
  }
  const t = run(s);
  assert.ok(t.history.length <= MAX_TURNS);
  assert.ok(!JSON.stringify(t.history).includes('secret prompt text'));
  assert.ok(!JSON.stringify(t.history).includes('.env'));
});

test('toMarkdown produces sanitized summary without paths, fileKeys or prompts', () => {
  const s = new Script({ id: 'abcd1234-0000' }).ask('do not leak this prompt')
    .use('Edit', { file_path: 'C:\\Users\\ana\\private\\.env' }).result()
    .use('Edit', { file_path: 'C:\\Users\\ana\\private\\app.js' }).result();
  const st = build([{ id: 'abcd1234', turns: run(s), reg: { status: 'idle', alive: true, statusAt: T0, name: 'MyApp' }, helpers: 0 }], { dir: 'C:\\secret\\dir' }, T0 + 2000);
  const md = toMarkdown(st, { lang: 'en' });
  assert.ok(md.includes('Workflow Tree Summary'));
  assert.ok(md.includes('app.js'));
  assert.ok(!md.includes('do not leak'));
  assert.ok(!md.includes('.env'));
  assert.ok(!md.includes('C:\\Users'));
  assert.ok(!md.includes('C:\\secret'));
  assert.ok(!md.includes('fileKey'));
});

test('deriveAlerts fires edge-triggered with cooldown', () => {
  const prev = { sessions: [{ id: 's1', title: 'S1', status: 'working', loop: { active: false } }], health: { collisions: [] }, cost: { usd: 1, level: 'estimate', hasUnknown: false } };
  const next = { sessions: [{ id: 's1', title: 'S1', status: 'waiting', loop: { active: true, fails: 3 } }], health: { collisions: [{ fileKey: 'deadbeef', file: 'a.js' }] }, cost: { usd: 5, level: 'estimate', hasUnknown: false } };
  assert.equal(deriveAlerts(null, next, {}, T0).alerts.length, 0, 'no alerts on first snapshot');
  const r1 = deriveAlerts(prev, next, {}, T0 + 1000, { budgetUsd: 5 });
  assert.deepEqual(r1.alerts.map((a) => a.kind).sort(), ['budget_over', 'collision', 'loop', 'your_turn']);
  const r2 = deriveAlerts(prev, next, r1.seen, T0 + 5000, { budgetUsd: 5 });
  assert.equal(r2.alerts.length, 0, 'cooldown prevents duplicate spam');
});
