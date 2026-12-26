'use strict';
// Read-only git diff --stat reader with short cache and strict sensitive filename redaction.
// Never returns file contents or absolute paths.
const { execFile } = require('child_process');
const { isSensitiveName } = require('./parse');

const CACHE_MS = 5000;
const SHARE = 20; // on a big project git needs longer, so it is asked less often: at most 1/20 of the time
const MAX_FILES = 10;
const cache = new Map();
// Truly read-only: without autoRefreshIndex=false, `git diff` rewrites .git/index, and stopping it half way can leave a
// lock file behind. No diff or text program from the project's git settings is started either.
const ARGS = ['--no-optional-locks', '-c', 'diff.autoRefreshIndex=false', '-c', 'core.fsmonitor=false', 'diff', '--stat', '--no-color', '--no-ext-diff', '--no-textconv'];

function baseName(p) {
  return String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';
}

function parseGitDiffStat(output) {
  const lines = String(output || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  const files = [];
  let summary = '';
  for (const line of lines) {
    if (/\d+ files? changed/.test(line)) { summary = line.slice(0, 80); continue; }
    const m = /^(.+?)\s*\|\s*(\d+)\s*([+-]*)$/.exec(line);
    if (!m) continue;
    if (files.length >= MAX_FILES) continue;
    const raw = baseName(m[1].trim());
    const safe = !raw || isSensitiveName(raw) ? '[redacted]' : raw.slice(0, 48);
    files.push({ file: safe, changes: Number(m[2]) || 0 });
  }
  if (!files.length && !summary) return null;
  return { files, summary };
}

function readGitStat(cwd, now = Date.now()) {
  const dir = String(cwd || '').trim();
  if (!dir) return Promise.resolve(null);
  const hit = cache.get(dir);
  if (hit && (hit.busy || now - hit.at < hit.keep)) return hit.val; // several sessions in one folder share one answer
  const t0 = performance.now(), mine = { at: now, keep: CACHE_MS, busy: true, val: null };
  mine.val = new Promise((resolve) => {
    execFile('git', ['-C', dir, ...ARGS], { windowsHide: true, timeout: 1500, maxBuffer: 65536 }, (err, out) => {
      mine.busy = false; mine.keep = Math.max(CACHE_MS, (performance.now() - t0) * SHARE);
      resolve(err ? null : parseGitDiffStat(out));
    });
  });
  cache.delete(dir); cache.set(dir, mine);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  return mine.val;
}

module.exports = { parseGitDiffStat, readGitStat, CACHE_MS, MAX_FILES };
