// ui/art-dom.js — living themes on the ordinary page parts (cards, buttons, bars, side panel).
// The parts keep their text, clicks and state classes; art-skins.css only makes their boxes clear, and this file
// lays the same living thread and knots under them, where they stand on the screen right now.
// Colours come from the state class, never from the theme: green ok, amber warn, red fail; what runs has the colour
// of its own flow (flow-colors.js), the same as in the other windows.
(function (g) {
  'use strict';
  const C = { work: '#60a5fa', run: '#38bdf8', ok: '#34d399', warn: '#fbbf24', fail: '#f43f5e', idle: '#64748b', soft: '#94a3b8', violet: '#a78bfa', cyan: '#22d3ee' };
  const has = (el, ...n) => n.some((x) => el.classList.contains(x));
  const F = (rgb, energy, w, more) => Object.assign({ rgb, energy, w }, more);

  const flowOf = (el) => (g.WTFlow && el.dataset && el.dataset.runId ? g.WTFlow.of({ runId: el.dataset.runId })[0] : '') || '';
  const onlyFlow = () => { const l = g.WTFlow ? g.WTFlow.list() : []; return l.length === 1 ? l[0].color : C.work; };

  // one entry = [selector, (element) => frame | null]; frame: {rgb, energy, w, r, flow, dash, dim, knot}
  // knot: {at: selector inside | 'left', state, r}: the theme's living node in place of the flat dot
  const card = (el) => {
    const st = has(el, 'tone-running') ? 'running' : has(el, 'tone-ok') ? 'ok' : has(el, 'tone-fail') ? 'fail' : has(el, 'tone-waiting') ? 'pending' : 'idle';
    const own = st === 'running' ? flowOf(el) : '';
    if ((el.__flow || '') !== own && el.style) { el.__flow = own; if (own) el.style.setProperty('--flow', own); else el.style.removeProperty('--flow'); }
    const rgb = own ? own : has(el, 'tone-orphan') ? C.violet : { running: C.work, ok: C.ok, fail: C.fail, pending: C.warn, idle: C.idle }[st];
    const pick = has(el, 'is-selected', 'is-highlighted', 'is-related'), q = own ? g.WTFlow.look(own) : null; // its frame lights up with its thread
    return F(rgb, pick ? 1 : { running: q ? 0.2 + 0.25 * q.energy + 0.4 * q.flare : 0.5, ok: 0.42, fail: 0.8, pending: 0.55, idle: 0.2 }[st], pick ? 6.5 : 5, { r: 10, sway: 1.3, dim: has(el, 'is-dimmed') ? 0.65 : pick || !g.WTView ? 0 : 1 - g.WTView.fade(has(el, 'is-contention') ? 'fail' : st), knot: { at: 'left', state: st, r: 11 } });
  };
  const lock = (el) => {
    const st = has(el, 'is-free') ? 'ok' : has(el, 'is-busy', 'is-stale') ? 'warn' : has(el, 'is-fail', 'is-contention') ? 'fail' : 'idle';
    return F({ ok: C.ok, warn: C.warn, fail: C.fail, idle: C.idle }[st], st === 'idle' ? 0.2 : 0.5, 3, { r: 8, dim: g.WTView ? 1 - g.WTView.fade(has(el, 'is-busy') ? 'busy' : st) : 0, knot: { at: '.forest-lock-dot', state: st, r: 7.5 } });
  };
  const pressed = (el) => has(el, 'active') || el.getAttribute('aria-pressed') === 'true';
  const button = (el) => F(pressed(el) ? C.cyan : C.soft, pressed(el) ? 0.95 : 0.22, pressed(el) ? 3.6 : 2.6, { r: 99, flow: false });
  const sev = (el) => (has(el, 'sev-3') ? C.fail : has(el, 'sev-2') ? C.warn : C.run);
  const box = (rgb, energy, w, r) => () => F(rgb, energy, w, { r });

  const ZONES = [
    // [container, how its glass looks, edges with a strand, [parts]]
    { root: '.titlebar', glass: 0.42, edges: 'b' },
    { root: '.topo-bar', glass: 0.40, edges: 'b', parts: [['.topo-pill', (el) => F(has(el, 'mode-live') ? C.ok : C.soft, has(el, 'mode-live') ? 0.7 : 0.25, 3, { r: 99 })], ['.topo-btn, select', button]] },
    { root: '.status-banner', glass: 0.30, edges: 'b', tone: (el) => (has(el, 'tone-running') ? C.work : has(el, 'tone-warn', 'tone-connecting') ? C.warn : has(el, 'tone-fail') ? C.fail : C.soft),
      parts: [['.sb-now', (el) => { const b = el.parentElement, st = has(b, 'tone-running') ? 'running' : has(b, 'tone-warn', 'tone-connecting') ? 'warn' : has(b, 'tone-fail') ? 'fail' : 'idle'; return { knot: { at: '.sb-dot', state: st, r: 9 }, rgb: { running: onlyFlow(), warn: C.warn, fail: C.fail, idle: C.soft }[st] }; }],
        ['.sb-pill', (el) => F(has(el, 'pill-yes', 'pill-warn') ? C.warn : C.ok, 0.6, 2.6, { r: 99 })], ['.sb-badge', box(C.soft, 0.25, 2.4, 99)]] },
    { root: '.wf-now-bar', glass: 0.45, edges: 'b', parts: [['.topo-btn', button]] },
    { root: '.right-tabs', glass: 0.34, edges: 'bl', parts: [['.rtab, .rtab-matrix-btn', button], ['.right-tabs-actions', box(C.soft, 0.2, 2.6, 99)]] },
    { root: '#forest-panel', inner: true, parts: [['.forest-group', (el) => F(has(el, 'has-contention') ? C.fail : C.run, has(el, 'has-contention') ? 0.7 : 0.2, 3.2, { r: 12, sway: 0.8 })], ['.forest-toolbar', box(C.run, 0.22, 3, 10)], ['.forest-chip', button], ['.forest-lock-pill', lock], ['.fc-card', card], ['.fc-step-btn, .forest-history-btn', box(C.run, 0.35, 2.4, 7)], ['.forest-focus-bar', box(C.cyan, 0.8, 3.4, 9)]] },
    { root: '.sidebar', glass: 0.42, edges: 'l', parts: [['.sidebar-section', (el) => ({ rule: true, rgb: C.run, energy: 0.3, w: 3 })], ['.cockpit-verdict', (el) => { const st = has(el, 'lvl-ok') ? 'ok' : has(el, 'lvl-fail') ? 'fail' : has(el, 'lvl-warn') ? 'warn' : 'running'; return F({ ok: C.ok, fail: C.fail, warn: C.warn, running: C.run }[st], 0.75, 4, { r: 7, knot: { at: 'right', state: st === 'running' ? 'idle' : st, r: 10 } }); }],
      ['.cockpit-pain', (el) => F(sev(el), has(el, 'selected') ? 1 : 0.45, has(el, 'selected') ? 5 : 3.8, { r: 8, sway: 0.7 })], ['.cockpit-ack', box(C.ok, 0.35, 2.4, 6)], ['.topo-btn, .sidebar-collapse-btn', button]] },
    { root: '.footer-bar', glass: 0.42, edges: 't', parts: [['.legend-btn-inline', button], ['.sig-martor', (el) => F(has(el, 'sig-live') ? C.ok : C.soft, has(el, 'sig-live') ? 0.6 : 0.2, 2.6, { r: 99 })]] },
    // floating boxes keep their own dark ground; the thread runs just outside them
    { root: '.zoom-controls', out: 2, frame: box(C.run, 0.4, 3.6, 9) },
    { root: '.strands-legend', out: 2, frame: box(C.run, 0.3, 3.2, 8) },
    { root: '.inspector-drawer', out: 3, frame: box(C.run, 0.85, 6, 12) },
    { root: '.legend-overlay', out: 3, frame: box(C.run, 0.7, 6, 12) },
    { root: '.matrix-restore-bar', out: 2, frame: box(C.run, 0.3, 3, 9) },
  ];

  let list = [], listAt = -1e9, hot = null, seen = false, knotK = 1;
  const ALL = '.fc-card, .forest-chip, .forest-lock-pill, .rtab, .rtab-matrix-btn, .topo-btn, .cockpit-pain, .cockpit-ack, .forest-history-btn, .fc-step-btn, .legend-btn-inline, .sidebar-collapse-btn, select';
  function listen() {
    seen = true;
    document.addEventListener('pointerover', (e) => { hot = e.target && e.target.closest ? e.target.closest(ALL) : null; }, { passive: true });
    document.addEventListener('pointerleave', () => { hot = null; });
  }
  const seedOf = (el, i) => (el.__artSeed == null ? (el.__artSeed = ((i * 0.6180339) % 1)) : el.__artSeed);
  const shown = (r) => r.width > 3 && r.height > 3;
  function find() {
    list = [];
    for (const z of ZONES) for (const root of document.querySelectorAll(z.root)) {
      if (root.classList.contains('hidden')) continue;
      list.push({ z, root, parts: (z.parts || []).map(([sel, fn]) => [Array.from(root.querySelectorAll(sel)), fn]) });
    }
  }

  function part(A, el, q, i, view) {
    const r = el.getBoundingClientRect();
    if (!shown(r) || r.bottom < view.top - 12 || r.top > view.bottom + 12) return;
    const sd = seedOf(el, i), lit = el === hot;
    if (q.rule) { A.link({ pts: [{ x: r.left, y: r.top }, { x: (r.left + r.right) / 2, y: r.top }, { x: r.right, y: r.top }], w0: q.w, w1: q.w, rgb: q.rgb, energy: q.energy, seed: sd, wave: 1.5 }); return; }
    if (q.w) A.frame(r.left + 0.5, r.top + 0.5, r.width - 1, r.height - 1, { w: lit ? q.w * 1.25 : q.w, r: q.r, rgb: q.rgb, energy: lit ? Math.max(0.9, q.energy) : q.energy, dash: q.dash, sway: q.sway == null ? 0.7 : q.sway, dim: q.dim, seed: sd });
    if (!q.knot) return;
    let x = r.left, y = r.top + r.height / 2;
    if (q.knot.at === 'right') x = r.right - q.knot.r - 8;
    else if (q.knot.at !== 'left') { const d = el.querySelector(q.knot.at); if (!d) return; const b = d.getBoundingClientRect(); x = b.left + b.width / 2; y = b.top + b.height / 2; }
    A.node({ see: 1 - (q.dim || 0), id: 'dom:' + (el.dataset.runId || el.dataset.lockId || el.id || el.className), name: el.textContent.replace(/[\d\s]+/g, ' ').slice(0, 160) + ' ' + el.className, x, y, r: q.knot.r * knotK * (lit ? 1.15 : 1), rgb: q.rgb, state: q.knot.state, dt: 16, seed: sd, kind: q.knot.r > 10 ? 1 : 2, dim: q.dim || 0 });
  }

  // Called once per frame, before the 3D layer draws. now = ms.
  function draw(A, now) {
    if (typeof document === 'undefined') return;
    if (!seen) listen();
    if (now - listAt > 250 || now < listAt) { listAt = now; find(); }
    let i = 0; knotK = document.documentElement.dataset.art === 'ra' ? 0.76 : 1; // the sun crystals reach far with their rays
    for (const { z, root, parts } of list) {
      const r = root.getBoundingClientRect(); if (!shown(r)) continue;
      if (z.frame) {
        const q = z.frame(root), o = z.out || 0; A.open([r.left - 20, r.top - 20, r.width + 40, r.height + 40], null);
        A.frame(r.left - o, r.top - o, r.width + 2 * o, r.height + 2 * o, { w: q.w, r: q.r + o, rgb: q.rgb, energy: q.energy, sway: 1.3, seed: seedOf(root, ++i) }); A.close(); continue;
      }
      const clip = z.inner ? [r.left + 2, r.top + 2, r.width - 4, r.height - 4] : [r.left - 8, r.top - 8, r.width + 16, r.height + 16];
      A.open(clip, z.glass ? { panel: { box: [r.left, r.top, r.width, r.height], alpha: z.glass } } : null);
      const e = z.edges || '', c = z.tone ? z.tone(root) : C.run, run = (x0, y0, x1, y1) => A.link({ pts: [{ x: x0, y: y0 }, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, { x: x1, y: y1 }], w0: 4, w1: 4, rgb: c, energy: z.tone ? 0.6 : 0.34, flow: false, seed: 0.3, wave: 1.9 });
      if (e.includes('b')) run(r.left, r.bottom, r.right, r.bottom);
      if (e.includes('t')) run(r.left, r.top, r.right, r.top);
      if (e.includes('l') && r.left > 4) run(r.left, r.top, r.left, r.bottom);
      const view = { top: r.top, bottom: r.bottom };
      for (const [els, fn] of parts) for (const el of els) { i++; if (el.isConnected && !el.classList.contains('hidden')) part(A, el, fn(el), i, view); }
      A.close();
    }
  }
  const api = { draw, ZONES, _card: card, _lock: lock };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  g.WTArtDom = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
