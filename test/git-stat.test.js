'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { parseGitDiffStat, readGitStat } = require('../core/git-stat');
const { MultiSource } = require('../core/sources');
const { ClaudeSource } = require('../core/claude');
const { Script } = require('./helpers');

test('parseGitDiffStat extracts safe basenames and redacts sensitive files', () => {
  const sample = [
    ' ui/app.js | 12 ++++++------',
    ' .env.local | 2 ++',
    ' secrets/id_rsa | 5 +++++',
    ' 3 files changed, 13 insertions(+), 6 deletions(-)',
  ].join('\n');
  const r = parseGitDiffStat(sample);
  assert.deepEqual(r.files, [
    { file: 'app.js', changes: 12 },
    { file: '[redacted]', changes: 2 },
    { file: '[redacted]', changes: 5 },
  ]);
  assert.equal(r.summary, '3 files changed, 13 insertions(+), 6 deletions(-)');
});

test('readGitStat returns null cleanly on non-git folder', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-nogit-'));
  try {
    assert.equal(await readGitStat(tmp), null);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

const git = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-git-'));
  git(dir, 'init', '-q'); git(dir, 'config', 'core.autocrlf', 'false');
  for (const f of ['a.txt', 'b.txt']) fs.writeFileSync(path.join(dir, f), 'one\n');
  git(dir, 'add', 'a.txt', 'b.txt'); git(dir, 'commit', '-q', '-m', 'x');
  return dir;
}

test('reading the changes never writes in the project, and one folder is read once for all its sessions', async () => {
  const dir = project();
  try {
    fs.writeFileSync(path.join(dir, 'a.txt'), 'one\ntwo\n');
    fs.utimesSync(path.join(dir, 'b.txt'), new Date(1e12), new Date(1e12)); // same text, other time: plain `git diff` would rewrite the index here
    const index = path.join(dir, '.git', 'index'), before = fs.readFileSync(index), stamp = fs.statSync(index).mtimeMs;
    const first = readGitStat(dir), second = readGitStat(dir);
    assert.equal(first, second, 'two sessions in the same folder must share one git process');
    assert.deepEqual((await first).files, [{ file: 'a.txt', changes: 1 }]);
    assert.ok(before.equals(fs.readFileSync(index)), 'the index was rewritten');
    assert.equal(fs.statSync(index).mtimeMs, stamp);
    assert.equal(fs.existsSync(index + '.lock'), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('git is asked only about the session that is open on screen, and only for a short while', async () => {
  const dir = project(), home = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-home-'));
  try {
    fs.writeFileSync(path.join(dir, 'a.txt'), 'one\ntwo\n');
    const now = Date.now(), at = path.join(home, 'projects', 'p'); fs.mkdirSync(at, { recursive: true }); fs.mkdirSync(path.join(home, 'sessions'));
    for (const [i, id] of ['aaaaaaaa-2222-3333-4444-555555555555', 'bbbbbbbb-2222-3333-4444-555555555555'].entries()) {
      fs.writeFileSync(path.join(at, id + '.jsonl'), new Script({ id, cwd: dir, t: now - 4000 }).ask().use('Edit', { file_path: 'a.txt' }).text());
      fs.writeFileSync(path.join(home, 'sessions', (7 + i) + '.json'), JSON.stringify({ pid: 7 + i, sessionId: id, cwd: dir, startedAt: 1, procStart: '100', status: 'busy', statusUpdatedAt: now }));
    }
    const s = new MultiSource({ claude: new ClaudeSource({ home, exists: () => true, starts: async (p) => new Map(p.map((x) => [x, '100'])) }) });
    const seen = async (at) => { return (await s.read(at)).sessions.filter((x) => x.gitStat).map((x) => x.id); };
    assert.deepEqual(await seen(now), []);
    assert.equal(s.wantGit('aaaaaaaa', now), true);
    assert.equal(s.wantGit('aaaaaaaa', now + 1), false, 'a repeated wish is not a new one');
    assert.equal(s.wantGit('../x', now), false);
    assert.deepEqual(await seen(now + 2), ['aaaaaaaa']);
    assert.deepEqual(await seen(now + 60000), []);
  } finally { for (const d of [dir, home]) fs.rmSync(d, { recursive: true, force: true }); }
});
