'use strict';
// Combines ClaudeSource with optional opt-in OtlpReceiver and read-only git diff --stat metadata.
// Keeps full session cwd paths strictly inside the main process (never serialized into state).
const { ClaudeSource } = require('./claude');
const { OtlpReceiver } = require('./otlp');
const { readGitStat } = require('./git-stat');
const { build } = require('./state');

const GIT_WISH_MS = 5000;

class MultiSource {
  constructor(o = {}) {
    this.claude = o.claude || new ClaudeSource(o);
    this.otlp = o.otlp || new OtlpReceiver();
    this.git = new Map(); // sessions whose changed files somebody is looking at right now, and until when
    this.cwdById = new Map();
  }

  cwdOf(sessionId) {
    return this.cwdById.get(String(sessionId || '')) || '';
  }

  // Git is asked only about a session that is open on screen. The page repeats the wish while it shows it.
  wantGit(sessionId, now = Date.now()) {
    const id = String(sessionId || '');
    if (!/^[\w-]{1,40}$/.test(id)) return false;
    const fresh = !(this.git.get(id) > now);
    this.git.set(id, now + GIT_WISH_MS);
    if (this.git.size > 20) this.git.delete(this.git.keys().next().value);
    return fresh;
  }

  async read(now = Date.now()) {
    const base = await this.claude.read(now);
    const items = [];
    this.cwdById.clear();

    for (const f of this.claude.index || []) {
      const s = this.claude.files.get(f.id);
      if (!s || !s.turns || !s.turns.known) continue;
      const shortId = f.id.slice(0, 8);
      if (s.turns.cwd) this.cwdById.set(shortId, s.turns.cwd);
      const reg = this.claude.registry.map;
      const entry = !reg ? null : reg.get(f.id) || (now - (f.stat ? f.stat.mtimeMs : 0) > 10000 ? { alive: false, status: '', statusAt: 0, name: '' } : null);
      items.push({
        id: shortId,
        agent: 'claude-code',
        turns: s.turns,
        reg: entry,
        helpers: 0,
        fileAt: f.stat ? f.stat.mtimeMs : now,
      });
    }

    // Reuse helper counts computed by ClaudeSource.read() to avoid double-walking subagents.
    const helperMap = new Map((base.sessions || []).map((s) => [s.id, s.helpers || 0]));
    for (const item of items) item.helpers = helperMap.get(item.id) || 0;

    const otlpItems = this.otlp.server ? this.otlp.items(now) : [];
    const allItems = items.concat(otlpItems);

    await Promise.all(items.map(async (it) => {
      const cwd = this.git.get(it.id) > now && this.cwdById.get(it.id);
      if (cwd && it.reg && it.reg.alive !== false) it.gitStat = await readGitStat(cwd, now);
    }));

    const agents = ['claude-code'];
    for (const it of otlpItems) {
      const tag = 'otlp:' + it.agent;
      if (!agents.includes(tag)) agents.push(tag);
    }
    const source = Object.assign({}, base.source, {
      tools: agents,
      otlpOn: Boolean(this.otlp.server),
    });
    return build(allItems, source, now, false);
  }

  stopOtlp() {
    return this.otlp.stop();
  }
}

module.exports = { MultiSource };
