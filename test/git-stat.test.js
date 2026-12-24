'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { parseGitDiffStat, readGitStat } = require('../core/git-stat');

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
