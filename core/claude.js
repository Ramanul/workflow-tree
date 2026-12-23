'use strict';
// Reads what Claude Code already keeps on this computer. Read-only: files are opened with 'r' and nothing is written,
// sent or started, except one short check of process start times on Windows.
//   ~/.claude/projects/<project>/<session>.jsonl                 what happened in a session (it only grows)
//   ~/.claude/projects/<project>/<session>/subagents/**/agent-*  its helpers
//   ~/.claude/sessions/<pid>.json                                which sessions are open, busy or idle
// The format is not an official interface. A file that cannot be understood is reported as such, not guessed.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { Turns } = require('./parse');
const { build } = require('./state');

const FIRST_READ = 1 << 20, MAX_READ = 64 << 20, CHUNK = 4 << 20;
const RECENT_MS = 24 * 3600000, INDEX_MS = 4000, REGISTRY_MS = 1500, RECHECK_MS = 600000, HELPER_QUIET_MS = 120000, MAX_SESSIONS = 40;
const SESSION_RE = /^([0-9a-f]{8}-[0-9a-f-]{27})\.jsonl$/i;

// One session file, read once from the end back to the start of its current turn, then only what is added.
class SessionFile {
  constructor(file) { this.file = file; this.reset(); }
  reset() { this.offset = 0; this.turns = new Turns(); this.bad = 0; this.ino = null; this.ready = false; }

  async update(stat) {
    if (this.ready && (stat.size < this.offset || (this.ino !== null && this.ino !== stat.ino))) this.reset(); // replaced or cut
    if (this.ready && stat.size === this.offset) return;
    const fh = await fs.promises.open(this.file, 'r');
    try {
      this.ino = stat.ino;
      if (!this.ready) await this.first(fh, stat.size);
      else await this.more(fh, stat.size);
    } finally { await fh.close(); }
  }

  // The start of the turn may be far back (one long command output can fill megabytes): go back until it is found.
  async first(fh, size) {
    for (let span = FIRST_READ; ; span *= 4) {
      const from = Math.max(0, size - span);
      this.turns = new Turns(); this.bad = 0; this.offset = from;
      await this.more(fh, size, from > 0);
      const t = this.turns.turn;
      if (from === 0 || span >= MAX_READ || (t && !t.partial)) break;
    }
    this.ready = true;
  }

  // Only whole lines are read; the unfinished last line waits for the next look.
  async more(fh, size, skipFirst) {
    let rest = Buffer.alloc(0), pos = this.offset, skip = Boolean(skipFirst);
    while (pos < size) {
      const buf = Buffer.alloc(Math.min(CHUNK, size - pos));
      const { bytesRead } = await fh.read(buf, 0, buf.length, pos);
      if (!bytesRead) break;
      pos += bytesRead;
      const data = rest.length ? Buffer.concat([rest, buf.subarray(0, bytesRead)]) : buf.subarray(0, bytesRead);
      let start = 0;
      for (let nl = data.indexOf(10); nl !== -1; nl = data.indexOf(10, start)) {
        if (skip) skip = false; // the cut line at the start of the window
        else this.line(data.toString('utf8', start, nl));
        start = nl + 1;
      }
      rest = Buffer.from(data.subarray(start));
      this.offset = pos - rest.length;
    }
  }

  line(text) {
    if (!text.trim()) return;
    try { this.turns.push(JSON.parse(text)); } catch (_) { this.bad++; }
  }
}

function processExists(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

// pid -> start time in Windows file time; null when the check itself failed. A pid is reused by the system,
// so an old list entry could otherwise point at a stranger's process.
function startTimes(pids) {
  return new Promise((resolve) => {
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const script = `Get-Process -Id ${pids.join(',')} -ErrorAction SilentlyContinue | ForEach-Object { $t = '?'; try { if ($_.StartTime) { $t = $_.StartTime.ToFileTimeUtc() } } catch {}; '{0} {1}' -f $_.Id, $t }; 'done'`;
    execFile(ps, ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, timeout: 15000 }, (_err, out) => {
      const lines = String(out || '').split(/\r?\n/);
      resolve(lines.includes('done') ? new Map(lines.map((l) => l.split(' ')).filter((p) => p.length === 2).map(([id, t]) => [Number(id), t])) : null);
    });
  });
}
function sameStart(a, b) { try { const d = BigInt(a) - BigInt(b); return (d < 0n ? -d : d) <= 20n; } catch (_) { return false; } }

class Registry {
  constructor(dir, o) {
    this.dir = dir; this.exists = o.exists || processExists; this.starts = o.starts || (process.platform === 'win32' ? startTimes : null);
    this.checked = new Map(); this.readAt = 0; this.map = null; this.pending = null;
  }

  // Map sessionId -> {status, alive, statusAt, name}, or null when this computer has no such list
  read(now) {
    if (now - this.readAt < REGISTRY_MS) return this.map;
    this.readAt = now;
    let names;
    try { names = fs.readdirSync(this.dir); } catch (_) { this.map = null; return null; }
    const rows = [];
    for (const n of names) {
      if (!/^\d+\.json$/.test(n)) continue; // the .key files next to them are never opened
      try {
        const j = JSON.parse(fs.readFileSync(path.join(this.dir, n), 'utf8'));
        if (j.sessionId && Number.isInteger(j.pid)) rows.push({ id: j.sessionId, pid: j.pid, start: String(j.procStart || ''), status: String(j.status || ''), statusAt: Number(j.statusUpdatedAt) || 0, name: String(j.name || '').slice(0, 90) });
      } catch (_) { /* being written right now: next look */ }
    }
    this.verify(rows, now);
    const map = new Map();
    for (const r of rows) {
      const c = this.checked.get(r.pid + ':' + r.start);
      const alive = !this.exists(r.pid) ? false : !this.starts || !r.start ? true : c ? c.same : null;
      const old = map.get(r.id);
      if (!old || (alive !== false && (old.alive === false || r.statusAt > old.statusAt))) map.set(r.id, { status: r.status, statusAt: r.statusAt, alive, name: r.name });
    }
    this.map = map;
    return map;
  }

