'use strict';
// The window: takes one state object (core/state.js) and shows it. It never works anything out about the sessions itself.
(function () {
  const { T, span, clock, big } = WTText, Themes = window.WTSkins, Art = window.WTArt, Flow = window.WTFlow;
  const Cost = window.WTCost, History = window.WTHistory, Alerts = window.WTAlerts, Notify = window.WTNotify;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Choices are only a comfort: where the browser refuses to keep them (private window), the app starts with the defaults.
  const store = { get(k) { try { return localStorage.getItem('wt.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('wt.' + k, v); } catch { /* see above */ } } };
  const setText = (el, s) => { if (el && el.textContent !== s) el.textContent = s; };
  const setHtml = (el, s) => { if (el && el.__html !== s) { el.__html = s; el.innerHTML = s; } };
  const LOST_MS = 12000;
  const BASE_TITLE = 'Workflow Tree';

  const DEFAULT_PREFS = {
    showCost: true, budgetUsd: 0, showHealth: true, sound: false, notify: false,
    titleBadge: true, keepHistory: true, persistHistory: false, sidebar: false, alwaysOnTop: false, obs3d: false, pauseOnBlur: false,
    showGitDiff: true, hideTitles: false, otlp: false,
  };
  function loadPrefs() {
    try {
      const saved = JSON.parse(store.get('prefs') || '{}');
      return Object.assign({}, DEFAULT_PREFS, saved && typeof saved === 'object' ? saved : {});
    } catch { return Object.assign({}, DEFAULT_PREFS); }
  }
  const prefs = loadPrefs();
  const savePrefs = () => store.set('prefs', JSON.stringify(prefs));

  const ask = new URLSearchParams(location.search);
  const isObs = location.pathname === '/obs' || ask.get('obs') === '1' || ask.get('mode') === 'obs';
  const isObsCompact = isObs && (ask.get('compact') === '1' || ask.get('view') === 'compact');
  const showObsTitles = ask.get('titles') === '1';
  if (ask.get('sidebar') === '1' || ask.get('layout') === 'sidebar') prefs.sidebar = true;
  if (isObs) { prefs.sound = false; document.documentElement.classList.add('is-obs'); document.body.classList.add('is-obs'); if (isObsCompact) document.body.classList.add('is-obs-compact'); }
  const CHROMA = ['none', 'black', 'green'];
  let chromaIdx = 0;

  let real = null, realAt = 0, demo = null, localFileState = null, otlpAddr = '', state = null, prevState = null, seenAlerts = {}, scope = [], tree = null, focus = '', showClosed = false, dirty = true, crash = '', plain = false, phone = null, phoneNote = '', expired = false, copyNote = '', copyTimer = 0, hasFocus = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
  const startAt = Date.now();
  const savedHistory = new Map();
  if (prefs.persistHistory) {
    try {
      const raw = JSON.parse(store.get('history.v1') || '{}');
      if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) if (Array.isArray(v)) savedHistory.set(k, v.slice(-50));
    } catch { /* ignore */ }
  }
  function saveHistorySnapshot(s) {
    if (!prefs.persistHistory || !s || s.demo || s.readOnly) return;
    for (const x of s.sessions || []) {
      if (Array.isArray(x.turns) && x.turns.length) savedHistory.set(x.id, x.turns.slice(-50));
    }
    const obj = {};
    for (const [k, v] of Array.from(savedHistory.entries()).slice(-20)) obj[k] = v;
    store.set('history.v1', JSON.stringify(obj));
  }
  let lastTop = null;
  function applyModes() {
    document.body.classList.toggle('is-sidebar', !isObs && Boolean(prefs.sidebar));
    document.body.classList.toggle('is-obs-3d', isObs && Boolean(prefs.obs3d));
    const wantTop = Boolean(prefs.alwaysOnTop);
    if (WTLink.alwaysOnTop && !isObs && wantTop !== lastTop) {
      lastTop = wantTop;
      Promise.resolve(WTLink.alwaysOnTop(wantTop)).catch(() => { lastTop = null; });
    }
    wake();
  }

  // An error must never leave old data on screen looking alive: it is written on the page, with its text.
  function notice() { setText($('note'), crash ? T('crash', { x: crash }) : phoneNote ? T(phoneNote) : plain ? T('theme.fallback') : ''); }
  function failed(e) { const s = String((e && (e.message || e.reason)) || e).slice(0, 200); if (crash) return; crash = s; if (window.wt && window.wt.report) window.wt.report(String((e && ((e.error && e.error.stack) || (e.reason && e.reason.stack))) || s).slice(0, 2000)); notice(); }
  addEventListener('error', failed); addEventListener('unhandledrejection', failed);

  // ---------- words ----------
  const act = (kind, target) => (target && WTText.TEXT.en['do.' + kind + '.t'] ? T('do.' + kind + '.t', { x: target }) : T('do.' + kind));
  const count = (s) => (s.partial ? T('st.atleast') + ' ' : '') + T('st.count', { n: s.count });
  const maskTitles = () => Boolean(!demo && (prefs.hideTitles || (isObs && !showObsTitles) || (state && state.readOnly)));
  const maskedNameOf = (s) => {
    if (s.project) return s.project;
    const idx = state && Array.isArray(state.sessions) ? state.sessions.indexOf(s) : -1;
    return idx >= 0 ? T('session.n', { n: idx + 1 }) : T('untitled');
  };
  const nameOf = (s) => (maskTitles() ? maskedNameOf(s) : (s.title || s.project || T('untitled')));
  const exportState = () => (!state || !maskTitles() ? state : Object.assign({}, state, {
    sessions: Array.isArray(state.sessions) ? state.sessions.map((s) => Object.assign({}, s, { title: maskedNameOf(s) })) : [],
  }));

  function sentence(s, now) {
    if (s.now) {
      const a = T('do.for', { a: act(s.now.kind, s.now.target), t: span(now - s.now.at) });
      return s.now.more > 0 ? T('do.more', { a, n: s.now.more }) : a;
    }
    return T(s.status === 'stopped' && s.why === 'finished' ? 'why.stopped.finished' : 'why.' + s.why);
  }
  const TONE = { working: 'running', waiting: 'waiting', stopped: 'idle', unknown: 'idle' };

  function costText(c) {
    if (!c || c.level === 'unknown' || c.usd == null) return T('cost.unknown');
    const v = Cost && Cost.fmtUsd ? Cost.fmtUsd(c.usd) : '$' + c.usd.toFixed(2);
    if (c.level === 'sure') return v;
    return T('cost.est', { v });
  }
  function cardHtml(s, now) {
    const colliding = prefs.showHealth && state && state.health && Array.isArray(state.health.collisions) && state.health.collisions.some((c) => Array.isArray(c.sessionIds) && c.sessionIds.includes(s.id));
    const meta = [s.agent && s.agent !== 'claude-code' ? s.agent : '', s.project && s.project !== nameOf(s) ? s.project : '', s.helpers ? T('helpers', { n: s.helpers }) : '', s.files ? T('files', { n: s.files }) : '', s.status !== 'working' && s.lastAt ? T('ago', { t: span(now - s.lastAt) }) : ''].filter(Boolean).map(esc);
    if (prefs.showCost && s.cost && s.cost.usd != null) meta.push('<span class="fc-cost">' + esc(costText(s.cost)) + '</span>');
    if (s.fails) meta.push('<span class="err">' + esc(T('errors', { n: s.fails })) + '</span>');
    const guess = !s.sure && s.status !== 'unknown';
    let html = '<span class="fc-port"></span><div class="fc-head"><span class="fc-title">' + esc(nameOf(s)) + '</span><span class="fc-state-badge"' + (guess ? ' title="' + esc(T('estimate.tip')) + '"' : '') + '>'
      + esc(T('status.' + s.status) + (guess ? ' (' + T('estimate') + ')' : '')) + '</span></div><div class="fc-now">' + esc(sentence(s, now)) + '</div>'
      + (s.now && s.why === 'long' ? '<div class="fc-long">' + esc(T('why.long')) + '</div>' : '')
      + (prefs.showHealth && s.loop && s.loop.active ? '<div class="fc-loop">' + esc(T('health.loop.card', { n: s.loop.fails })) + '</div>' : '')
      + (colliding ? '<div class="fc-loop">' + esc(T('health.collision.card')) + '</div>' : '')
      + (meta.length ? '<div class="fc-meta">' + meta.join(' · ') + '</div>' : '');
    if (focus === s.id) {
      const row = (k, v) => (v ? '<dt>' + esc(T(k)) + '</dt><dd>' + esc(v) + '</dd>' : ''), t = s.turn, least = t && t.partial ? T('st.atleast') + ' ' : '';
      const turns = prefs.keepHistory ? ((Array.isArray(s.turns) && s.turns.length) ? s.turns : (prefs.persistHistory && savedHistory.get(s.id)) || []) : [];
      const gitFiles = prefs.showGitDiff && !state.readOnly && s.gitStat && Array.isArray(s.gitStat.files) ? s.gitStat.files : [];
      const openBtn = WTLink.openFolder && !state.readOnly && !state.demo && (!s.agent || s.agent === 'claude-code') ? '<button class="link fc-open" type="button" data-open-sid="' + esc(s.id) + '">' + esc(T('btn.open.folder')) + '</button>' : '';
      html += '<dl>' + row('d.folder', s.project) + row('d.branch', s.branch) + row('d.model', s.model) + (t && !t.partial ? row('d.start', clock(t.at, true)) + row('d.length', span((t.endAt || now) - t.at)) : '')
        + (prefs.showCost && s.cost ? row('d.cost', costText(s.cost)) : '')
        + row('d.written', s.tokens.written && least + big(s.tokens.written)) + row('d.read', s.tokens.read && least + big(s.tokens.read)) + row('d.cached', s.tokens.cached && least + big(s.tokens.cached)) + '</dl>'
        + (s.tokens.written ? '<p class="fc-tip">' + esc(T('d.tokens.tip')) + '</p>' : '')
        + (gitFiles.length ? '<div class="fc-git"><b>' + esc(T('git.title')) + '</b><ul>' + gitFiles.slice(0, 6).map((f) => '<li><span>' + esc(f.file) + '</span><span>' + esc(String(f.changes)) + '</span></li>').join('') + '</ul></div>' : '')
        + (openBtn ? '<div class="fc-actions">' + openBtn + '</div>' : '')
        + (turns.length ? '<ul class="fc-turns">' + turns.slice(-5).reverse().map((tr) => '<li><span>' + esc(clock(tr.at, true)) + ' · ' + esc(T('st.count', { n: tr.calls })) + (tr.fails ? ' · ' + esc(T('errors', { n: tr.fails })) : '') + '</span><span>' + esc(tr.cost && tr.cost.usd != null ? costText(tr.cost) : '') + '</span></li>').join('') + '</ul>' : '');
    }
    return html;
  }

  // ---------- side panel ----------
  const cards = new Map();
  function drawCards(now) {
    const box = $('cards'), list = state.sessions, live = list.filter((s) => s.status !== 'stopped'), closed = list.filter((s) => s.status === 'stopped');
    const show = live.concat(closed.filter((s, i) => showClosed || s.id === focus || (!live.length && i < 3))), left = closed.length - (show.length - live.length);
    const wanted = new Set(show.map((s) => s.id));
    for (const [id, el] of cards) if (!wanted.has(id)) { el.remove(); cards.delete(id); }
    let prev = null;
    for (const s of show) {
      let el = cards.get(s.id);
      if (!el) { el = document.createElement('div'); el.dataset.runId = s.id; el.tabIndex = 0; el.setAttribute('role', 'button'); cards.set(s.id, el); }
      const cls = 'fc-card tone-' + TONE[s.status] + (focus === s.id ? ' is-selected' : '');
      if (el.className !== cls) { el.className = cls; el.setAttribute('aria-pressed', String(focus === s.id)); }
      const own = s.status === 'working' ? Flow.of({ runId: s.id })[0] || '' : '';
      if (el.style.getPropertyValue('--flow') !== own) { if (own) el.style.setProperty('--flow', own); else el.style.removeProperty('--flow'); }
      setHtml(el, cardHtml(s, now));
      const next = prev ? prev.nextSibling : box.firstChild;
      if (next !== el) box.insertBefore(el, next);
      prev = el;
    }
    let more = $('more');
    if (!more) { more = document.createElement('button'); more.id = 'more'; more.type = 'button'; more.className = 'link'; more.onclick = () => { showClosed = !showClosed; render(); }; box.append(more); }
    more.classList.toggle('hidden', !(left > 0 || (showClosed && closed.length)));
    setText(more, showClosed ? T('less.closed') : T('more.closed', { n: Math.max(1, left) }));
    let bad = $('unreadable');
    if (!bad) { bad = document.createElement('p'); bad.id = 'unreadable'; bad.className = 'quiet'; box.append(bad); }
    box.classList.toggle('hidden', !list.length && !state.source.unreadable);
    bad.classList.toggle('hidden', !state.source.unreadable);
    if (state.source.unreadable) setText(bad, T('unreadable', { n: state.source.unreadable }));
  }

  function drawJournal() {
    const names = new Map(state.sessions.map((s) => [s.id, nameOf(s)])), list = state.events.filter((e) => !focus || e.sid === focus);
    setHtml($('journal'), list.length ? list.map((e) => '<li><time>' + esc(clock(e.at, true)) + '</time><span>' + esc(act(e.kind, e.target)) + '</span><b class="r-' + e.result + '">' + esc(T('result.' + e.result)) + '</b><span class="who">' + esc(names.get(e.sid) || '') + '</span></li>').join('')
      : '<li class="quiet">' + esc(T('journal.none')) + '</li>');
  }

  // ---------- what the tree shows ----------
  const LEAVES = [[0, 'claude', 'Claude Code'], [2, 'web'], [2, 'helper'], [6, 'shell'], [6, 'connector']];
  let knots = [], leaves = []; // {id, state, title, info}

  function facts() {
    const working = scope.some((s) => s.status === 'working'), tot = state.totals, open = tot.working + tot.waiting, src = state.source;
    knots = [{ id: 0, state: src.found ? 'ok' : 'none', info: !src.found ? T('found.missing') : !src.list ? T('found.nolist') : open ? T('found.open', { n: open }) : T('found.none') }];
    const last = scope.filter((s) => s.turn).sort((a, b) => b.turn.at - a.turn.at)[0], t = last && last.turn, yours = scope.length && scope.every((s) => s.status === 'waiting');
    knots.push({ id: 1, state: !t ? 'none' : yours ? 'warn' : 'ok', info: !t ? T('st.none.off') : t.partial ? T('req.unknown') : T(scope.length > 1 || t.by === 'unknown' ? 'req.last' : 'req.' + t.by, { t: clock(t.at) }) });
    for (const id of WTState.STEPS) {
      const s = tree.steps[id], more = s.fails && s.state !== 'fail' ? ' · ' + T('errors', { n: s.fails }) : '';
      let info;
      if (s.state === 'none') info = T(working ? 'st.none' : 'st.none.off');
      else if (id === 4 && !s.count) info = T(s.state === 'running' ? 'st.running.think' : scope.some((x) => x.calls) ? 'st.ok.think' : 'st.ok.answer');
      else if (s.state === 'running') info = (s.running > 1 ? T('st.many', { n: s.running }) : id === 4 ? T('st.running.think') : act(s.kind, s.target)) + ' · ' + count(s) + more;
      else if (s.state === 'fail') info = T('st.fail') + ' · ' + count(s);
      else if (s.state === 'unfinished') info = T('st.unfinished') + ' · ' + count(s) + more;
      else info = count(s) + (s.target ? ' · ' + T('st.last', { x: s.target }) : '') + more;
      knots.push({ id, state: s.state === 'unfinished' ? 'warn' : s.state, info });
    }
    for (const k of knots) k.title = T('step.' + k.id);
    leaves = LEAVES.map(([step, kind, name]) => {
      const k = tree.kinds[kind];
      if (name) return { id: kind, step, state: src.found ? 'ok' : 'none', title: name, info: '' };
      return { id: kind, step, state: !k || !k.count ? 'none' : k.open && working ? 'running' : k.fails === k.count ? 'fail' : 'ok', title: T('leaf.' + kind), info: k && k.count ? T('st.count', { n: k.count }) : '' };
    });
  }

  // ---------- places on screen ----------
  let W = 0, H = 0, dpr = 1, narrow = false, area = null, stem = [], twigs = [];
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  const curve = (p0, p1, p2, p3, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * t, b = a * t, f = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * a + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * b); return { x: f('x'), y: f('y') }; });

  function place() {
    W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const r = $('tree').getBoundingClientRect(), forms = Art.on() && Art.forms(), k = forms ? 2.4 : Art.on() ? 1.5 : 1, more = forms ? 12 : 0; // whole 3D forms take more room than a knot
    area = { x: r.left, y: r.top, w: r.width, h: r.height }; narrow = r.width < 620;
    const top = r.top + 66 + more, bottom = r.bottom - 26 - more, gap = (bottom - top) / 8, cx = narrow ? r.left + 42 : r.left + r.width / 2, size = Math.max(5, Math.min(narrow ? 11 : 14, gap * 0.24));
    const pts = []; for (let i = -1; i <= 7; i++) pts.push({ x: cx + Math.sin(i * 1.15 + 0.6) * (narrow ? 5 : 13), y: bottom - (i + 1) * gap, r: size * (i < 0 ? 0.8 : 1) });
    stem = pts.map((p, i) => Object.assign({}, p, { way: i ? curve(pts[Math.max(0, i - 2)], pts[i - 1], p, pts[Math.min(8, i + 1)], 14) : [] }));
    const reach = Math.min(190, r.width * 0.21);
    twigs = narrow ? [] : LEAVES.map((leaf, i) => {
      const mates = LEAVES.filter((l) => l[0] === leaf[0]), a = stem[leaf[0] + 1], dy = mates.length > 1 ? (mates.indexOf(leaf) ? 1 : -1) * Math.min(24, gap * 0.31) : 0;
      const b = { x: a.x + reach, y: a.y + dy, r: size * 0.62 }, way = [];
      for (let q = 0; q <= 18; q++) { const t = q / 18; way.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * (t * t * (3 - 2 * t)) }); }
      return Object.assign(b, { way, seed: (i * 0.31) % 1 });
    });
    const put = (key, p, left, dist) => {
      const el = label(key), room = left ? p.x - area.x - dist - 10 : area.x + area.w - p.x - dist - 10;
      el.style.maxWidth = Math.min(narrow ? 999 : 300, room) + 'px';
      el.style.top = p.y - area.y + 'px'; el.style.transform = 'translateY(-50%)';
      if (left) { el.style.right = area.x + area.w - p.x + dist + 'px'; el.style.left = ''; } else { el.style.left = p.x - area.x + dist + 'px'; el.style.right = ''; }
      el.classList.toggle('left', left);
    };
    for (let i = 0; i <= 7; i++) put('k' + i, stem[i + 1], !narrow && i % 2 === 0, size * k + 12);
    put('root', stem[0], false, size * k + 12);
    LEAVES.forEach((l, i) => { label('l' + l[1]).classList.toggle('hidden', narrow); if (!narrow) put('l' + l[1], twigs[i], false, 12 * k + 4); });
    wake();
  }

  const labels = new Map();
  function label(key) {
    let el = labels.get(key);
    if (!el) {
      const knot = key[0] === 'k';
      el = document.createElement(knot ? 'button' : 'div'); el.className = 'lbl' + (knot ? '' : ' leaf'); if (knot) { el.type = 'button'; el.dataset.tip = key.slice(1); }
      el.innerHTML = '<b></b><i></i>'; labels.set(key, el); $('labels').append(el);
    }
    return el;
  }
  function word(key, q) {
    const el = label(key); setText(el.firstChild, q.title); setText(el.lastChild, q.info || ''); el.lastChild.classList.toggle('hidden', !q.info);
    for (const s of ['none', 'running', 'ok', 'fail', 'warn']) el.classList.toggle('s-' + s, q.state === s);
  }

  function pushToast(text, severity) {
    const box = $('toasts'); if (!box || isObs) return;
    const el = document.createElement('div');
    el.className = 'toast sev-' + (severity || 'info');
    setText(el, text);
    box.append(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { el.remove(); }, 6000);
  }
  function processAlerts(next, now) {
    if (!Alerts || !next) return;
    const res = Alerts.deriveAlerts(prevState, next, seenAlerts, now, { budgetUsd: prefs.budgetUsd });
    seenAlerts = res.seen;
    for (const a of res.alerts) {
      if ((a.kind === 'collision' || a.kind === 'loop') && !prefs.showHealth) continue;
      if ((a.kind === 'budget_warn' || a.kind === 'budget_over') && !prefs.showCost) continue;
      const msg = T('alert.' + a.kind, { x: a.target || '' });
      pushToast(msg, a.severity);
      if (Notify && prefs.sound && !isObs) Notify.playChime(a.kind);
      if (Notify && prefs.notify && !isObs && (!hasFocus || document.hidden)) Notify.sendWebNotification(BASE_TITLE, msg);
    }
    if (Notify) Notify.updateTitleBadge(prefs.titleBadge && next.totals ? next.totals.waiting : 0, BASE_TITLE);
    prevState = next;
  }
  function renderObsHud(tot) {
    const el = $('obs-hud');
    if (!el) return;
    el.classList.toggle('hidden', !isObs);
    if (!isObs || !state) return;
    const h = state.health || { collisions: [], loopCount: 0, count: 0 };
    const colN = Array.isArray(h.collisions) ? h.collisions.length : Number(h.count || 0);
    const tone = colN > 0 ? 'alert' : tot.working ? 'running' : tot.waiting ? 'warn' : 'idle';
    el.className = 'obs-hud tone-' + tone;
    const parts = ['<i class="obs-dot"></i>'];
    parts.push('<b>' + esc(tot.working ? T('now.some', { n: tot.working }) : tot.waiting ? T('turn.some', { n: tot.waiting }) : T('now.none')) + '</b>');
    if (prefs.showCost && state.cost && state.cost.usd != null) parts.push('<span>' + esc(costText(state.cost)) + '</span>');
    if (prefs.showHealth && (colN || h.loopCount)) parts.push('<span class="obs-err">' + esc(T('health.badge', { c: colN, l: h.loopCount || 0 })) + '</span>');
    setHtml(el, parts.join(''));
  }
  // ---------- everything in words ----------
  function render() {
    const now = Date.now(), lost = !demo && !localFileState && (expired || now - (realAt || startAt) > LOST_MS);
    state = localFileState ? localFileState : demo ? demo.read(now, WTText.lang) : real;
    const badge = $('badge'), say = WTText.origin({ file: localFileState, example: demo, lost, state });
    badge.className = 'topo-pill' + (say === 'badge.demo' || say === 'badge.file' ? ' is-demo' : lost ? ' is-lost' : state ? ' mode-live' : '');
    badge.classList.toggle('hidden', Boolean(state && !state.source.found));
    setText(badge, T(say)); badge.title = say === 'badge.reading' ? '' : T(say + '.tip', { t: span(now - (realAt || startAt)) });
    $('demo').classList.toggle('hidden', Boolean((demo && !localFileState && WTLink.kind === 'none') || (!demo && !localFileState && state && state.demo))); setText($('demo'), T(localFileState ? 'btn.file.off' : demo ? 'btn.demo.off' : 'btn.demo')); $('demo').classList.toggle('active', Boolean(demo || localFileState));
    if (!state) { empty(expired ? 'expired' : !lost ? 'reading' : WTLink.kind === 'remote' ? 'lost' : 'broken'); $('banner').className = 'status-banner'; setText($('now-text'), T(lost ? 'badge.lost' : 'empty.reading')); $('cards').classList.add('hidden'); $('turn').classList.add('hidden'); $('cost-pill').classList.add('hidden'); $('health-pill').classList.add('hidden'); $('panel-actions').classList.add('hidden'); renderObsHud({ working: 0, waiting: 0 }); return; }
    const tot = state.totals, at = lost ? realAt : now; // without new data the durations stop too
    if (focus && !state.sessions.some((s) => s.id === focus)) focus = '';
    const one = state.sessions.find((s) => s.id === focus), by = (k) => state.sessions.filter((s) => s.status === k);
    scope = one ? [one] : tot.working ? by('working') : by('waiting');
    tree = WTState.treeOf(scope);
    Flow.update(by('working').map((s) => ({ runId: s.id, ts: s.turn ? s.turn.at : 0, last: s.lastAt, step: s.now.step })), (id) => { const s = state.sessions.find((x) => x.id === id); return s && s.why === 'finished' ? '' : 'warn'; });
    facts();
    knots.forEach((k) => word('k' + k.id, k)); leaves.forEach((l) => word('l' + l.id, l));
    word('root', { title: T('root'), info: '', state: 'none' });
    $('banner').className = 'status-banner tone-' + (tot.working ? 'running' : tot.waiting ? 'warn' : 'idle');
    setText($('now-text'), tot.working ? T('now.some', { n: tot.working }) : T('now.none'));
    $('turn').classList.remove('hidden'); $('turn').classList.toggle('pill-warn', tot.waiting > 0); $('turn').disabled = !tot.waiting;
    setText($('turn-text'), tot.waiting ? T('turn.some', { n: tot.waiting }) : T('turn.none'));
    const costEl = $('cost-pill');
    const b = Cost && Cost.checkBudget ? Cost.checkBudget(state.cost, prefs.budgetUsd) : { level: 'off' };
    const showCostPill = prefs.showCost && state.cost && (state.cost.usd != null || state.sessions.length);
    costEl.classList.toggle('hidden', !showCostPill);
    costEl.className = 'sb-pill' + (showCostPill ? '' : ' hidden') + (b.level === 'over' ? ' pill-alert' : b.level === 'warn' ? ' pill-warn' : '');
    if (showCostPill) setText(costEl, T('cost.label', { v: costText(state.cost) }) + (b.level === 'over' ? ' · ' + T('budget.over') : b.level === 'warn' ? ' · ' + T('budget.warn') : b.level === 'unknown' ? ' · ' + T('cost.unknown') : ''));
    const healthEl = $('health-pill'), h = state.health || { collisions: [], loopCount: 0, count: 0 };
    const colN = Array.isArray(h.collisions) ? h.collisions.length : Number(h.count || 0);
    const hasHealthIssue = prefs.showHealth && (colN > 0 || (h.loopCount || 0) > 0);
    healthEl.classList.toggle('hidden', !hasHealthIssue);
    healthEl.className = 'sb-pill' + (hasHealthIssue ? (colN > 0 ? ' pill-alert' : ' pill-warn') : ' hidden');
    if (hasHealthIssue) setText(healthEl, T('health.badge', { c: colN, l: h.loopCount || 0 }));
    $('panel-actions').classList.toggle('hidden', Boolean(state.readOnly || !state.sessions.length || !History));
    const htBtn = $('hide-titles');
    if (htBtn) {
      htBtn.classList.toggle('hidden', Boolean(isObs || state.readOnly || demo));
      htBtn.classList.toggle('active', Boolean(prefs.hideTitles));
      htBtn.setAttribute('aria-pressed', String(Boolean(prefs.hideTitles)));
      setText(htBtn, T(prefs.hideTitles ? 'btn.show.titles' : 'btn.hide.titles'));
    }
    setText($('copy-md'), copyNote ? T(copyNote) : T('btn.copy.md'));
    setText($('scope'), one ? T('tree.one', { name: nameOf(one) }) : tot.working ? T('tree.working', { n: tot.working }) : tot.waiting ? T('tree.waiting') : T('tree.none'));
    $('all').classList.toggle('hidden', !one);
    drawCards(at); drawJournal(); renderObsHud(tot);
    if (focus && prefs.showGitDiff && !document.hidden && !demo && !state.readOnly && WTLink.git) WTLink.git(focus);
    if (!lost) { processAlerts(exportState(), now); saveHistorySnapshot(state); }
    const src = state.source;
    empty(!demo && expired ? 'expired' : !src.found ? 'missing' : src.error ? 'denied' : state.sessions.length ? '' : src.unreadable ? 'format' : 'none');
    wake();
  }

  function empty(why) {
    const box = $('empty'); box.classList.toggle('hidden', !why); document.body.classList.toggle('is-empty', Boolean(why)); $('labels').classList.toggle('hidden', Boolean(why)); $('scope').parentNode.classList.toggle('hidden', Boolean(why));
    if (!why) return;
    const dir = state && state.source.dir, p = why === 'reading' ? '' : '<p>' + esc(T('empty.' + why + '.p')) + '</p>';
    setHtml(box, '<h2>' + esc(T('empty.' + why)) + '</h2>' + p + (state && state.source.unreadable ? '<p class="err">' + esc(T('unreadable', { n: state.source.unreadable })) + '</p>' : '') + (dir && (why === 'missing' || why === 'denied') ? '<code>' + esc(dir) + '</code>' : '') + (why === 'reading' ? '' : '<button class="topo-btn" type="button" data-demo>' + esc(T('btn.demo')) + '</button>'));
  }

  // ---------- drawing ----------
  const ANCHOR = { running: [96, 165, 250], ok: [52, 211, 153], warn: [251, 191, 36], fail: [244, 63, 94], none: [100, 116, 139] };
  const seen = (el) => getComputedStyle(el).visibility !== 'hidden';
  const css = (rgb, a) => { const c = Themes.remapRgb(Themes.current, rgb[0], rgb[1], rgb[2]); return 'rgba(' + Math.round(c.r) + ',' + Math.round(c.g) + ',' + Math.round(c.b) + ',' + (a == null ? 1 : a) + ')'; };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const wayTo = (step) => { const out = []; for (let i = 1; i <= step + 1; i++) for (const q of stem[i].way) if (!out.length || Math.hypot(q.x - out[out.length - 1].x, q.y - out[out.length - 1].y) > 1.5) out.push(q); return out; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  function draw(t, dt, art) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const show = Boolean(state && $('empty').classList.contains('hidden') && seen($('tree')));
    const flows = show ? Flow.all().filter((f) => !focus || f.key === focus) : [], far = Math.max(-1, ...flows.filter((f) => !f.endAt).map((f) => f.step));
    if (art) drawArt(t, dt, show, flows, far); else if (show) drawPlain(t, flows);
  }

  const bundle = []; // how many threads each part of the trunk carries, eased
  function drawArt(t, dt, show, flows, far) {
    Art.begin({ W, H, dpr, now: t });
    if (show) {
      const wide = (n) => (narrow ? 15 : 24) - n * 1.3;
      for (let i = 1; i <= 8; i++) { const n = flows.filter((f) => f.step >= i - 1).length; bundle[i] = bundle[i] == null || calm.matches ? n : bundle[i] + (n - bundle[i]) * 0.1; Art.stem({ lobes: bundle[i], lanes: flows.length, pts: stem[i].way, w0: wide(i - 1), w1: wide(i), rgb: i - 1 <= far ? [104, 124, 160] : ANCHOR.none, energy: i - 1 <= far ? 0.14 : 0.3, flow: false, dash: false, seed: i * 0.13 }); }
      twigs.forEach((b, i) => { const s = leaves[i].state, on = s === 'running'; Art.link({ pts: b.way, wave: 5, w0: 8.5, w1: 4.5, rgb: ANCHOR[s], energy: s === 'fail' ? 0.8 : on ? 1 : s === 'ok' ? 0.45 : 0.16, flow: on, dash: s === 'fail', seed: b.seed }); });
      flows.forEach((f, n) => { const to = n - (flows.length - 1) / 2; f.lane = f.lane == null || calm.matches ? to : f.lane + (to - f.lane) * 0.1; Art.flow({ pts: wayTo(f.step), flows: [f.end || f.color], look: Flow.lookOf(f), at: f.lane, lane: flows.length > 4 ? 3.4 : 5, thin: 1 }); });
      const node = (id, step, p, s, kind, name) => {
        const here = s === 'running' ? flows.filter((f) => !f.endAt && f.step === step) : [], own = here[0];
        const health = prefs.showHealth && state && state.health;
        const stressed = Boolean(health && ((step === 5 && Array.isArray(health.collisions) && health.collisions.length > 0) || (step === 7 && health.loopCount > 0)));
        const pulseRgb = stressed ? (step === 5 ? ANCHOR.fail : ANCHOR.warn) : (own ? own.color : ANCHOR[s]);
        Art.node({ id: 'n' + id, name, flows: here.map((f) => f.color), x: p.x, y: p.y, r: p.r * (stressed ? 1.8 : 1.55), rgb: pulseRgb, flow: own ? own.color : undefined, state: stressed ? 'fail' : (s === 'none' ? 'idle' : s), archived: false, dt, seed: (p.y * 0.017) % 1, kind });
      };
      node('root', -1, stem[0], 'ok', 3);
      knots.forEach((k) => node(k.id, k.id, stem[k.id + 1], k.state, 0, 's' + k.id)); twigs.forEach((b, i) => node(leaves[i].id, leaves[i].step, b, leaves[i].state, 2, leaves[i].id));
    }
    window.WTArtDom.draw(Art, t);
    Art.end({ cam: [0, 0, 1], clip: show ? [area.x, area.y, area.w, area.h] : null, centre: [area.x + area.w / 2, area.y + area.h / 2] });
  }

  function drawPlain(t, flows) {
    const line = (pts, w, c) => { ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); };
    ctx.lineCap = ctx.lineJoin = 'round';
    for (let i = 1; i <= 8; i++) line(stem[i].way, 13 - i * 0.8, css(ANCHOR.none, 0.32));
    twigs.forEach((b, i) => { const s = leaves[i].state; line(b.way, 2.6, css(ANCHOR[s], s === 'none' ? 0.35 : 0.75)); });
    flows.forEach((f, n) => {
      const pts = wayTo(f.step), q = Flow.lookOf(f), off = (n - (flows.length - 1) / 2) * 4, mine = pts.slice(0, Math.max(2, Math.ceil(pts.length * q.reach))).map((p) => ({ x: p.x + off, y: p.y })), c = hex(f.end || f.color);
      line(mine, 2.2 + 1.6 * q.flare, css(c, Math.min(1, 0.45 + 0.55 * q.energy + 0.4 * q.flare)));
    });
    // Each state has its own sign too, not only its colour
    const dot = (p, s) => {
      const r = p.r; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fillStyle = Themes.current.bg; ctx.fill();
      ctx.lineWidth = Math.max(1.6, r * 0.2); ctx.strokeStyle = css(ANCHOR[s]); ctx.stroke(); ctx.beginPath();
      if (s === 'ok') { ctx.moveTo(p.x - r * 0.42, p.y + r * 0.02); ctx.lineTo(p.x - r * 0.1, p.y + r * 0.34); ctx.lineTo(p.x + r * 0.45, p.y - r * 0.32); }
      else if (s === 'fail') { const d = r * 0.35; ctx.moveTo(p.x - d, p.y - d); ctx.lineTo(p.x + d, p.y + d); ctx.moveTo(p.x + d, p.y - d); ctx.lineTo(p.x - d, p.y + d); }
      else if (s === 'warn') { const d = r * 0.22; ctx.moveTo(p.x - d, p.y - d * 1.6); ctx.lineTo(p.x - d, p.y + d * 1.6); ctx.moveTo(p.x + d, p.y - d * 1.6); ctx.lineTo(p.x + d, p.y + d * 1.6); }
      else if (s === 'running') { const a = calm.matches ? 0 : t * 0.004; ctx.arc(p.x, p.y, r * 0.5, a, a + 4.2); }
      ctx.stroke();
    };
    dot(stem[0], 'ok'); knots.forEach((k) => dot(stem[k.id + 1], k.state)); twigs.forEach((b, i) => dot(b, leaves[i].state));
  }

  // The next picture is asked for only when it is due. Between two pictures the window does nothing at all.
  let drawn = 0, asked = 0, later = 0;
  const next = () => { clearTimeout(later); later = 0; if (!asked) asked = requestAnimationFrame(frame); };
  function wake() { dirty = true; next(); }
  function frame(t) {
    asked = 0;
    if (document.hidden) return; // wake() comes when it is seen again
    if (isObs && !prefs.obs3d) return;
    if (!hasFocus && !isObs && prefs.pauseOnBlur && !dirty) return;
    const art = Art.on(), busy = Boolean(state && (state.totals.working || Flow.all().length));
    const minGap = !hasFocus && !isObs ? 140 : busy ? 31 : art ? 78 : 500;
    if (!dirty && t - drawn < minGap) return next();
    const dt = Math.min(120, t - drawn); drawn = t; dirty = false;
    draw(t, dt, art);
    const bad = Boolean(Themes.current.art && Art.info().failed); // the plain drawing is already on screen; say why
    if (bad !== plain) { plain = bad; notice(); place(); }
    if (!asked && !later) later = setTimeout(next, minGap - 14); // a little early: the screen gives the exact moment
  }

  // ---------- choices ----------
  function words() {
    document.documentElement.lang = WTText.lang;
    for (const el of document.querySelectorAll('[data-t]')) setText(el, T(el.dataset.t));
    setHtml($('theme'), Themes.THEMES.map((s) => '<option value="' + s.id + '">' + esc(T('theme.' + s.id)) + '</option>').join('')); $('theme').value = Themes.current.id; $('theme').setAttribute('aria-label', T('lbl.theme'));
    setHtml($('langs'), WTText.LANGS.map((l) => '<button class="topo-btn" type="button" data-lang="' + l + '">' + l.toUpperCase() + '</button>').join('')); $('langs').setAttribute('aria-label', T('lbl.lang'));
    for (const b of $('langs').children) { const on = b.dataset.lang === WTText.lang; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); }
    setHtml($('keys'), [['run', '--run'], ['ok', '--ok'], ['warn', '--warn'], ['fail', '--fail'], ['none', '--faint']].map(([k, c]) => '<span style="--c:var(' + c + ')">' + esc(T('key.' + k)) + '</span>').join(''));
    phoneWords(); notice(); render(); place();
  }
  function tab(id) { document.body.dataset.tab = id; for (const b of $('tabs').children) { const on = b.dataset.tab === id; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); } wake(); }
  function pick(id) { focus = focus === id ? '' : id; render(); }
  function example(on) { demo = on ? WTDemo.create(Date.now()) : null; focus = ''; render(); place(); }
  function help() {
    const p = (k) => '<p>' + esc(T(k)) + '</p>', dir = !demo && state && state.source.dir;
    $('help').innerHTML = '<h2>' + esc(T('help.title')) + '</h2>' + ['help.1', 'help.2', 'help.3', 'help.4'].map(p).join('') + '<dl>' + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => '<dt>' + esc(T('step.' + i)) + '</dt><dd>' + esc(T('tip.' + i)) + '</dd>').join('') + '</dl><h3>' + esc(T('help.trust')) + '</h3>'
      + ['help.5', 'help.6', 'help.7'].map(p).join('') + (dir ? '<h3>' + esc(T('help.places')) + '</h3><code>' + esc(dir) + '</code>' : '') + '<form method="dialog"><button class="topo-btn">' + esc(T('btn.close')) + '</button></form>';
    $('help').showModal();
  }

  // ---------- the page for a phone (core/share.js), only from the desktop window ----------
  function phoneWords() { const b = $('phone-btn'); b.classList.toggle('hidden', !WTLink.share); b.classList.toggle('active', Boolean(phone)); setText(b, T(phone ? 'btn.phone.on' : 'btn.phone')); if ($('phone').open) phoneBox(''); }
  function phoneBox(problem) {
    const p = (k) => '<p>' + esc(T(k)) + '</p>'; let html = '<h2>' + esc(T('phone.title')) + '</h2>';
    if (phone) { const q = qrcode(0, 'M'); q.addData(phone.url); q.make(); html += p('phone.scan') + '<div class="qr">' + q.createSvgTag({ cellSize: 5, margin: 20, scalable: true }) + '</div><code>' + esc(phone.url) + '</code>' + p('phone.while') + '<p>' + esc(T('phone.trouble')) + '</p>' + (WTLink.platform === 'win32' ? p('phone.windows') : '') + (phone.others.length ? p('phone.other') + '<p>' + phone.others.map((a) => '<button class="topo-btn" type="button" data-share="' + esc(a) + '">' + esc(a) + '</button>').join(' ') + '</p>' : ''); }
    else html += p('phone.1') + p('phone.2') + p('phone.3') + (WTLink.platform === 'win32' ? p('phone.windows') : '') + (problem ? '<p class="err" role="alert">' + esc(problem) + '</p>' : '');
    $('phone').innerHTML = html + '<form method="dialog"><button class="topo-btn' + (phone ? '' : ' active') + '" type="button" data-share>' + esc(T(phone ? 'phone.stop' : 'phone.start')) + '</button> <button class="topo-btn">' + esc(T('btn.close')) + '</button></form>';
  }
  $('phone-btn').onclick = () => { phoneNote = ''; notice(); phoneBox(''); $('phone').showModal(); };
  $('phone').onclick = async (e) => {
    const b = e.target.closest('[data-share]'); if (!b) return;
    b.disabled = true;
    const r = await WTLink.share(b.dataset.share || !phone);
    if (r && r.error === 'CANCELLED') return; // a later press decides
    phone = r && r.url ? r : null; phoneWords();
    phoneBox(!r || !r.error ? '' : r.error === 'NONET' ? T('phone.nonet') : T('phone.failed', { x: r.error }));
  };
  if (WTLink.onShareEnd) WTLink.onShareEnd((why) => { phone = null; phoneNote = 'phone.off.' + why; phoneWords(); notice(); });

  $('theme').onchange = (e) => { Themes.use(e.target.value); store.set('theme', Themes.current.id); place(); };
  $('langs').onclick = (e) => { const l = e.target.dataset.lang; if (l) { WTText.set(l); store.set('lang', l); words(); } };
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) tab(b.dataset.tab); };
  $('demo').onclick = () => { if (localFileState) { localFileState = null; render(); place(); } else example(!demo); };
  $('empty').onclick = (e) => { if (e.target.closest('[data-demo]')) example(true); };
  $('help-btn').onclick = help;
  $('all').onclick = () => { focus = ''; render(); };
  $('turn').onclick = () => {
    const s = state && state.sessions.find((x) => x.status === 'waiting'); if (!s) return;
    tab('sessions'); if (focus !== s.id) pick(s.id);
    const el = cards.get(s.id); if (el) { el.focus(); el.scrollIntoView({ block: 'nearest' }); }
  };
  $('cards').onclick = (e) => {
    const openBtn = e.target.closest('[data-open-sid]');
    if (openBtn && WTLink.openFolder) { e.stopPropagation(); WTLink.openFolder(openBtn.dataset.openSid); return; }
    const c = e.target.closest('[data-run-id]');
    if (c && !String(getSelection())) pick(c.dataset.runId);
  };
  $('cards').onkeydown = (e) => { const c = e.target.closest('[data-run-id]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(c.dataset.runId); } };
  const tip = $('tip'), hide = () => tip.classList.add('hidden'), tipFor = (e) => {
    const el = e.target.closest && e.target.closest('[data-tip]'); if (!el) return hide();
    setText(tip, T('tip.' + el.dataset.tip)); tip.classList.remove('hidden');
    const r = el.getBoundingClientRect(), b = tip.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(W - b.width - 8, r.left)) + 'px'; tip.style.top = (r.bottom + b.height + 10 > H ? r.top - b.height - 6 : r.bottom + 6) + 'px';
  };
  for (const n of ['pointerover', 'focusin', 'click']) $('tree').addEventListener(n, tipFor);
  $('tree').addEventListener('pointerleave', hide); $('tree').addEventListener('focusout', hide);
  addEventListener('resize', place);
  new ResizeObserver(place).observe($('tree'));

  function settingsBox() {
    const check = (key) => '<div class="set-row"><label for="set-' + key + '"><b>' + esc(T('set.' + key)) + '</b><small>' + esc(T('set.' + key + '.p')) + '</small></label><input id="set-' + key + '" type="checkbox" data-pref="' + key + '"' + (prefs[key] ? ' checked' : '') + '></div>';
    const budget = '<div class="set-row"><label for="set-budgetUsd"><b>' + esc(T('set.budgetUsd')) + '</b><small>' + esc(T('set.budgetUsd.p')) + '</small></label><input id="set-budgetUsd" type="number" min="0" step="0.5" data-pref-num="budgetUsd" value="' + esc(prefs.budgetUsd || 0) + '"></div>';
    const perm = Notify && prefs.notify && Notify.notifPermission() === 'denied' ? '<p class="err">' + esc(T('notify.denied')) + '</p>' : '';
    const otlpRow = WTLink.otlp ? check('otlp') + (otlpAddr ? '<code class="set-code">' + esc(otlpAddr) + '</code>' : '') : '';
    const topRow = WTLink.alwaysOnTop ? check('alwaysOnTop') : '';
    $('settings').innerHTML = '<h2>' + esc(T('set.title')) + '</h2><p>' + esc(T('set.intro')) + '</p><div class="settings-list">'
      + check('showCost') + budget + check('showHealth') + check('showGitDiff') + check('hideTitles') + otlpRow + check('sound') + check('notify') + perm
      + check('titleBadge') + check('keepHistory') + check('persistHistory') + check('sidebar') + topRow + check('obs3d') + check('pauseOnBlur')
      + '</div><form method="dialog"><button class="topo-btn">' + esc(T('btn.close')) + '</button></form>';
  }
  $('settings-btn').onclick = () => { settingsBox(); $('settings').showModal(); };
  $('settings').onchange = async (e) => {
    const el = e.target;
    if (el.dataset.pref) {
      const k = el.dataset.pref;
      prefs[k] = Boolean(el.checked);
      if (k === 'notify' && prefs.notify && Notify) {
        const p = await Notify.requestPermission();
        if (p !== 'granted') { prefs.notify = false; el.checked = false; }
      }
      if (k === 'otlp' && WTLink.otlp) {
        const r = await WTLink.otlp(prefs.otlp);
        otlpAddr = r && r.on ? r.address : '';
        if (prefs.otlp && !(r && r.on)) { prefs.otlp = false; el.checked = false; }
      }
      if (k === 'sound' && prefs.sound && Notify && !isObs) Notify.playChime('turn');
      if (k === 'persistHistory' && !prefs.persistHistory) store.set('history.v1', '');
      savePrefs(); applyModes(); settingsBox(); render(); place();
    } else if (el.dataset.prefNum) {
      const n = Number(el.value);
      prefs[el.dataset.prefNum] = Number.isFinite(n) && n > 0 ? n : 0;
      savePrefs(); render();
    }
  };
  // Local drag-and-drop JSONL reader (zero upload, parsed purely in browser memory).
  addEventListener('dragover', (e) => { if (!isObs && e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) { e.preventDefault(); document.body.classList.add('is-drop'); } });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('is-drop'); });
  addEventListener('drop', (e) => {
    if (isObs) return;
    document.body.classList.remove('is-drop');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!file || !/\.jsonl$/i.test(file.name)) return;
    e.preventDefault();
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const turns = new window.WTParse.Turns();
        for (const line of String(reader.result || '').split(/\r?\n/)) {
          if (!line.trim()) continue;
          try { turns.push(JSON.parse(line)); } catch (_) { /* ignore partial line */ }
        }
        if (!turns.known) return;
        const now = Date.now(), name = file.name.slice(0, 48);
        if (!turns.title) turns.title = name;
        localFileState = WTState.build([{ id: 'local-1', agent: 'claude-code', turns, reg: null, helpers: 0, fileAt: turns.lastAt || now }], { tool: 'claude-code', found: true, error: '', dir: '', unreadable: 0, list: false }, now, false);
        demo = null; focus = 'local-1'; render(); place();
      } catch (_) { /* ignore invalid file */ }
    };
    reader.readAsText(file);
  });
  if ($('hide-titles')) $('hide-titles').onclick = () => { prefs.hideTitles = !prefs.hideTitles; savePrefs(); render(); };
  $('copy-md').onclick = async () => {
    if (!History || !state) return;
    const md = History.toMarkdown(exportState(), { lang: WTText.lang, sessionId: focus });
    try { await navigator.clipboard.writeText(md); copyNote = 'btn.copied'; } catch { copyNote = 'btn.copy.fail'; }
    clearTimeout(copyTimer); copyTimer = setTimeout(() => { copyNote = ''; render(); }, 2500);
    render();
  };
  $('save-md').onclick = () => {
    if (!History || !state) return;
    const md = History.toMarkdown(exportState(), { lang: WTText.lang, sessionId: focus });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
    a.download = 'workflow-tree-summary.md';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  addEventListener('focus', () => { hasFocus = true; wake(); });
  addEventListener('blur', () => { hasFocus = false; });
  addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  addEventListener('keydown', (e) => {
    if (isObs && (e.key === 'k' || e.key === 'K')) {
      chromaIdx = (chromaIdx + 1) % CHROMA.length;
      const mode = CHROMA[chromaIdx];
      document.documentElement.dataset.chroma = mode;
      document.body.dataset.chroma = mode;
    }
  });

  // ---------- start ----------
  WTText.set(ask.get('lang') || store.get('lang') || WTText.pick(navigator.language));
  Themes.use(ask.get('theme') || store.get('theme') || 'adanc');
  if (ask.has('demo') || WTLink.kind === 'none') demo = WTDemo.create(Date.now());
  applyModes(); tab('sessions'); words();
  WTLink.onState((s) => { if (s.expired) { expired = true; render(); return; } if (!s.same) real = s; realAt = Date.now(); if (!demo) render(); });
  setInterval(() => { if (!document.hidden) render(); }, 1000);
  next();
}());
