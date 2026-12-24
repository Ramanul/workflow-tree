'use strict';
// Builds the one object the window draws. Everything in it is a code or a number; the words are chosen in ui/i18n.js.
// Rule of the whole app: what was not observed is `none` or `unknown`, never filled in.
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory(
    isNode ? require('./cost') : root.WTCost,
    isNode ? require('./health') : root.WTHealth,
    isNode ? require('./history') : root.WTHistory,
    isNode ? require('./parse') : root.WTParse
  );
  if (isNode) module.exports = api;
  else root.WTState = api;
}(typeof self !== 'undefined' ? self : this, function (Cost, Health, History, Parse) {
  const LONG_CALL_MS = 120000;     // a call open for longer may be waiting for an approval: the files do not say which
  const QUIET_MS = 90000;          // without the list of open sessions, writing this recently counts as working (an estimate)
  const UNCHECKED_MS = 600000;     // a session whose process could not be checked is believed for this long
  const SHOW_STOPPED_MS = 24 * 3600000;
  const STEPS = [2, 3, 4, 5, 6, 7];

  // reg = the entry of the tool's own list of open sessions: {status, alive: true | false | null, statusAt} or null
  // -> {status: working | waiting | stopped | unknown, why, sure}
  function statusOf(reg, turn, lastAt, now) {
    const open = turn ? Array.from(turn.calls.values()).filter((c) => !c.end) : [];
    const ended = Boolean(turn && (turn.stop === 'end_turn' || turn.stop === 'stop_sequence' || turn.interrupted));
    if (reg) {
      if (reg.alive === false) return { status: 'stopped', why: 'closed', sure: true };
      const sure = reg.alive === true;
      if (!sure && now - Math.max(reg.statusAt || 0, lastAt || 0) > UNCHECKED_MS) return { status: 'unknown', why: 'unchecked', sure: false };
      if (open.some((c) => c.kind === 'question')) return { status: 'waiting', why: 'question', sure };
      if (reg.status === 'idle') return { status: 'waiting', why: !turn ? 'new' : turn.interrupted ? 'interrupted' : 'finished', sure };
      if (/wait|permission|approv|input|block/i.test(reg.status || '')) return { status: 'waiting', why: 'approval', sure };
      if (reg.status === 'busy') return { status: 'working', why: open.length && now - Math.min(...open.map((c) => c.at)) > LONG_CALL_MS ? 'long' : '', sure };
      return { status: 'unknown', why: 'unreported', sure: false };
    }
    if (!turn) return { status: 'unknown', why: 'empty', sure: false };
    if (ended) return { status: 'stopped', why: turn.interrupted ? 'interrupted' : 'finished', sure: false };
    if (now - lastAt <= QUIET_MS) return { status: 'working', why: '', sure: false };
    return { status: 'stopped', why: 'quiet', sure: false };
  }

  const emptyStep = () => ({ state: 'none', count: 0, fails: 0, open: 0, at: 0, target: '', kind: '' });

  // Facts per step for one turn. fail = something in the last group of calls went wrong; `fails` counts all of them,
  // so an error is still visible after a later call succeeded.
  function stepsOf(turn, working) {
    const out = {};
    for (const s of STEPS) out[s] = emptyStep();
    if (!turn) return out;
    const all = Array.from(turn.calls.values());
    for (const s of STEPS) {
      const mine = all.filter((c) => c.step === s), o = out[s];
      if (!mine.length) continue;
      const last = mine[mine.length - 1], group = mine.filter((c) => c.batch === last.batch);
      o.count = mine.length;
      o.fails = mine.filter((c) => c.ok === false).length;
      o.open = mine.filter((c) => !c.end).length;
      o.at = last.at; o.target = last.target; o.kind = last.kind;
      o.state = o.open && working ? 'running' : o.open === mine.length ? 'unfinished' : group.some((c) => c.ok === false) ? 'fail' : 'ok';
    }
    const anyOpen = all.some((c) => !c.end);
    if (working && !anyOpen) out[4].state = 'running';           // no tool is open: the model itself is at work
    else if (out[4].state === 'none' && turn.thought) out[4].state = 'ok';
    return out;
  }

  const kindsOf = (turn) => {
    const k = {};
    if (turn) for (const c of turn.calls.values()) { const o = k[c.kind] || (k[c.kind] = { count: 0, fails: 0, open: 0 }); o.count++; if (c.ok === false) o.fails++; if (!c.end) o.open++; }
    return k;
  };

  // t = Turns, x = {reg, helpers: number working now, fileAt}
  function sessionOf(id, t, x, now, loopInfo) {
    const turn = t.turn, lastAt = Math.max(t.lastAt || 0, 0), st = statusOf(x.reg || null, turn, lastAt || x.fileAt || 0, now);
    const working = st.status === 'working', steps = stepsOf(turn, working);
    const calls = turn ? Array.from(turn.calls.values()) : [], open = calls.filter((c) => !c.end), cur = open[open.length - 1] || null;
    const files = new Set(calls.filter((c) => c.kind === 'edit' && c.ok === true && c.target).map((c) => c.target));
    const tokens = t.tokens();
    const cost = Cost && Cost.estimateCost ? Cost.estimateCost(tokens, t.model || '') : { usd: null, level: 'unknown', priceVersion: '' };
    const durMs = turn ? ((st.status === 'working' ? now : turn.stopAt || lastAt) - turn.at) : 0;
    const burn = Cost && Cost.burnRate ? Cost.burnRate(cost.usd, durMs) : { usdPerHour: null, level: 'unknown' };
    const base = {
      id, agent: x.agent || 'claude-code', title: t.title || (x.reg && x.reg.name) || '', project: String(t.cwd || '').split(/[\\/]/).filter(Boolean).pop() || '', branch: t.branch && t.branch !== 'HEAD' ? t.branch : '',
      model: t.model || '', status: st.status, why: st.why, sure: st.sure,
      lastAt, helpers: x.helpers || 0,
      turn: turn ? { by: turn.by, at: turn.at, partial: turn.partial, endAt: st.status === 'working' ? 0 : turn.stopAt || lastAt } : null,
      now: working ? (cur ? { step: cur.step, kind: cur.kind, target: cur.target, at: cur.at, more: open.length - 1 } : { step: 4, kind: 'think', target: '', at: lastAt, more: 0 }) : null,
      steps, kinds: kindsOf(turn), files: files.size, fails: calls.filter((c) => c.ok === false).length, calls: calls.length, tokens,
      cost, burn,
      loop: loopInfo || (Health && Health.detectLoop ? Health.detectLoop(turn, now) : { active: false, kind: 'none', fails: 0, target: '', level: 'estimate' }),
    };
    if (x.gitStat) base.gitStat = x.gitStat;
    base.turns = History && History.turnsOf ? History.turnsOf(t, base) : [];
    return base;
  }

  function eventsOf(id, t) {
    if (!t.turn) return [];
    const out = [];
    for (const c of t.turn.calls.values()) {
      const target = c.sensitive || (Parse && Parse.isSensitiveName && Parse.isSensitiveName(c.target)) ? '[redacted]' : c.target;
      out.push({ at: c.end || c.at, sid: id, step: c.step, kind: c.kind, target, result: !c.end ? 'open' : c.ok ? 'ok' : 'fail' });
    }
    return out;
  }

  const RANK = { waiting: 0, working: 1, unknown: 2, stopped: 3 };

  // The step a tree shows for a list of sessions: work in progress first, then the newest result.
  function treeOf(sessions) {
    const tree = {};
    for (const s of STEPS) {
      const seen = sessions.filter((x) => x.steps[s].state !== 'none'), run = seen.filter((x) => x.steps[s].state === 'running');
      const newest = seen.slice().sort((a, b) => b.steps[s].at - a.steps[s].at)[0], pick = run[0] || newest;
      tree[s] = Object.assign(emptyStep(), pick ? pick.steps[s] : {}, {
        count: seen.reduce((a, x) => a + x.steps[s].count, 0), fails: seen.reduce((a, x) => a + x.steps[s].fails, 0), sessions: seen.length, running: run.length,
        partial: seen.some((x) => x.turn && x.turn.partial),
      });
    }
    const kinds = {};
    for (const x of sessions) for (const [k, v] of Object.entries(x.kinds)) { const o = kinds[k] || (kinds[k] = { count: 0, fails: 0, open: 0 }); o.count += v.count; o.fails += v.fails; if (x.status === 'working') o.open += v.open; }
    return { steps: tree, kinds };
  }

  // items: [{id, turns, reg, helpers, fileAt}], source: {found, dir, error, list}
  function build(items, source, now, demo) {
    const healthRaw = Health && Health.assessHealth ? Health.assessHealth(items, now) : { collisions: [], loops: {}, loopCount: 0, level: 'ok' };
    const sessions = items.map((i) => sessionOf(i.id, i.turns, i, now, healthRaw.loops[String(i.id)]))
      .filter((s) => s.status !== 'stopped' && s.status !== 'unknown' || now - s.lastAt <= SHOW_STOPPED_MS)
      .sort((a, b) => RANK[a.status] - RANK[b.status] || b.lastAt - a.lastAt);
    const kept = new Set(sessions.map((s) => s.id)), n = (k) => sessions.filter((s) => s.status === k).length;
    const events = items.filter((i) => kept.has(i.id)).flatMap((i) => eventsOf(i.id, i.turns)).sort((a, b) => b.at - a.at).slice(0, 40);
    const collisions = healthRaw.collisions.map((c) => Object.assign({}, c, { sessionIds: c.sessionIds.filter((id) => kept.has(id)) })).filter((c) => c.sessionIds.length >= 2);
    const loopCount = sessions.filter((s) => s.loop && s.loop.active).length;
    const cost = Cost && Cost.aggregateCosts ? Cost.aggregateCosts(sessions) : { usd: null, level: 'unknown', hasUnknown: true, priceVersion: '' };
    const health = { collisions, loopCount, level: collisions.length > 0 ? 'alert' : loopCount > 0 ? 'warn' : 'ok' };
    return {
      v: 1, demo: Boolean(demo), readOnly: false, at: now, source, sessions, events,
      totals: { working: n('working'), waiting: n('waiting'), stopped: n('stopped'), unknown: n('unknown') },
      cost, health,
    };
  }

  return { build, treeOf, statusOf, stepsOf, sessionOf, STEPS, LONG_CALL_MS, QUIET_MS };
}));
