'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { ClaudeSource } = require('../core/claude');
const { Script } = require('./helpers');
const ID = '11111111-2222-3333-4444-555555555555';

function home() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-test-'));
  fs.mkdirSync(path.join(dir, 'projects', 'p'), { recursive: true });
  return { dir, file: path.join(dir, 'projects', 'p', ID + '.jsonl'), done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
const source = (dir) => new ClaudeSource({ home: dir, exists: (pid) => pid !== 9, starts: async (p) => new Map(p.map((x) => [x, '100'])) });
const now = () => Date.now();

test('a computer without Claude Code says so instead of waiting forever', async () => {
  const st = await source(path.join(os.tmpdir(), 'wt-does-not-exist')).read(now());
  assert.equal(st.source.found, false); assert.deepEqual(st.sessions, []);
});

test('half a line and a cut letter at the end wait for the rest', async () => {
  const h = home(); try {
    const s = new Script({ id: ID, t: Date.now() }).ask().use('Read', { file_path: 'plăți.md' });
    const all = Buffer.from(s.text()), cut = all.indexOf(Buffer.from('ă')) + 1; // inside a two-byte letter
    fs.writeFileSync(h.file, all.subarray(0, cut));
    const src = source(h.dir); let st = await src.read(now());
    assert.equal(st.sessions[0].calls, 0);
    fs.appendFileSync(h.file, all.subarray(cut)); src.indexAt = 0; st = await src.read(now());
    assert.equal(st.sessions[0].now.target, 'plăți.md'); assert.equal(st.source.unreadable, 0);
  } finally { h.done(); }
});

test('the start of the turn is found behind megabytes of output', async () => {
  const h = home(); try {
    const s = new Script({ id: ID, t: Date.now() }).ask().use('Edit', { file_path: 'first.js' }).result().use('Bash', { command: 'make' });
    s.result(); s.out[s.out.length - 1].message.content[0].content = 'x'.repeat(6 << 20);
    fs.writeFileSync(h.file, s.text());
    const x = (await source(h.dir).read(now())).sessions[0];
    assert.equal(x.turn.partial, false); assert.equal(x.calls, 2); assert.equal(x.files, 1);
  } finally { h.done(); }
});

test('the open list decides, a reused process number does not', async () => {
  const h = home(); try {
    fs.writeFileSync(h.file, new Script({ id: ID, t: Date.now() }).ask().use('Bash', { command: 'make' }).text());
    fs.mkdirSync(path.join(h.dir, 'sessions'));
    const put = (o) => fs.writeFileSync(path.join(h.dir, 'sessions', '5.json'), JSON.stringify({ sessionId: ID, pid: 5, status: 'busy', statusUpdatedAt: Date.now(), ...o }));
    const read = async (o) => { put(o); const src = source(h.dir); await src.read(now()); await src.registry.pending; src.registry.readAt = 0; return (await src.read(now())).sessions[0]; };
    assert.equal((await read({ procStart: '100' })).status, 'working');
    assert.equal((await read({ procStart: '999999' })).status, 'stopped');
    assert.equal((await read({ pid: 9, procStart: '100' })).status, 'stopped');
  } finally { h.done(); }
});

test('a file in an unknown format is counted as unreadable, not shown as an empty session', async () => {
  const h = home(); try {
    fs.writeFileSync(h.file, '{"kind":"new"}\n{"kind":"format"}\n');
    const st = await source(h.dir).read(now());
    assert.equal(st.source.unreadable, 1); assert.equal(st.sessions.length, 0);
  } finally { h.done(); }
});

test('nothing on the disk is changed by reading', async () => {
  const h = home(); try {
    fs.writeFileSync(h.file, new Script({ id: ID, t: Date.now() }).ask().end().text());
    const look = () => fs.readdirSync(h.dir, { recursive: true }).map(String).sort().join() + fs.readFileSync(h.file, 'utf8') + fs.statSync(h.file).mtimeMs;
    const before = look(); const src = source(h.dir); await src.read(now()); await src.read(now());
    assert.equal(look(), before);
  } finally { h.done(); }
});
