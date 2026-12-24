'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { LocalServer } = require('../core/local-server');

const STATE = {
  v: 1, demo: false, readOnly: false, at: 1,
  source: { found: true, dir: 'C:\\Users\\private\\projects', error: '', list: true, unreadable: 0 },
  sessions: [], events: [{ at: 1, sid: 's1', step: 5, kind: 'edit', target: '.env', result: 'ok' }],
  totals: { working: 0, waiting: 0, stopped: 0, unknown: 0 },
  cost: { usd: 0.42, level: 'estimate', hasUnknown: false, priceVersion: '2026-12' },
  health: { collisions: [], loopCount: 0, level: 'ok' },
};

const req = (port, path, o = {}) => new Promise((ok, no) => {
  const r = http.request({
    host: '127.0.0.1', port, path, method: o.method || 'GET',
    headers: Object.assign({ Host: '127.0.0.1:' + port }, o.headers), agent: false,
  }, (res) => {
    let body = '';
    res.setEncoding('utf8');
    res.on('data', (d) => { body += d; });
    res.on('end', () => ok({ code: res.statusCode, head: res.headers, body }));
  });
  r.on('error', no);
  r.end();
});

test('local loopback server serves /, /obs, /state, /summary.md and sanitizes secrets', async (t) => {
  const srv = new LocalServer({ state: () => STATE });
  const info = await srv.start(0);
  t.after(() => srv.stop());
  assert.equal(info.host, '127.0.0.1');

  const root = await req(info.port, '/');
  assert.equal(root.code, 200);
  assert.ok(!root.body.includes('file:'));

  const obs = await req(info.port, '/obs');
  assert.equal(obs.code, 200);

  const st = await req(info.port, '/state');
  assert.equal(st.code, 200);
  assert.ok(!st.body.includes('private'));
  assert.ok(!st.body.includes('.env'));
  assert.equal(st.head['access-control-allow-origin'], undefined);

  const md = await req(info.port, '/summary.md');
  assert.equal(md.code, 200);
  assert.ok(md.body.includes('Workflow Tree Summary'));
});

test('local loopback server blocks DNS rebinding, cross-site requests, writes and traversal', async (t) => {
  const srv = new LocalServer({ state: () => STATE });
  const info = await srv.start(0);
  t.after(() => srv.stop());

  assert.equal((await req(info.port, '/state', { headers: { Host: 'evil.example' } })).code, 421);
  assert.equal((await req(info.port, '/state', { headers: { Origin: 'evil.example' } })).code, 403);
  assert.equal((await req(info.port, '/state', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).code, 403);
  assert.equal((await req(info.port, '/state', { method: 'POST' })).code, 405);
  assert.equal((await req(info.port, '/../package.json')).code, 404);
  assert.equal((await req(info.port, '/main.js')).code, 404);
});
