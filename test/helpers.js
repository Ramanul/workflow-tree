'use strict';
// Builds session records in the shape Claude Code writes them (structure only; every text here is made up).
const T0 = Date.parse('2026-01-05T10:00:00.000Z');
class Script {
  constructor(o = {}) { Object.assign(this, { id: '11111111-2222-3333-4444-555555555555', cwd: '/home/ana/shop', branch: 'main', t: T0, n: 0, prompt: 0, out: [] }, o); }
  base(type) { return { type, sessionId: this.id, cwd: this.cwd, gitBranch: this.branch, isSidechain: false, timestamp: new Date(this.t).toISOString() }; }
  wait(ms) { this.t += ms; return this; }
  add(r) { this.out.push(r); return this; }
  ask(text = 'please', origin = 'human') { this.prompt++; return this.add({ ...this.base('user'), promptId: 'p' + this.prompt, origin: { kind: origin }, message: { role: 'user', content: text } }); }
  say(content, stop, usage) { this.n++; return this.add({ ...this.base('assistant'), message: { id: 'm' + this.n, model: 'claude-x', content, stop_reason: stop || 'tool_use', usage: usage || { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 1 } } }); }
  use(name, input, id) { this.last = id || 'c' + (this.n + 1); return this.say([{ type: 'tool_use', id: this.last, name, input: input || {} }]); }
  result(ok = true, id) { return this.add({ ...this.base('user'), promptId: 'p' + this.prompt, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id || this.last, is_error: !ok, content: 'x' }] } }); }
  end() { return this.say([{ type: 'text', text: 'done' }], 'end_turn'); }
  text() { return this.out.map((r) => JSON.stringify(r)).join('\n') + '\n'; }
}
module.exports = { Script, T0 };
