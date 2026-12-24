'use strict';
// Pure UMD multi-agent health monitor: file collisions across distinct sessions and failing edit/test loops.
// Uses only metadata (fileKey hashes, call kind, timestamps, ok boolean). Never inspects code or prompt text.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WTHealth = api;
}(typeof self !== 'undefined' ? self : this, function () {
  const COLLISION_WINDOW_MS = 10 * 60 * 1000;
  const LOOP_WINDOW_MS = 10 * 60 * 1000;
  const LOOP_MIN_FAILS = 3;
  const REPEAT_MIN_FAILS = 5;

  // items: [{ id, turns, status? }]
  function detectCollisions(items, now, windowMs) {
    const win = Number(windowMs) > 0 ? Number(windowMs) : COLLISION_WINDOW_MS;
    const byKey = new Map();
    for (const item of Array.isArray(items) ? items : []) {
      const turn = item && item.turns && item.turns.turn;
      if (!turn || !turn.calls) continue;
      for (const c of turn.calls.values()) {
        if (c.kind !== 'edit' || !c.fileKey) continue;
        if (Number.isFinite(now) && c.at && now - c.at > win) continue;
        let e = byKey.get(c.fileKey);
        if (!e) {
          e = { fileKey: c.fileKey, file: c.sensitive ? '[redacted]' : String(c.target || ''), sensitive: Boolean(c.sensitive), sessionIds: new Set(), at: 0 };
          byKey.set(c.fileKey, e);
        }
        e.sessionIds.add(String(item.id));
        if (c.at > e.at) e.at = c.at;
        if (c.sensitive) { e.sensitive = true; e.file = '[redacted]'; }
      }
    }
    const collisions = [];
    for (const e of byKey.values()) {
      if (e.sessionIds.size >= 2) {
        collisions.push({ file: e.file, fileKey: e.fileKey, sensitive: e.sensitive, sessionIds: Array.from(e.sessionIds).sort(), at: e.at, level: 'sure' });
      }
    }
    collisions.sort((a, b) => b.sessionIds.length - a.sessionIds.length || a.fileKey.localeCompare(b.fileKey));
    return collisions;
  }

  function detectLoop(turn, now, windowMs) {
    const none = { active: false, kind: 'none', fails: 0, target: '', level: 'estimate' };
    if (!turn || !turn.calls) return none;
    const win = Number(windowMs) > 0 ? Number(windowMs) : LOOP_WINDOW_MS;
    const recent = Array.from(turn.calls.values())
      .filter((c) => !Number.isFinite(now) || !c.at || now - c.at <= win)
      .sort((a, b) => a.at - b.at);
    if (recent.length < LOOP_MIN_FAILS) return none;

    // Pattern A: >= 3 edit -> failed test/shell cycles within window.
    let sawEdit = false, editFailCycles = 0, lastFailTarget = '', lastSensitive = false;
    for (const c of recent) {
      if (c.kind === 'edit') sawEdit = true;
      else if ((c.kind === 'test' || c.kind === 'shell') && c.ok === false && sawEdit) {
        editFailCycles++;
        sawEdit = false;
        lastFailTarget = c.sensitive ? '[redacted]' : String(c.target || '');
        lastSensitive = Boolean(c.sensitive);
      } else if (c.kind === 'test' && c.ok === true) {
        editFailCycles = 0;
        sawEdit = false;
      }
    }
    if (editFailCycles >= LOOP_MIN_FAILS) {
      return { active: true, kind: 'edit-fail', fails: editFailCycles, target: lastSensitive ? '[redacted]' : lastFailTarget, level: 'estimate' };
    }

    // Pattern B: >= 5 consecutive failures on the same kind+target.
    let streak = 0, prevSig = '', prevTarget = '';
    for (const c of recent) {
      if (c.ok === null) continue;
      if (c.ok === true) { streak = 0; prevSig = ''; prevTarget = ''; continue; }
      const sig = c.kind + ':' + (c.fileKey || c.target || '');
      if (sig === prevSig) streak++;
      else { prevSig = sig; prevTarget = c.sensitive ? '[redacted]' : String(c.target || ''); streak = 1; }
      if (streak >= REPEAT_MIN_FAILS) {
        return { active: true, kind: 'repeat-fail', fails: streak, target: prevTarget, level: 'estimate' };
      }
    }
    return none;
  }

  function assessHealth(items, now, windowMs) {
    const collisions = detectCollisions(items, now, windowMs);
    const loops = {};
    let loopCount = 0;
    for (const item of Array.isArray(items) ? items : []) {
      const l = detectLoop(item && item.turns && item.turns.turn, now, windowMs);
      loops[String(item.id)] = l;
      if (l.active) loopCount++;
    }
    const level = collisions.length > 0 ? 'alert' : loopCount > 0 ? 'warn' : 'ok';
    return { collisions, loops, loopCount, level };
  }

  return { COLLISION_WINDOW_MS, LOOP_WINDOW_MS, LOOP_MIN_FAILS, REPEAT_MIN_FAILS, detectCollisions, detectLoop, assessHealth };
}));
