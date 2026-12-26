'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { Share, pickAddresses, PRIVATE } = require('../core/share');

const STATE = { v: 1, demo: false, at: 1, source: { found: true, dir: 'C:\\Users\\someone\\.claude\\projects', error: '', list: true, unreadable: 0 }, sessions: [], events: [], totals: {} };
const ask = (url, o = {}) => new Promise((ok, no) => {
  const u = new URL(url), r = http.request({ host: u.hostname, port: u.port, path: o.path || u.pathname, method: o.method || 'GET', headers: Object.assign({ Host: u.host }, o.headers), agent: false }, (a) => { let b = ''; a.setEncoding('utf8'); a.on('data', (d) => { b += d; }); a.on('end', () => ok({ code: a.statusCode, head: a.headers, body: b })); });
  r.on('error', no); r.end();
});
async function open(t, more) {
  const s = new Share(Object.assign({ state: () => STATE }, more)), i = await s.start('127.0.0.1');
  t.after(() => s.stop());
  const [base, key] = i.url.split('/#');
  return { s, i, base, key, me: { 'X-Key': key } };
}

test('the page and all its files open, and the key is in the part of the link that is never sent', async (t) => {
  const x = await open(t), page = await ask(x.base + '/');
  assert.equal(new URL(x.i.url).pathname, '/'); assert.ok(x.key.length >= 22);
  assert.equal(page.code, 200); assert.ok(!page.body.includes('file:')); assert.ok(!page.body.includes(x.key));
  for (const [, src] of page.body.matchAll(/(?:src|href)="([^"]+)"/g)) { const f = await ask(x.base + '/' + src); assert.equal(f.code, 200, src); assert.ok(f.body.length > 100, src); }
});

test('without the right key there is no state', async (t) => {
  const x = await open(t);
  for (const k of [undefined, '', 'A'.repeat(22), x.key.slice(1), x.key + 'A']) assert.equal((await ask(x.base + '/state', { headers: k === undefined ? {} : { 'X-Key': k } })).code, 403, String(k));
  assert.equal((await ask(x.base + '/state', { path: '/state?k=' + x.key })).code, 403);
  assert.equal((await ask(x.base + '/state', { headers: x.me })).code, 200, 'wrong tries by others do not turn it off');
});

test('the state goes out without the folder path', async (t) => {
  const x = await open(t), r = await ask(x.base + '/state', { headers: x.me });
  assert.equal(r.code, 200); assert.ok(!r.body.includes('someone')); assert.equal(JSON.parse(r.body).source.dir, '');
  assert.equal(JSON.parse(r.body).readOnly, true);
  assert.ok(STATE.source.dir, 'the original is not changed'); assert.equal(r.head['access-control-allow-origin'], undefined);
});

test('phone state strips collision file names, gitStat, session title and redacts sensitive names', async (t) => {
  const rich = Object.assign({}, STATE, {
    sessions: [{ id: 's1', title: 'secret user prompt snippet', project: 'demo-app', gitStat: { files: [{ file: 'private-mod.js', changes: 9 }], summary: '1 file changed' }, turns: [] }],
    events: [{ at: 1, sid: 's1', step: 5, kind: 'edit', target: '.env', result: 'ok' }],
    health: { collisions: [{ fileKey: 'abcd1234', file: 'secret.js', sessionIds: ['s1', 's2'] }], loopCount: 1, level: 'alert' },
  });
  const x = await open(t, { state: () => rich });
  const r = await ask(x.base + '/state', { headers: x.me });
  const parsed = JSON.parse(r.body);
  assert.equal(parsed.readOnly, true);
  assert.equal(parsed.health.count, 1);
  assert.deepEqual(parsed.health.collisions, []);
  assert.equal(parsed.sessions[0].title, '');
  assert.equal(parsed.sessions[0].project, 'demo-app');
  assert.equal(rich.sessions[0].title, 'secret user prompt snippet');
  assert.equal(parsed.sessions[0].gitStat, undefined);
  assert.ok(!r.body.includes('secret user prompt snippet'));
  assert.ok(!r.body.includes('private-mod.js'));
  assert.ok(!r.body.includes('abcd1234'));
  assert.ok(!r.body.includes('secret.js'));
  assert.ok(!r.body.includes('.env'));
});

test('it only reads, only its own files, only at its own address', async (t) => {
  const x = await open(t);
  for (const m of ['POST', 'PUT', 'DELETE', 'OPTIONS']) assert.equal((await ask(x.base + '/state', { method: m, headers: x.me })).code, 405);
  for (const p of ['/../package.json', '/main.js', '/core/claude.js', '/%2e%2e/main.js', '/__proto__', '/constructor']) assert.equal((await ask(x.base, { path: p, headers: x.me })).code, 404, p);
  assert.equal((await ask(x.base + '/state', { headers: Object.assign({ Host: 'evil.example' }, x.me) })).code, 421);
});

test('a new start has a new key and the old one is worth nothing', async (t) => {
  const x = await open(t); x.s.stop();
  await assert.rejects(ask(x.base + '/'));
  const again = await x.s.start('127.0.0.1'), [base, key] = again.url.split('/#');
  assert.notEqual(key, x.key); assert.equal((await ask(base + '/state', { headers: x.me })).code, 403);
});

test('two starts at once leave only one page open, and a stop calls off a start on its way', async (t) => {
  const s = new Share({ state: () => STATE }); t.after(() => s.stop());
  const both = await Promise.allSettled([s.start('127.0.0.1'), s.start('127.0.0.1')]);
  assert.deepEqual(both.map((r) => r.status), ['rejected', 'fulfilled']); assert.equal(both[0].reason.code, 'CANCELLED');
  assert.equal((await ask(both[1].value.url.split('#')[0])).code, 200);
  s.stop();
  const p = s.start('127.0.0.1'); s.stop();
  await assert.rejects(p, { code: 'CANCELLED' }); assert.equal(s.server, null);
});

test('a VPN or a virtual machine is not taken for the home network', () => {
  const v4 = (address) => [{ family: 'IPv4', internal: false, address }];
  const nets = { 'NordVPN Tunnel': v4('10.5.0.2'), 'vEthernet (WSL)': v4('172.31.0.1'), Ethernet: v4('192.168.0.7'), 'Wi-Fi': v4('192.168.1.5'), tun0: v4('10.8.0.2'), Public: v4('8.8.8.8'), 'Loopback Pseudo-Interface 1': [{ family: 'IPv4', internal: true, address: '127.0.0.1' }] };
  assert.deepEqual(pickAddresses(nets, '192.168.1.5'), ['192.168.1.5', '192.168.0.7']);
  assert.deepEqual(pickAddresses(nets, '10.5.0.2'), ['192.168.0.7', '192.168.1.5'], 'the VPN is the usual way out, but not offered');
  assert.deepEqual(pickAddresses({}, ''), []);
  for (const a of ['8.8.8.8', '172.32.0.1', '100.64.0.1', '169.254.1.1', '127.0.0.1']) assert.ok(!PRIVATE.test(a), a);
});
