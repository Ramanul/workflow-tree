// ui/flow-colors.js — one registry of the sessions that work right now (living themes).
// A flow is one running run. It gets its own colour when it starts and keeps it in every window (tree, runs, torus,
// 3D processes, radar, arms between windows) until it ends; then things go back to their state colour.
// Everything a thread shows is a fact: it exists = the run works; its end = the step; its brightness = how recent the
// last activity is; one pulse = the run did something; the colour it ends in = the result.
(function (g) {
  'use strict';
  const HUES = ['#86bfdf', '#c596d2', '#8c9ede', '#b9c1cd', '#d199b8', '#a694da']; // muted, about equal lightness, clear of green ok, amber warn, red fail
  const END = { fail: '#f43f5e', error: '#f43f5e', warn: '#fbbf24' }, DONE = '#34d399';
  const PULSE = 1500, DELAY = 3000, HOLD = 6000, PULL = 900, GROW = 900;
  const low = (s) => (s ? String(s).toLowerCase() : ''), wall = () => Date.now();
  function keyOf(id) {
    const L = g.WTRunLinks || (typeof require === 'function' && typeof module !== 'undefined' ? require('./run-links.js') : null);
    return L && L.runKey ? L.runKey(id) : String(id == null ? '' : id);
  }
  let flows = [], gone = [], begun = false;
  const known = new Map(); // a run missing from one scan comes back in its old colour

  // runs: [{runId, execKey, ts, last, step, subject}], running ones only; endOf(key) = the state a run ended in
  function update(runs, endOf) {
    const seen = new Map(), now = wall();
    for (const r of runs || []) { const key = keyOf(r && r.runId); if (key && !seen.has(key)) seen.set(key, { key, execKey: low(r.execKey), subject: r.subject || '', step: +r.step || 0, ts: +r.ts || 0, last: +r.last || 0 }); }
    const next = [];
    for (const f of flows) {
      const s = seen.get(f.key);
      if (!s) { gone.push(Object.assign(f, { endAt: now, end: END[endOf ? endOf(f.key) : ''] || DONE })); continue; }
      if (f.last && s.last > f.last) f.pulseAt = Math.max(now, s.last + DELAY); // replayed at its true moment, not at the scan's beat
      next.push(Object.assign(f, s));
    }
    gone = gone.filter((f) => now - f.endAt < HOLD + PULL && !seen.has(f.key));
    const kept = new Set(next.map((f) => f.key));
    const fresh = Array.from(seen.values()).filter((f) => !kept.has(f.key)).sort((a, b) => a.ts - b.ts || (a.key < b.key ? -1 : 1));
    for (const f of fresh) {
      const use = HUES.map((h) => next.filter((x) => x.color === h).length), least = Math.min(...use), old = known.get(f.key);
      f.color = old && use[HUES.indexOf(old)] === least ? old : HUES[use.indexOf(least)];
      f.bornAt = begun ? now : 0;
      known.delete(f.key); known.set(f.key, f.color); if (known.size > 60) known.delete(known.keys().next().value);
      next.push(f);
    }
    begun = begun || seen.size > 0;
    flows = next;
    return flows;
  }
  // Colours of the flows that go through a thing: its own run, else every run of that executor, else of that subject.
  function of(q) {
    if (!q || !flows.length) return [];
    if (q.runId) { const k = keyOf(q.runId), f = flows.find((x) => x.key === k); if (f) return [f.color]; }
    const e = low(q.execKey);
    if (e) { const r = flows.filter((x) => x.execKey === e); if (r.length) return r.map((x) => x.color); }
    return q.subject ? flows.filter((x) => x.subject === q.subject).map((x) => x.color) : [];
  }
  const outCubic = (x) => 1 - Math.pow(1 - x, 3);
  // How a flow looks now. way(from, to): where the pulse is on that part of its road (0..1), or -1; arrive: the short
  // glow where it lands; reach: how much of the thread is there (it grows when a run starts, draws back after it ended).
  function lookOf(f) {
    const now = wall(), age = f.last ? Math.max(0, now - f.last) : 60000, t = f.pulseAt == null ? -1 : now - f.pulseAt, k = t >= 0 && t < PULSE ? t / PULSE : -1;
    const past = f.endAt ? now - f.endAt : -1;
    return {
      energy: past >= 0 ? 0.8 : 0.45 + 0.55 * Math.exp(-age / 40000),
      way: (a, b) => (k >= a && k <= b ? outCubic((k - a) / (b - a)) : -1),
      arrive: t > PULSE * 0.28 && t < 3000 ? Math.exp(-(t - PULSE * 0.28) / 420) : 0,
      reach: past > HOLD ? Math.max(0, 1 - (past - HOLD) / PULL) : f.bornAt ? outCubic(Math.min(1, (now - f.bornAt) / GROW)) : 1,
      quiet: Math.max(0, Math.round((now - (f.last || now)) / 1000)),
    };
  }
  const look = (color) => { const f = flows.find((x) => x.color === color); return f ? lookOf(f) : null; };
  const quietText = (s) => (s < 60 ? s + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : Math.floor(s / 3600) + 'h');
  const api = { HUES, INTS: HUES.map((h) => parseInt(h.slice(1), 16)), update, of, look, lookOf, quietText, list: () => flows, all: () => flows.concat(gone).sort((a, b) => a.ts - b.ts || (a.key < b.key ? -1 : 1)) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  g.WTFlow = api;
})(typeof window !== 'undefined' ? window : globalThis);
