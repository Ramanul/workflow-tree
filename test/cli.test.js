'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseArgs } = require('../bin/workflow-tree');
const { MultiSource } = require('../core/sources');

test('parseArgs accepts --dir=<path> and --dir <path> along with other flags', () => {
  const a = parseArgs(['--dir=/tmp/claude-wsl', '--port=4810', '--no-open']);
  assert.equal(a.dir, '/tmp/claude-wsl');
  assert.equal(a.port, 4810);
  assert.equal(a.open, false);

  const b = parseArgs(['--dir', 'C:\\wsl-claude', '--otlp=4319', '--budget=5']);
  assert.equal(b.dir, 'C:\\wsl-claude');
  assert.equal(b.otlp, true);
  assert.equal(b.otlpPort, 4319);
  assert.equal(b.budget, 5);

  const c = parseArgs(['--dir']);
  assert.equal(c.dir, '');
});

test('MultiSource respects custom home directory without reading real ~/.claude', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-cli-dir-'));
  try {
    const src = new MultiSource({ home: tmp });
    assert.equal(src.claude.home, tmp);
    const snap = await src.read();
    assert.ok(snap && Array.isArray(snap.sessions));
    assert.equal(snap.sessions.length, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
