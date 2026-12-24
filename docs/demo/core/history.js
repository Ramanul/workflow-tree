'use strict';
// Pure UMD bounded multi-turn metadata history and sanitized Markdown summary export.
// Never includes prompts, code, full paths, fileKeys or full commands.
(function (root, factory) {
  const api = factory(
    typeof module === 'object' && module.exports ? require('./parse') : root.WTParse,
    typeof module === 'object' && module.exports ? require('./cost') : root.WTCost
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WTHistory = api;
}(typeof self !== 'undefined' ? self : this, function (P, C) {
  const MAX_TURNS = 50;
  const safeName = (name) => {
    const s = String(name || '');
    if (!s) return '';
    return P && P.isSensitiveName && P.isSensitiveName(s) ? '[redacted]' : s.slice(0, 48);
  };

  function sanitizeTurn(t, modelFallback) {
    const model = String((t && t.model) || modelFallback || '');
    const tokens = t && t.tokens ? { read: Number(t.tokens.read) || 0, written: Number(t.tokens.written) || 0, cached: Number(t.tokens.cached) || 0 } : { read: 0, written: 0, cached: 0 };
    const files = Array.isArray(t && t.files) ? t.files.map(safeName).filter(Boolean).slice(0, 12) : [];
    const cost = C && C.estimateCost ? C.estimateCost(tokens, model) : { usd: null, level: 'unknown' };
    return {
      at: Number(t && t.at) || 0,
      endAt: Number(t && t.endAt) || 0,
      by: String((t && t.by) || 'unknown'),
      partial: Boolean(t && t.partial),
      model,
      calls: Number(t && t.calls) || 0,
      fails: Number(t && t.fails) || 0,
      edits: Number(t && t.edits) || files.length,
      files,
      tokens,
      interrupted: Boolean(t && t.interrupted),
      cost,
    };
  }

  function turnsOf(turnsObj, currentSession) {
    const out = [];
    const hist = turnsObj && Array.isArray(turnsObj.history) ? turnsObj.history : [];
    const model = (turnsObj && turnsObj.model) || (currentSession && currentSession.model) || '';
    for (const h of hist) out.push(sanitizeTurn(h, model));
    if (currentSession && currentSession.turn) {
      const files = [];
      const rawCalls = turnsObj && turnsObj.turn && turnsObj.turn.calls ? Array.from(turnsObj.turn.calls.values()) : [];
      for (const c of rawCalls) {
        if (c.kind === 'edit' && c.ok === true && c.target) {
          const name = c.sensitive ? '[redacted]' : safeName(c.target);
          if (name && !files.includes(name) && files.length < 12) files.push(name);
        }
      }
      out.push(sanitizeTurn({
        at: currentSession.turn.at,
        endAt: currentSession.turn.endAt || currentSession.lastAt || 0,
        by: currentSession.turn.by,
        partial: currentSession.turn.partial,
        model: currentSession.model,
        calls: currentSession.calls,
        fails: currentSession.fails,
        edits: currentSession.files,
        files,
        tokens: currentSession.tokens,
        interrupted: false,
      }, currentSession.model));
    }
    return out.slice(-MAX_TURNS);
  }

  function fmtCost(cost, isRo) {
    if (!cost || cost.level === 'unknown' || cost.usd == null) return isRo ? 'nu se stie' : 'unknown';
    const val = C && C.fmtUsd ? C.fmtUsd(cost.usd) : '$' + Number(cost.usd).toFixed(2);
    if (cost.level === 'sure') return val + (isRo ? ' (sigur)' : ' (sure)');
    return val + (isRo ? ' (estimare API)' : ' (API est.)');
  }

  function fmtDur(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return '0s';
    const s = Math.round(ms / 1000);
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60), rs = s % 60;
    return m < 60 ? m + 'm' + (rs ? ' ' + rs + 's' : '') : Math.floor(m / 60) + 'h ' + (m % 60) + 'm';
  }

  function toMarkdown(state, opts = {}) {
    const isRo = opts.lang === 'ro';
    const sessions = Array.isArray(state && state.sessions) ? state.sessions : [];
    const pick = opts.sessionId ? sessions.filter((s) => s.id === opts.sessionId) : sessions;
    const atIso = new Date((state && state.at) || Date.now()).toISOString().replace(/\.\d{3}Z$/, 'Z');
    const lines = [
      isRo ? '# Rezumat Workflow Tree' : '# Workflow Tree Summary',
      '- ' + (isRo ? 'Generat: ' : 'Generated: ') + atIso + (state && state.demo ? (isRo ? ' (EXEMPLU)' : ' (EXAMPLE)') : ''),
    ];
    if (state && state.cost) {
      lines.push('- ' + (isRo ? 'Cost total (echiv. API): ' : 'Total cost (API equiv.): ') + fmtCost(state.cost, isRo));
    }
    const h = state && state.health;
    if (h) {
      const colN = Array.isArray(h.collisions) ? h.collisions.length : Number(h.collisionCount || 0);
      lines.push('- ' + (isRo ? 'Sanatate: coliziuni=' : 'Health: collisions=') + colN + ', loops=' + (Number(h.loopCount) || 0));
    }
    if (!pick.length) {
      lines.push('', isRo ? '_Nicio sesiune activa._' : '_No active sessions._');
      return lines.join('\n') + '\n';
    }
    for (const s of pick) {
      const name = (s.title || s.project || s.id).slice(0, 60);
      const turns = Array.isArray(s.turns) ? s.turns : [];
      const shown = opts.lastOnly && turns.length ? turns.slice(-1) : turns.slice(-10);
      lines.push('', '## ' + name + ' (`' + s.id.slice(0, 8) + '`)');
      lines.push('- ' + (isRo ? 'Stare: ' : 'Status: ') + s.status + (s.model ? ' | Model: `' + s.model + '`' : '') + (s.branch ? ' | Branch: `' + s.branch + '`' : ''));
      if (s.cost) lines.push('- ' + (isRo ? 'Cost tura: ' : 'Turn cost: ') + fmtCost(s.cost, isRo));
      if (s.loop && s.loop.active) lines.push('- ' + (isRo ? 'Alerta loop: ' : 'Loop warning: ') + s.loop.kind + ' (' + s.loop.fails + 'x)');
      if (shown.length) {
        lines.push('- ' + (isRo ? 'Ture recente (' : 'Recent turns (') + shown.length + '/' + turns.length + '):');
        for (const t of shown) {
          const dur = t.endAt && t.at ? fmtDur(t.endAt - t.at) : '?';
          const fl = t.files && t.files.length ? ' | files: ' + t.files.map(safeName).join(', ') : '';
          const tok = t.tokens ? (t.tokens.written + t.tokens.read) : 0;
          lines.push('  - ' + (t.by === 'you' ? 'user' : t.by) + ' | ' + dur + ' | ' + t.calls + ' calls' + (t.fails ? ' (' + t.fails + ' fail)' : '') + ' | ' + tok + ' tok' + fl);
        }
      }
    }
    lines.push('', isRo ? '_Fara prompturi, cod sursa, cai complete sau comenzi._' : '_No prompts, source code, full paths or commands included._');
    return lines.join('\n') + '\n';
  }

  return { MAX_TURNS, sanitizeTurn, turnsOf, toMarkdown, safeName };
}));
