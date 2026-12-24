'use strict';
// Turns the records of one Claude Code session file into facts about its current turn.
// Pure: no disk, no clock, no guesses. It never keeps message text, file contents or full commands;
// only the tool, a short name of what it touched (file name, program, site), times, counts and results.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WTParse = api;
}(typeof self !== 'undefined' ? self : this, function () {
  // The steps of the tree. 0 (tools found) and 1 (your request) are not tool calls.
  const STEP = { FOUND: 0, REQUEST: 1, LOOKUP: 2, READ: 3, THINK: 4, EDIT: 5, RUN: 6, TEST: 7 };

  const TOOLS = {
    WebSearch: 'web', WebFetch: 'web',
    Agent: 'helper', Task: 'helper',
    Read: 'read', Grep: 'read', Glob: 'read', LS: 'read', NotebookRead: 'read',
    TodoWrite: 'plan', TaskCreate: 'plan', TaskUpdate: 'plan', EnterPlanMode: 'plan',
    ExitPlanMode: 'question', AskUserQuestion: 'question',
    Edit: 'edit', MultiEdit: 'edit', Write: 'edit', NotebookEdit: 'edit',
    Bash: 'shell', PowerShell: 'shell',
  };
  const STEP_OF = { web: 2, helper: 2, read: 3, plan: 4, question: 4, edit: 5, shell: 6, connector: 6, other: 6, test: 7 };

  // A command counts as a test only when one of its parts STARTS with a known test or check program,
  // so `echo "test"` is not one. A test hidden inside a custom script stays a plain command.
  const PREFIX = '(?:(?:npx|bunx|pnpm exec|yarn|uv run|poetry run|pipenv run|bundle exec|python3? -m|py -m) )?';
  const TEST_RES = [
    new RegExp('^' + PREFIX + '(?:jest|vitest|mocha|ava|pytest|unittest|tox|nox|rspec|phpunit|ctest|eslint|tsc|ruff|mypy|pyright|flake8|biome|golangci-lint|shellcheck)(?: |$)'),
    new RegExp('^' + PREFIX + '(?:playwright test|cypress run)(?: |$)'),
    /^(?:npm|pnpm|yarn|bun)(?: run)? (?:test|t|lint|typecheck|type-check|check|e2e)(?:[:\w-]*)(?: |$)/,
    /^(?:cargo|go|dotnet|mvn|mvnw|gradle|gradlew|swift|mix|deno|make|just|rake|flutter|dart) (?:test|check|verify|lint|clippy|vet)(?: |$)/,
    /^node (?:--?[\w=-]+ )*--test(?: |$)/,
    /^(?:node|python3?|py) (?:-\w+ )*(?:\S*[\\/])?(?:test_[\w-]+|[\w-]+[._-](?:test|spec|selftest)|selftest[\w-]*)\.(?:[cm]?js|ts|py)(?: |$)/,
  ];

  // The parts of a shell line, without variable assignments, folder changes and paths in front of the program.
  function commandParts(command) {
    return String(command || '').split(/&&|\|\||[;|\n]/).map((p) => p.trim()
      .replace(/^(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|\S*)\s+)+/, '')
      .replace(/^(?:sudo|time|env|exec|command|&)\s+/, '')
      .replace(/^"([^"]+)"/, (m, p1) => p1.replace(/\s/g, '_'))
      .replace(/^\S*[\\/](?=[^\\/\s]+(?:\s|$))/, '')
      .replace(/^([\w.-]+)\.(?:exe|cmd|bat)(?=\s|$)/i, '$1')
      .replace(/\s+/g, ' '))
      .filter((p) => p && !/^(?:cd|pushd|popd|set|export|source|\.|true|:|#.*)(?: |$)/.test(p));
  }
  const testPart = (parts) => parts.find((p) => TEST_RES.some((re) => re.test(p))) || '';
  function programName(part) {
    const words = String(part || '').split(' ');
    const name = (words[0] || '').replace(/[^\w.+-]/g, '').slice(0, 24);
    // `git commit`, `npm install`: the second word says what happens and cannot hold a secret
    const sub = /^(?:git|npm|pnpm|yarn|bun|npx|docker|cargo|go|dotnet|pip|uv|gh|kubectl)$/.test(name) && /^[a-z][a-z-]{1,15}$/.test(words[1] || '') ? ' ' + words[1] : '';
    return name + sub;
  }

  const baseName = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';
  function hostName(url) {
    const m = /^[a-z]+:\/\/(?:[^@/]*@)?([^/:?#]+)/i.exec(String(url || ''));
    return m ? m[1].replace(/^www\./, '').slice(0, 40) : '';
  }

  // Deterministic 32-bit FNV-1a hash (8 lowercase hex chars) for collision keys without leaking full paths.
  function fnv1a(str) {
    const s = String(str || '');
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  const SENSITIVE_RES = [
    /^\.env(?:\.|$)/i,
    /^id_(?:rsa|ed25519|ecdsa|dsa)(?:\.|$)/i,
    /\.(?:pem|key|p12|pfx|kdbx|jks|keystore)$/i,
    /(?:^|[_.-])(?:secret|secrets|credentials|apikey|api[_-]?key|token)(?:[_.-]|$)/i,
    /^(?:oauth_creds|auth|netrc|\.netrc|\.npmrc|\.pypirc)(?:\.json)?$/i,
  ];
  function isSensitiveName(name) {
    const base = baseName(name);
    if (!base) return false;
    return SENSITIVE_RES.some((re) => re.test(base));
  }

  function normFileKey(rawPath, cwd) {
    const p = String(rawPath || '').trim();
    if (!p) return '';
    const isAbs = /^[a-zA-Z]:[\\/]/.test(p) || p.startsWith('/') || p.startsWith('\\\\');
    const c = String(cwd || '').trim().replace(/\\/g, '/').replace(/\/+$/, '');
    const joined = isAbs || !c ? p.replace(/\\/g, '/') : c + '/' + p.replace(/\\/g, '/').replace(/^\.\//, '');
    const parts = [];
    for (const seg of joined.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') { if (parts.length) parts.pop(); continue; }
      parts.push(seg);
    }
    return fnv1a(parts.join('/').toLowerCase());
  }

  const MAX_HISTORY = 50;

  // -> {kind, step, target, fileKey, sensitive}
  function describeCall(name, input, cwd) {
    const n = String(name || ''), i = input && typeof input === 'object' ? input : {};
    if (n.startsWith('mcp__')) return { kind: 'connector', step: STEP_OF.connector, target: (n.split('__')[1] || '').replace(/^plugin_/, '').replace(/_/g, ' ').slice(0, 32), fileKey: '', sensitive: false };
    let kind = TOOLS[n] || 'other', target = '', fileKey = '';
    if (kind === 'shell') {
      const parts = commandParts(i.command), test = testPart(parts);
      if (test) kind = 'test';
      target = programName(test || parts[0]);
    } else if (kind === 'edit' || n === 'Read' || n === 'NotebookRead') {
      const fp = i.file_path || i.notebook_path || '';
      target = baseName(fp).slice(0, 48);
      fileKey = normFileKey(fp, cwd);
    } else if (n === 'WebFetch') target = hostName(i.url);
    else if (kind === 'other') target = n.replace(/[^\w-]/g, '').slice(0, 24);
    return { kind, step: STEP_OF[kind], target, fileKey, sensitive: (kind === 'edit' || n === 'Read' || n === 'NotebookRead') ? isSensitiveName(target) : false };
  }

  const timeOf = (rec) => { const t = Date.parse(rec && rec.timestamp); return Number.isFinite(t) ? t : 0; };

  function usageTokens(usageMap) {
    const t = { read: 0, written: 0, cached: 0 };
    if (usageMap) for (const u of usageMap.values()) {
      t.read += (Number(u.input_tokens) || 0) + (Number(u.cache_creation_input_tokens) || 0);
      t.cached += Number(u.cache_read_input_tokens) || 0;
      t.written += Number(u.output_tokens) || 0;
    }
    return t;
  }

  // Keeps the current turn and a bounded metadata-only history ring of finished turns (no prompts, code or full paths).
  class Turns {
    constructor() {
      Object.assign(this, { sessionId: '', cwd: '', branch: '', title: '', model: '', lastAt: 0, turn: null, history: [], records: 0, known: 0 });
    }

    archive(prev, nextAt) {
      if (!prev || (!prev.calls.size && !prev.thought)) return;
      const calls = Array.from(prev.calls.values());
      const files = [];
      for (const c of calls) {
        if (c.kind === 'edit' && c.ok === true && c.target) {
          const safe = c.sensitive ? '[redacted]' : c.target;
          if (!files.includes(safe) && files.length < 12) files.push(safe);
        }
      }
      this.history.push({
        at: prev.at,
        endAt: prev.stopAt || this.lastAt || nextAt || prev.at,
        by: prev.by,
        partial: Boolean(prev.partial),
        model: this.model || '',
        calls: calls.length,
        fails: calls.filter((c) => c.ok === false).length,
        edits: files.length,
        files,
        tokens: usageTokens(prev.usage),
        interrupted: Boolean(prev.interrupted),
      });
      if (this.history.length > MAX_HISTORY) this.history.splice(0, this.history.length - MAX_HISTORY);
    }

    begin(id, at, by, partial) {
      if (this.turn) this.archive(this.turn, at);
      this.turn = { id: id || '', at, by, partial: Boolean(partial), calls: new Map(), usage: new Map(), stop: '', stopAt: 0, thought: false, interrupted: false };
    }

    push(rec) {
      if (!rec || typeof rec !== 'object') return;
      this.records++;
      if (rec.type === 'custom-title' && rec.customTitle) { this.title = String(rec.customTitle).slice(0, 90); this.known++; return; }
      if (rec.type === 'agent-name' && rec.agentName && !this.title) { this.title = String(rec.agentName).slice(0, 90); this.known++; return; }
      if (rec.type !== 'user' && rec.type !== 'assistant' && rec.type !== 'call-started') return;
      if (rec.isSidechain) return; // helpers have their own files
      this.known++;
      const at = timeOf(rec);
      if (at > this.lastAt) this.lastAt = at;
      if (rec.sessionId) this.sessionId = rec.sessionId;
      if (rec.cwd) this.cwd = rec.cwd;
      if (rec.gitBranch) this.branch = rec.gitBranch;
      if (rec.type === 'call-started') { this.call(rec.toolUseId, rec.name, rec.input, at, ''); return; }
      const msg = rec.message && typeof rec.message === 'object' ? rec.message : {};
      const parts = Array.isArray(msg.content) ? msg.content.filter((x) => x && typeof x === 'object') : [];
      if (rec.type === 'user') this.user(rec, msg, parts, at); else this.assistant(msg, parts, at);
    }

    user(rec, msg, parts, at) {
      const results = parts.filter((x) => x.type === 'tool_result');
      if (results.length) {
        if (!this.turn) this.begin(rec.promptId, at, 'unknown', true);
        for (const r of results) {
          const c = this.turn.calls.get(r.tool_use_id);
          if (c) { c.end = at; c.ok = r.is_error !== true; }
        }
        this.turn.stop = '';
        return;
      }
      if (rec.isMeta) return; // notes the tool adds for itself
      const text = typeof msg.content === 'string' ? msg.content : parts.filter((x) => x.type === 'text').map((x) => x.text || '').join(' ');
      if (/^\s*\[Request interrupted/.test(text)) { if (this.turn) { this.turn.interrupted = true; this.turn.stopAt = at; } return; }
      if (this.turn && rec.promptId && rec.promptId === this.turn.id) { this.turn.stop = ''; return; } // a message added while it works
      const origin = rec.origin && rec.origin.kind ? rec.origin.kind : rec.turnOrigin;
      const human = origin ? origin === 'human' : !/^\s*<[a-z-]+>/.test(text);
      this.begin(rec.promptId, at, human ? 'you' : 'auto', false);
    }

    assistant(msg, parts, at) {
      if (!this.turn) this.begin('', at, 'unknown', true);
      if (msg.model && msg.model !== '<synthetic>') this.model = msg.model;
      if (msg.usage && msg.id) this.turn.usage.set(msg.id, msg.usage); // the same numbers are repeated on every line of a message
      for (const p of parts) {
        this.turn.thought = true; // whatever it wrote, the model worked for it
        if (p.type === 'tool_use') this.call(p.id, p.name, p.input, at, msg.id);
      }
      this.turn.stop = msg.stop_reason || '';
      if (msg.stop_reason === 'end_turn') this.turn.stopAt = at;
    }

    call(id, name, input, at, batch) {
      if (!id) return;
      if (!this.turn) this.begin('', at, 'unknown', true);
      const old = this.turn.calls.get(id);
      if (old) { if (batch) old.batch = batch; return; }
      this.turn.calls.set(id, Object.assign({ id, at, end: 0, ok: null, batch: batch || id }, describeCall(name, input, this.cwd)));
    }

    tokens() {
      return usageTokens(this.turn && this.turn.usage);
    }
  }

  return { STEP, STEP_OF, Turns, describeCall, commandParts, testPart, programName, hostName, fnv1a, isSensitiveName, normFileKey, MAX_HISTORY };
}));
