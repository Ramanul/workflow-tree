'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { Share, PRIVATE } = require('../core/share');

const STATE = { v: 1, demo: false, at: 1, source: { found: true, dir: 'C:\\Users\\someone\\.claude\\projects', error: '', list: true, unreadable: 0 }, sessions: [], events: [], totals: {} };
const ask = (url, o = {}) => new Promise((ok, no) => {
  const u = new URL(url), r = http.request({ host: u.hostname, port: u.port, path: o.path || u.pathname, method: o.method || 'GET', headers: Object.assign({ Host: u.host }, o.headers), agent: false }, (a) => { let b = ''; a.setEncoding('utf8'); a.on('data', (d) => { b += d; }); a.on('end', () => ok({ code: a.statusCode, head: a.headers, body: b })); });
  r.on('error', no); r.end();
});
async function open(t, more) {
  const s = new Share(Object.assign({ state: () => STATE }, more)), i = await s.start('127.0.0.1');
  t.after(() => s.stop());
  const first = await ask(i.url), cookie = first.head['set-cookie'][0];
  return { s, i, base: 'http://' + i.address, first, cookie, me: { Cookie: cookie.split(';')[0] } };
}

test('the link opens the page once and the key leaves the address', async (t) => {
  const x = await open(t);
  assert.equal(x.first.code, 303); assert.equal(x.first.head.location, '/');
  assert.match(x.cookie, /HttpOnly/); assert.match(x.cookie, /SameSite=Lax/);
  const page = await ask(x.base + '/', { headers: x.me });
  assert.equal(page.code, 200);
  for (const [, src] of page.body.matchAll(/(?:src|href)="([^"]+)"/g)) { const f = await ask(x.base + '/' + src, { headers: x.me }); assert.equal(f.code, 200, src); assert.ok(f.body.length > 100, src); }
  assert.ok(!page.body.includes('file:'));
});

test('without the key there is nothing: no page, no file, no state', async (t) => {
  const x = await open(t);
  for (const p of ['/', '/app.js', '/state']) assert.equal((await ask(x.base + p)).code, 403, p);
  assert.equal((await ask(x.base + '/state', { headers: { Cookie: 'wt=' + 'A'.repeat(22) } })).code, 403);
});

test('the state goes out without the folder path', async (t) => {
  const x = await open(t), r = await ask(x.base + '/state', { headers: x.me });
  assert.equal(r.code, 200); assert.ok(!r.body.includes('someone')); assert.equal(JSON.parse(r.body).source.dir, '');
  assert.ok(STATE.source.dir, 'the original is not changed');
});

test('it only reads, only its own files, only at its own address', async (t) => {
  const x = await open(t);
  for (const m of ['POST', 'PUT', 'DELETE']) assert.equal((await ask(x.base + '/state', { method: m, headers: x.me })).code, 405);
  for (const p of ['/../package.json', '/main.js', '/core/claude.js', '/%2e%2e/main.js', '/__proto__', '/constructor']) assert.equal((await ask(x.base, { path: p, headers: x.me })).code, 404, p);
  assert.equal((await ask(x.base + '/state', { headers: Object.assign({ Host: 'evil.example' }, x.me) })).code, 421);
});

test('guessing stops it, and a new start has a new key', async (t) => {
  let why = '';
  const x = await open(t, { onStop: (w) => { why = w; } }), old = x.i.url;
  for (let n = 0; n < 20; n++) assert.equal((await ask(x.base + '/k/wrong' + n)).code, 403);
  await new Promise((r) => setImmediate(() => setImmediate(r)));
  assert.equal(why, 'wrong');
  await assert.rejects(ask(x.base + '/'));
  const again = await x.s.start('127.0.0.1');
  assert.notEqual(again.url.split('/k/')[1], old.split('/k/')[1]);
});

test('only private addresses are used', () => {
  for (const a of ['192.168.1.5', '10.0.0.2', '172.16.0.1', '172.31.9.9']) assert.ok(PRIVATE.test(a), a);
  for (const a of ['8.8.8.8', '172.32.0.1', '100.64.0.1', '169.254.1.1', '127.0.0.1']) assert.ok(!PRIVATE.test(a), a);
});
