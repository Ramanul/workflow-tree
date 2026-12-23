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

  // -> {kind, step, target}
  function describeCall(name, input) {
    const n = String(name || ''), i = input && typeof input === 'object' ? input : {};
    if (n.startsWith('mcp__')) return { kind: 'connector', step: STEP_OF.connector, target: (n.split('__')[1] || '').replace(/^plugin_/, '').replace(/_/g, ' ').slice(0, 32) };
    let kind = TOOLS[n] || 'other', target = '';
    if (kind === 'shell') {
      const parts = commandParts(i.command), test = testPart(parts);
      if (test) kind = 'test';
      target = programName(test || parts[0]);
    } else if (kind === 'edit' || n === 'Read' || n === 'NotebookRead') target = baseName(i.file_path || i.notebook_path).slice(0, 48);
    else if (n === 'WebFetch') target = hostName(i.url);
    else if (kind === 'other') target = n.replace(/[^\w-]/g, '').slice(0, 24);
    return { kind, step: STEP_OF[kind], target };
  }

  const timeOf = (rec) => { const t = Date.parse(rec && rec.timestamp); return Number.isFinite(t) ? t : 0; };

  // Keeps only the current turn. `partial` = its beginning was not read, so counts are "at least".
  class Turns {
    constructor() {
      Object.assign(this, { sessionId: '', cwd: '', branch: '', title: '', model: '', lastAt: 0, turn: null, records: 0, known: 0 });
    }

    begin(id, at, by, partial) {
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
      this.turn.calls.set(id, Object.assign({ id, at, end: 0, ok: null, batch: batch || id }, describeCall(name, input)));
    }

    tokens() {
      const t = { read: 0, written: 0, cached: 0 };
      if (this.turn) for (const u of this.turn.usage.values()) {
        t.read += (Number(u.input_tokens) || 0) + (Number(u.cache_creation_input_tokens) || 0);
        t.cached += Number(u.cache_read_input_tokens) || 0;
        t.written += Number(u.output_tokens) || 0;
      }
      return t;
    }
  }

  return { STEP, STEP_OF, Turns, describeCall, commandParts, testPart, programName, hostName };
}));
