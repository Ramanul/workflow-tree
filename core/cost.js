'use strict';
// Pure UMD offline API-equivalent cost estimator, burn-rate calculator and budget guard.
// Zero network calls. Local models = $0 (sure); priced cloud models = estimate; unknown = unknown.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WTCost = api;
}(typeof self !== 'undefined' ? self : this, function () {
  const PRICE_VERSION = '2026-12';

  // Reference USD per 1M tokens: input (read), output (written), cacheRead (cached).
  const PRICES = [
    { match: /^(?:ollama|local|llama|qwen|mistral|phi|gemma|deepseek-r1-local)/i, in: 0, out: 0, cache: 0, local: true },
    { match: /claude.*opus|\bopus\b|\bfable\b/i, in: 15, out: 75, cache: 1.5, local: false },
    { match: /claude.*sonnet|\bsonne?t\b|example-model/i, in: 3, out: 15, cache: 0.3, local: false },
    { match: /claude.*haiku|\bhaiku\b/i, in: 0.8, out: 4, cache: 0.08, local: false },
    { match: /gemini.*(?:flash|lite)|\bflash\b/i, in: 0.15, out: 0.6, cache: 0.0375, local: false },
    { match: /gemini.*(?:pro|argon|neon|carbon)|\b(?:argon|neon|carbon)\b/i, in: 1.25, out: 5, cache: 0.3125, local: false },
    { match: /gpt-4o-mini|gpt-5-mini|o3-mini/i, in: 0.15, out: 0.6, cache: 0.075, local: false },
    { match: /\b(?:gpt|o1|o3|luna)\b/i, in: 2.5, out: 10, cache: 1.25, local: false },
    { match: /grok/i, in: 3, out: 15, cache: 0.75, local: false },
  ];

  const posNum = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
  const round4 = (n) => Math.round(n * 10000) / 10000;

  function resolvePrice(model) {
    const m = String(model || '').trim();
    if (!m) return null;
    for (const p of PRICES) if (p.match.test(m)) return p;
    return null;
  }

  function estimateCost(tokens, model) {
    const p = resolvePrice(model);
    if (!p) return { usd: null, level: 'unknown', priceVersion: PRICE_VERSION };
    if (p.local) return { usd: 0, level: 'sure', priceVersion: PRICE_VERSION };
    const t = tokens && typeof tokens === 'object' ? tokens : {};
    const read = posNum(t.read), written = posNum(t.written), cached = posNum(t.cached);
    const usd = (read * p.in + written * p.out + cached * p.cache) / 1e6;
    return { usd: round4(usd), level: 'estimate', priceVersion: PRICE_VERSION };
  }

  function burnRate(usd, durationMs) {
    if (usd == null || !Number.isFinite(usd) || usd < 0 || !Number.isFinite(durationMs) || durationMs < 15000) {
      return { usdPerHour: null, level: 'unknown' };
    }
    return { usdPerHour: round4(usd / (durationMs / 3600000)), level: usd === 0 ? 'sure' : 'estimate' };
  }

  function aggregateCosts(sessions) {
    let sum = 0, anyKnown = false, anyUnknown = false, anyEstimate = false;
    for (const s of Array.isArray(sessions) ? sessions : []) {
      const c = s && s.cost;
      if (!c || c.level === 'unknown' || c.usd == null) { anyUnknown = true; continue; }
      anyKnown = true;
      sum += c.usd;
      if (c.level === 'estimate') anyEstimate = true;
    }
    if (!anyKnown) return { usd: anyUnknown ? null : 0, level: anyUnknown ? 'unknown' : 'sure', hasUnknown: anyUnknown, priceVersion: PRICE_VERSION };
    return { usd: round4(sum), level: anyUnknown && !anyEstimate && sum === 0 ? 'unknown' : anyEstimate || anyUnknown ? 'estimate' : 'sure', hasUnknown: anyUnknown, priceVersion: PRICE_VERSION };
  }

  function checkBudget(totalCost, limitUsd) {
    const limit = Number(limitUsd);
    if (!Number.isFinite(limit) || limit <= 0) return { level: 'off', limitUsd: 0, usd: totalCost ? totalCost.usd : null, ratio: 0 };
    if (!totalCost || totalCost.level === 'unknown' || totalCost.hasUnknown || totalCost.usd == null) {
      return { level: 'unknown', limitUsd: limit, usd: totalCost ? totalCost.usd : null, ratio: 0 };
    }
    const ratio = totalCost.usd / limit;
    return { level: ratio >= 1 ? 'over' : ratio >= 0.8 ? 'warn' : 'ok', limitUsd: limit, usd: totalCost.usd, ratio: Math.round(ratio * 100) / 100 };
  }

  function fmtUsd(usd) {
    if (usd == null || !Number.isFinite(usd)) return '';
    if (usd === 0) return '$0.00';
    if (usd < 0.01) return '<$0.01';
    return '$' + usd.toFixed(2);
  }

  return { PRICE_VERSION, PRICES, resolvePrice, estimateCost, burnRate, aggregateCosts, checkBudget, fmtUsd };
}));
