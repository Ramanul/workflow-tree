'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Turns, describeCall } = require('../core/parse');
const { stepsOf, statusOf, build, treeOf } = require('../core/state');
const { Script, T0 } = require('./helpers');
const run = (s) => { const t = new Turns(); s.out.forEach((r) => t.push(r)); return t; };
const live = (status) => ({ status, alive: true, statusAt: T0 });

test('a command is a test only when a part of it starts a known test program', () => {
  const step = (command) => describeCall('Bash', { command }).step;
  for (const c of ['npm test', 'cd app && npm run test:unit', 'CI=1 npx vitest run', 'python -m pytest -q', 'go test ./...', 'node --test test/a.test.js', 'node selftest-x.js', './gradlew check', 'npm ci; eslint .']) assert.equal(step(c), 7, c);
  for (const c of ['echo "test"', 'cat test.txt', 'git commit -m "npm test"', 'ls tests', 'npm install jest', './scripts/ci.sh', 'grep -r pytest .']) assert.equal(step(c), 6, c);
});

test('what is shown about a call never holds a full command, a full path or an address with a key', () => {
  assert.equal(describeCall('Bash', { command: 'TOKEN=abc123 curl -H "Authorization: secret" https://x.y' }).target, 'curl');
  assert.equal(describeCall('Bash', { command: 'git push https://user:pw@host/r.git' }).target, 'git push');
  assert.equal(describeCall('Read', { file_path: 'C:\\Users\\ana\\private\\notes.md' }).target, 'notes.md');
  assert.equal(describeCall('WebFetch', { url: 'https://user:pw@www.example.com/a?key=1' }).target, 'example.com');
  assert.equal(describeCall('mcp__github__create_issue', { title: 'x' }).target, 'github');
});

test('only the current turn counts, and a message added while it works does not start a new one', () => {
  const s = new Script().ask().use('Edit', { file_path: 'a.js' }).result().end().wait(1000).ask().use('Read', { file_path: 'b.js' }).result();
  s.add({ ...s.base('user'), promptId: 'p2', origin: { kind: 'human' }, message: { content: 'also this' } });
  const t = run(s), st = stepsOf(t.turn, true);
  assert.equal(st[5].count, 0); assert.equal(st[3].count, 1); assert.equal(t.turn.by, 'you'); assert.equal(t.turn.partial, false);
});

test('a turn started by a schedule or a notification is not called yours', () => {
  assert.equal(run(new Script().ask('<x>', 'task-notification')).turn.by, 'auto');
});

test('an error stays visible when two calls ran together and when a later one went well', () => {
  const s = new Script().ask();
  s.say([{ type: 'tool_use', id: 'a', name: 'Bash', input: { command: 'make x' } }, { type: 'tool_use', id: 'b', name: 'Bash', input: { command: 'ls' } }]).result(false, 'a').result(true, 'b');
  assert.equal(stepsOf(run(s).turn, true)[6].state, 'fail');
  s.use('Bash', { command: 'ls' }).result();
  const o = stepsOf(run(s).turn, true)[6];
  assert.equal(o.state, 'ok'); assert.equal(o.fails, 1); assert.equal(o.count, 3);
});

test('tokens repeated on several lines of one message are counted once', () => {
  const s = new Script().ask().use('Read', { file_path: 'a' });
  s.add(JSON.parse(JSON.stringify(s.out[s.out.length - 1])));
  assert.deepEqual(run(s).tokens(), { read: 11, written: 5, cached: 100 });
});

test('working, waiting and stopped follow the open list first', () => {
  const open = run(new Script().ask().use('Bash', { command: 'sleep 1' })).turn, done = run(new Script().ask().end()).turn;
  const S = (reg, turn, dt = 1000) => { const r = statusOf(reg, turn, T0, T0 + dt); return r.status + ':' + r.why; };
  assert.equal(S(live('busy'), open), 'working:');
  assert.equal(S(live('busy'), open, 200000), 'working:long');
  assert.equal(S(live('idle'), done), 'waiting:finished');
  assert.equal(S(live('idle'), null), 'waiting:new');
  assert.equal(S({ status: 'busy', alive: false }, open), 'stopped:closed', 'a crash leaves busy on the disk');
  assert.equal(S({ status: 'busy', alive: null, statusAt: T0 }, open, 700000), 'unknown:unchecked');
  assert.equal(S(live('something new'), open), 'unknown:unreported');
  const ask = run(new Script().ask().use('AskUserQuestion', {})).turn;
  assert.equal(S(live('busy'), ask), 'waiting:question');
  assert.equal(statusOf(null, open, T0, T0 + 1000).sure, false, 'without the list it is an estimate');
  assert.equal(S(null, open, 200000), 'stopped:quiet');
});

test('thinking is shown only when it works and no tool is open; a step never seen stays none', () => {
  const t = run(new Script().ask());
  assert.equal(stepsOf(t.turn, true)[4].state, 'running'); assert.equal(stepsOf(t.turn, false)[4].state, 'none');
  for (const k of [2, 3, 5, 6, 7]) assert.equal(stepsOf(t.turn, true)[k].state, 'none');
  const u = run(new Script().ask().use('Read', { file_path: 'a.js' })); // the model chose this step, so it did think
  assert.equal(stepsOf(u.turn, true)[4].state, 'ok');
});

test('a call left open by a stopped session is unfinished, not running and not done', () => {
  const t = run(new Script().ask().use('Bash', { command: 'make' }));
  assert.equal(stepsOf(t.turn, false)[6].state, 'unfinished');
});

test('the tree adds up sessions and only edits that succeeded count as changed files', () => {
  const a = new Script().ask().use('Edit', { file_path: 'x.js' }).result().use('Edit', { file_path: 'y.js' }).result(false);
  const b = new Script({ id: 'b' }).ask().use('Edit', { file_path: 'z.js' });
  const st = build([{ id: 'a', turns: run(a), reg: live('busy'), helpers: 0 }, { id: 'b', turns: run(b), reg: live('busy'), helpers: 2 }], {}, T0 + 1000);
  assert.deepEqual(st.totals, { working: 2, waiting: 0, stopped: 0, unknown: 0 });
  assert.equal(st.sessions.find((x) => x.id === 'a').files, 1);
  const tree = treeOf(st.sessions).steps[5];
  assert.deepEqual([tree.state, tree.count, tree.fails, tree.running], ['running', 3, 1, 1]);
  assert.equal(st.demo, false);
});