  verify(rows, now) {
    if (!this.starts || this.pending) return;
    const due = rows.filter((r) => { const c = this.checked.get(r.pid + ':' + r.start); return r.start && this.exists(r.pid) && !(c && now - c.at < RECHECK_MS); });
    if (!due.length) return;
    this.pending = this.starts(due.map((r) => r.pid)).then((live) => {
      if (live) for (const r of due) { const t = live.get(r.pid); if (t !== '?') this.checked.set(r.pid + ':' + r.start, { at: now, same: Boolean(t && sameStart(t, r.start)) }); }
    }).catch(() => {}).finally(() => { this.pending = null; });
  }
}

class ClaudeSource {
  constructor(o = {}) {
    this.home = o.home || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
    this.projects = path.join(this.home, 'projects');
    this.registry = new Registry(path.join(this.home, 'sessions'), o);
    this.files = new Map(); this.helperState = new Map(); this.index = []; this.indexAt = 0; this.error = '';
  }

  // All session files, with their time; the list is refreshed every few seconds
  async list(now) {
    if (this.indexAt && now - this.indexAt < INDEX_MS) return;
    this.indexAt = now; this.error = '';
    const found = [];
    let dirs = [];
    try { dirs = (await fs.promises.readdir(this.projects, { withFileTypes: true })).filter((d) => d.isDirectory()); }
    catch (e) { this.error = e.code === 'ENOENT' ? 'missing' : 'denied'; }
    for (const d of dirs) {
      const dir = path.join(this.projects, d.name);
      let names = [];
      try { names = await fs.promises.readdir(dir); } catch (_) { continue; }
      for (const n of names) { const m = SESSION_RE.exec(n); if (m) found.push({ id: m[1], file: path.join(dir, n) }); }
    }
    await Promise.all(found.map(async (f) => { try { f.stat = await fs.promises.stat(f.file); } catch (_) { /* gone */ } }));
    this.index = found.filter((f) => f.stat);
  }

  // Helpers at work now: their file was written recently and does not end with a finished answer
  async helpers(file, now) {
    const root = path.join(file.slice(0, -6), 'subagents');
    const walk = async (dir, depth) => {
      let list = [], out = [];
      try { list = await fs.promises.readdir(dir, { withFileTypes: true }); } catch (_) { return out; }
      for (const e of list) {
        const p = path.join(dir, e.name);
        if (e.isDirectory() && depth < 3) out = out.concat(await walk(p, depth + 1));
        else if (/^agent-.*\.jsonl$/.test(e.name)) out.push(p);
      }
      return out;
    };
    let n = 0;
    for (const p of await walk(root, 0)) {
      let st; try { st = await fs.promises.stat(p); } catch (_) { continue; }
      if (now - st.mtimeMs > HELPER_QUIET_MS) { this.helperState.delete(p); continue; }
      const old = this.helperState.get(p);
      if (!old || old.size !== st.size) this.helperState.set(p, { size: st.size, done: await lastIsAnswer(p, st.size) });
      if (!this.helperState.get(p).done) n++;
    }
    return n;
  }

  async read(now = Date.now()) {
    await this.list(now);
    const reg = this.registry.read(now), items = [];
    const isOpen = (f) => Boolean(reg && reg.has(f.id) && reg.get(f.id).alive !== false);
    const wanted = this.index.filter((f) => isOpen(f) || now - f.stat.mtimeMs <= RECENT_MS)
      .sort((a, b) => isOpen(b) - isOpen(a) || b.stat.mtimeMs - a.stat.mtimeMs).slice(0, MAX_SESSIONS); // open ones are never cut
    let unreadable = 0;
    for (const f of wanted) {
      let s = this.files.get(f.id), stat;
      if (!s || s.file !== f.file) { s = new SessionFile(f.file); this.files.set(f.id, s); }
      try { stat = await fs.promises.stat(f.file); await s.update(stat); } catch (_) { unreadable++; continue; }
      if (s.turns.records + s.bad > 0 && !s.turns.known) { unreadable++; continue; } // not the format we know
      if (!s.turns.known) continue; // still empty
      // Not in the list of open sessions: closed. Unless it was written a moment ago, then the list may simply be behind.
      const entry = !reg ? null : reg.get(f.id) || (now - stat.mtimeMs > 10000 ? { alive: false, status: '', statusAt: 0, name: '' } : null);
      items.push({ id: f.id.slice(0, 8), turns: s.turns, reg: entry, helpers: await this.helpers(f.file, now), fileAt: stat.mtimeMs });
    }
    for (const id of this.files.keys()) if (!wanted.some((f) => f.id === id)) this.files.delete(id);
    return build(items, { tool: 'claude-code', found: this.error !== 'missing', error: this.error, dir: this.projects, unreadable, list: Boolean(reg) }, now, false);
  }
}

async function lastIsAnswer(file, size) {
  const len = Math.min(size, 256 << 10), buf = Buffer.alloc(len), fh = await fs.promises.open(file, 'r');
  try { await fh.read(buf, 0, len, size - len); } finally { await fh.close(); }
  const lines = buf.toString('utf8').split('\n').filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    let j; try { j = JSON.parse(lines[i]); } catch (_) { continue; }
    if (j.type === 'assistant') return Boolean(j.message && j.message.stop_reason === 'end_turn');
    if (j.type === 'user') return false;
  }
  return false;
}

module.exports = { ClaudeSource, SessionFile, Registry, sameStart };
