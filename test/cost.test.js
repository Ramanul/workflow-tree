'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { PRICE_VERSION, estimateCost, burnRate, aggregateCosts, checkBudget, fmtUsd } = require('../core/cost');

test('local models cost $0 sure', () => {
  const r = estimateCost({ read: 50000, written: 10000, cached: 0 }, 'ollama/llama3');
  assert.equal(r.usd, 0);
  assert.equal(r.level, 'sure');
  assert.equal(r.priceVersion, PRICE_VERSION);
});

test('known cloud model returns estimate', () => {
  const r = estimateCost({ read: 1000000, written: 100000, cached: 500000 }, 'claude-sonnet-4-5');
  assert.equal(r.level, 'estimate');
  assert.equal(r.usd, 4.65);
  assert.equal(fmtUsd(r.usd), '$4.65');
});

test('unknown or empty model stays unknown', () => {
  assert.deepEqual(estimateCost({ read: 1000, written: 500, cached: 0 }, 'mystery-model-99').level, 'unknown');
  assert.equal(estimateCost({ read: 1000, written: 500, cached: 0 }, '').usd, null);
});

test('burnRate requires at least 15s and known usd', () => {
  assert.equal(burnRate(0.5, 10000).usdPerHour, null);
  assert.equal(burnRate(null, 60000).level, 'unknown');
  assert.equal(burnRate(0.5, 1800000).usdPerHour, 1);
});

test('budget check never reports ok when any session cost is unknown', () => {
  const agg = aggregateCosts([
    { cost: { usd: 1.0, level: 'estimate' } },
    { cost: { usd: null, level: 'unknown' } },
  ]);
  assert.equal(agg.hasUnknown, true);
  assert.equal(checkBudget(agg, 10).level, 'unknown');
  assert.equal(checkBudget({ usd: 8.5, level: 'estimate', hasUnknown: false }, 10).level, 'warn');
  assert.equal(checkBudget({ usd: 10.5, level: 'estimate', hasUnknown: false }, 10).level, 'over');
  assert.equal(checkBudget({ usd: 2.0, level: 'estimate', hasUnknown: false }, 10).level, 'ok');
  assert.equal(checkBudget({ usd: 2.0, level: 'estimate', hasUnknown: false }, 0).level, 'off');
});
