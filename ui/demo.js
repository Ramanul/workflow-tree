'use strict';
// The example. Three invented sessions written in the same format as the real files and read by the same code
// (core/parse.js, core/state.js), so the example cannot look better than the real thing. Its state always says demo: true.
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('../core/parse') : root.WTParse, node ? require('../core/state') : root.WTState);
  if (node) module.exports = api; else root.WTDemo = api;
}(typeof self !== 'undefined' ? self : this, function (P, S) {
  const NAMES = { ro: ['Magazin online: coșul de cumpărături', 'Aplicație de rețete', 'Site de prezentare'], en: ['Online shop: the cart', 'Recipe app', 'Portfolio site'] };
  // [seconds, tool, input, seconds it takes, worked?]; tool null = thinking; 'end' = finished answer
  const PLANS = [
    { project: 'shop', branch: 'cart', from: -64, steps: [
      [3, 'Read', { file_path: 'cart.js' }, 2, true], [2, 'Grep', { pattern: 'total' }, 1, true], [3, 'WebFetch', { url: 'https://developer.mozilla.org/' }, 4, true],
      [4, 'Edit', { file_path: 'cart.js' }, 2, true], [2, 'Edit', { file_path: 'cart.css' }, 2, true], [2, 'Bash', { command: 'npm test' }, 9, false],
      [6, 'Read', { file_path: 'cart.test.js' }, 2, true], [4, 'Edit', { file_path: 'cart.js' }, 2, true], [2, 'Bash', { command: 'npm test' }, 9, true],
      [5, 'Bash', { command: 'git commit -m x' }, 3, true], [6, 'Read', { file_path: 'checkout.js' }, 3, true], [7, 'Edit', { file_path: 'checkout.js' }, 3, true],
      [3, 'Bash', { command: 'npm test' }, 10, true], [6, 'Read', { file_path: 'README.md' }, 3, true], [5, 'Edit', { file_path: 'README.md' }, 4, true], [8, 'end']] },
    { project: 'recipes', branch: 'main', from: -31, steps: [
      [4, 'Glob', { pattern: '**/*.py' }, 1, true], [2, 'Read', { file_path: 'recipes.py' }, 2, true], [6, 'Agent', {}, 14, true], [5, 'mcp__github__get_issue', {}, 3, true],
      [6, 'Edit', { file_path: 'search.py' }, 3, true], [3, 'Bash', { command: 'python app.py' }, 11, true], [5, 'Edit', { file_path: 'search.py' }, 3, true],
      [3, 'Bash', { command: 'pytest -q' }, 12, true], [9, 'WebSearch', { query: 'x' }, 5, true], [6, 'Edit', { file_path: 'menu.py' }, 4, true], [4, 'Bash', { command: 'pytest -q' }, 12, true], [8, 'end']] },
    { project: 'portfolio', branch: '', from: -190, steps: [
      [5, 'Read', { file_path: 'index.html' }, 2, true], [6, 'Edit', { file_path: 'index.html' }, 3, true], [3, 'Edit', { file_path: 'style.css' }, 3, true], [6, 'end']] },
  ];

  function records(plan, i, t0, now, lang) {
    const id = 'demo-' + i, out = [], T = (s) => t0 + s * 1000;
    const base = (type, at) => ({ type, sessionId: id, cwd: '/home/me/' + plan.project, gitBranch: plan.branch, timestamp: new Date(at).toISOString() });
    let t = plan.from, n = 0;
    out.push([-1e9, { type: 'custom-title', customTitle: NAMES[lang][i] }], [t, { ...base('user', T(t)), promptId: 'd', origin: { kind: 'human' }, message: { content: 'x' } }]);
    for (const [pause, tool, input, takes, ok] of plan.steps) {
      t += pause; n++;
      const say = (content, stop) => out.push([t, { ...base('assistant', T(t)), message: { id: id + n, model: 'example-model', content, stop_reason: stop, usage: { input_tokens: 900 + 37 * n, output_tokens: 240 + 61 * n, cache_read_input_tokens: 14000 + 900 * n } } }]);
      if (tool === 'end') { say([{ type: 'text', text: '' }], 'end_turn'); break; }
      say([{ type: 'tool_use', id: id + ':' + n, name: tool, input }], 'tool_use');
      t += takes;
      out.push([t, { ...base('user', T(t)), promptId: 'd', message: { content: [{ type: 'tool_result', tool_use_id: id + ':' + n, is_error: !ok }] } }]);
    }
    return out.filter(([s]) => T(s) <= now).map(([, r]) => r);
  }

  // Until the last one has finished, and a little longer so its end can be read
  const LENGTH = 1000 * (12 + Math.max(...PLANS.map((p) => p.from + p.steps.reduce((a, x) => a + x[0] + (x[3] || 0), 0))));

  function create(start) {
    let t0 = start;
    return {
      // The state at the moment `now`; the story starts over after everything has finished
      read(now, lang) {
        if (now - t0 > LENGTH || now < t0) t0 = now;
        const items = PLANS.map((plan, i) => {
          const r = records(plan, i, t0, now, lang), turns = new P.Turns();
          r.forEach((x) => turns.push(x));
          const done = Boolean(turns.turn && turns.turn.stop === 'end_turn');
          const helpers = turns.turn ? Array.from(turns.turn.calls.values()).filter((c) => c.kind === 'helper' && !c.end).length : 0;
          return { id: 'demo-' + i, turns, reg: { status: done ? 'idle' : 'busy', alive: true, statusAt: now, name: '' }, helpers, fileAt: now };
        });
        return S.build(items, { tool: 'claude-code', found: true, error: '', dir: '', unreadable: 0, list: true }, now, true);
      },
    };
  }
  return { create, NAMES };
}));
