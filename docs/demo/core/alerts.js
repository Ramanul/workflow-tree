'use strict';
// Pure UMD edge-triggered alert engine with per-key cooldowns. Zero DOM, zero AudioContext, zero timers.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./cost') : root.WTCost);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WTAlerts = api;
}(typeof self !== 'undefined' ? self : this, function (C) {
  const TURN_COOLDOWN_MS = 30000;
  const HEALTH_COOLDOWN_MS = 180000;
  const BUDGET_COOLDOWN_MS = 600000;

  // Returns { alerts: [{ id, kind, severity, sid, target, at }], seen }
  function deriveAlerts(prevState, nextState, seenMap, now, opts = {}) {
    const seen = Object.assign({}, seenMap || {});
    const alerts = [];
    if (!prevState || !nextState) return { alerts, seen };
    const at = Number.isFinite(now) ? now : Date.now();
    const canFire = (key, cd) => !seen[key] || at - seen[key] >= cd;
    const emit = (key, cd, alert) => {
      if (!canFire(key, cd)) return;
      seen[key] = at;
      alerts.push(Object.assign({ id: key + ':' + at, at }, alert));
    };

    const prevById = new Map((prevState.sessions || []).map((s) => [s.id, s]));
    for (const s of nextState.sessions || []) {
      const p = prevById.get(s.id);
      if (p && p.status === 'working' && s.status === 'waiting') {
        emit('turn:' + s.id, opts.turnCooldownMs || TURN_COOLDOWN_MS, { kind: 'your_turn', severity: 'info', sid: s.id, target: s.title || s.project || s.id });
      }
      if (s.loop && s.loop.active && !(p && p.loop && p.loop.active)) {
        emit('loop:' + s.id, opts.healthCooldownMs || HEALTH_COOLDOWN_MS, { kind: 'loop', severity: 'warn', sid: s.id, target: s.title || s.project || s.id });
      }
    }

    const prevCols = new Set((prevState.health && Array.isArray(prevState.health.collisions) ? prevState.health.collisions : []).map((c) => c.fileKey));
    const nextCols = nextState.health && Array.isArray(nextState.health.collisions) ? nextState.health.collisions : [];
    for (const c of nextCols) {
      if (!c || !c.fileKey || prevCols.has(c.fileKey)) continue;
      emit('col:' + c.fileKey, opts.healthCooldownMs || HEALTH_COOLDOWN_MS, { kind: 'collision', severity: 'alert', sid: '', target: c.file || '' });
    }

    if (C && C.checkBudget && opts.budgetUsd > 0) {
      const pb = C.checkBudget(prevState.cost, opts.budgetUsd);
      const nb = C.checkBudget(nextState.cost, opts.budgetUsd);
      if (nb.level === 'over' && pb.level !== 'over') {
        emit('budget:over', opts.budgetCooldownMs || BUDGET_COOLDOWN_MS, { kind: 'budget_over', severity: 'alert', sid: '', target: C.fmtUsd(nb.usd) });
      } else if (nb.level === 'warn' && pb.level !== 'warn' && pb.level !== 'over') {
        emit('budget:warn', opts.budgetCooldownMs || BUDGET_COOLDOWN_MS, { kind: 'budget_warn', severity: 'warn', sid: '', target: C.fmtUsd(nb.usd) });
      }
    }

    return { alerts, seen };
  }

  return { TURN_COOLDOWN_MS, HEALTH_COOLDOWN_MS, BUDGET_COOLDOWN_MS, deriveAlerts };
}));
