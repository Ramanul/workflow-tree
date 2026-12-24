'use strict';
// Read-only git diff --stat reader with short cache and strict sensitive filename redaction.
// Never returns file contents or absolute paths.
const { execFile } = require('child_process');
const { isSensitiveName } = require('./parse');

const CACHE_MS = 5000;
const MAX_FILES = 10;
const cache = new Map();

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
  if (hit && now - hit.at < CACHE_MS) return Promise.resolve(hit.val);
  return new Promise((resolve) => {
    execFile('git', ['-C', dir, 'diff', '--stat', '--no-color'], { windowsHide: true, timeout: 1500, maxBuffer: 65536 }, (err, out) => {
      const val = err ? null : parseGitDiffStat(out);
      cache.set(dir, { at: now, val });
      if (cache.size > 40) cache.delete(cache.keys().next().value);
      resolve(val);
    });
  });
}

module.exports = { parseGitDiffStat, readGitStat, CACHE_MS, MAX_FILES };
