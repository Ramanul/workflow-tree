'use strict';
// "On your phone": a small read-only page of the same window, for a phone or tablet on the same Wi-Fi.
// Off until the person turns it on, and off again when the app closes, when they stop it or when the network changes.
//  - listens on one private address only, never on all of them, and answers only to that address (Host is checked)
//  - a new random key of 128 bits every time. It stands after the # in the link, a part browsers never send; the page
//    sends it only with the question for the state. So the link also works after "open in Chrome" or a reload.
//  - without the key a visitor gets the empty page, which is public code anyway, and never the state
//  - only GET, only the files listed here, all kept in memory; the state goes out without the folder path
const http = require('http');
const crypto = require('crypto');
const dgram = require('dgram');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { isSensitiveName } = require('./parse');

const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
const FILES = {
  'i18n.js': 'ui', 'demo.js': 'ui', 'flow-colors.js': 'ui', 'art-skins.js': 'ui', 'themes.js': 'ui',
  'art-dom.js': 'ui', 'notify.js': 'ui', 'link.js': 'ui', 'app.js': 'ui', 'app.css': 'ui', 'qr.js': 'ui', 'icon.ico': 'ui',
  'core/parse.js': '', 'core/cost.js': '', 'core/health.js': '', 'core/history.js': '', 'core/alerts.js': '', 'core/state.js': '',
};
const TYPE = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', ico: 'image/x-icon', html: 'text/html; charset=utf-8', json: 'application/json' };
const SAFE = {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
// The addresses of this computer that a phone in the house may reach, the likeliest first. A VPN or a virtual machine has
// private addresses too, which a phone cannot reach, so they are left out by name; the person can try the others.
const NOT_HOME = /vethernet|virtual|vmware|vbox|hyper-v|wsl|docker|podman|br-|virbr|veth|tailscale|zerotier|hamachi|vpn|wireguard|^wg|^tun|^tap|utun|ppp|loopback|bluetooth/i;
function pickAddresses(nets, usual) {
  const all = Object.entries(nets).flatMap(([name, l]) => (l || []).filter((a) => a.family === 'IPv4' && !a.internal && PRIVATE.test(a.address) && !NOT_HOME.test(name)).map((a) => a.address));
  return [...new Set(all)].sort((a, b) => (b === usual) - (a === usual));
}
// The address used by default for outside traffic. Connecting UDP sends no packet; the target is a reserved test address.
function usualAddress() {
  return new Promise((done) => {
    const s = dgram.createSocket('udp4'), end = (a) => { try { s.close(); } catch (_) { /* already closed */ } done(a); };
    s.on('error', () => end(''));
    s.connect(9, '192.0.2.1', () => end(s.address().address));
  });
}
const localAddresses = async () => pickAddresses(os.networkInterfaces(), await usualAddress());
const stillMine = (host) => host === '127.0.0.1' || Object.values(os.networkInterfaces()).some((l) => (l || []).some((a) => a.address === host));
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const redactFile = (name) => (name && isSensitiveName(name) ? '[redacted]' : name);
const forPhone = (state) => {
  const h = state && state.health;
  const cols = h && Array.isArray(h.collisions) ? h.collisions : [];
  const health = h ? { count: cols.length, collisions: [], loopCount: Number(h.loopCount) || 0, level: h.level || 'ok' } : undefined;
  const events = Array.isArray(state && state.events) ? state.events.map((e) => Object.assign({}, e, { target: redactFile(e.target) })) : [];
  const sessions = Array.isArray(state && state.sessions) ? state.sessions.map((s) => {
    const out = Object.assign({}, s, { title: '' });
    delete out.gitStat;
    if (out.now && out.now.target) out.now = Object.assign({}, out.now, { target: redactFile(out.now.target) });
    if (out.loop && out.loop.target) out.loop = Object.assign({}, out.loop, { target: redactFile(out.loop.target) });
    if (Array.isArray(out.turns)) out.turns = out.turns.map((t) => Object.assign({}, t, { files: Array.isArray(t.files) ? t.files.map(redactFile) : [] }));
    return out;
  }) : [];
  return Object.assign({}, state, {
    readOnly: true,
    source: Object.assign({}, state.source, { dir: '' }),
    sessions,
    events,
    health,
  });
};

class Share {
  // o.state() = the newest state or null; o.onStop(why) = told when it stops by itself
  constructor(o) { this.o = o; this.server = null; this.files = null; }

  load() {
    const root = path.join(__dirname, '..'), out = {};
    for (const [name, dir] of Object.entries(FILES)) out['/' + name] = [TYPE[name.split('.').pop()], fs.readFileSync(path.join(root, dir, name))];
    // The server says the rules itself; the page's own copy allows file: addresses, which make no sense here
    out['/'] = [TYPE.html, Buffer.from(fs.readFileSync(path.join(root, 'ui', 'index.html'), 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '').replaceAll('../core/', 'core/'))];
    return out;
  }

  // host: one of the addresses offered before, or empty for the likeliest
  async start(host) {
    const turn = this.turn = (this.turn || 0) + 1; // of two starts at once, only the last one stays
    const own = host === '127.0.0.1' ? [host] : await localAddresses(), at = own.includes(host) ? host : own[0];
    const late = () => { if (turn !== this.turn) throw Object.assign(new Error('another start came after this one'), { code: 'CANCELLED' }); };
    late();
    if (this.server && this.info.host === at) return this.info;
    this.close();
    if (!at) throw Object.assign(new Error('no private network'), { code: 'NONET' });
    this.files = this.files || this.load();
    const server = http.createServer((q, r) => this.answer(q, r));
    server.maxConnections = 24; server.headersTimeout = 5000; server.requestTimeout = 5000; server.keepAliveTimeout = 8000;
    await new Promise((ok, no) => { server.once('error', no); server.listen(0, at, ok); });
    try { late(); } catch (e) { server.close(); throw e; }
    server.on('error', () => this.stop('error'));
    this.server = server; this.key = crypto.randomBytes(16).toString('base64url'); this.origin = at + ':' + server.address().port;
    this.info = { url: 'http://' + this.origin + '/#' + this.key, host: at, others: own.filter((a) => a !== at) };
    this.watch = setInterval(() => { if (!stillMine(at)) this.stop('network'); }, 5000); this.watch.unref();
    return this.info;
  }

  stop(why) {
    this.turn = (this.turn || 0) + 1; // a start still on its way is called off too
    if (this.close() && why && this.o.onStop) this.o.onStop(why);
  }

  close() {
    if (!this.server) return false;
    clearInterval(this.watch);
    const s = this.server; this.server = null; this.key = ''; this.info = null;
    s.close(); s.closeAllConnections();
    return true;
  }

  answer(q, r) {
    const send = (code, type, body, more) => { r.writeHead(code, Object.assign({ 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) }, SAFE, more)); r.end(q.method === 'HEAD' ? undefined : body); };
    const no = (code, text) => send(code, 'text/plain; charset=utf-8', text);
    if (!this.server || q.headers.host !== this.origin) return no(421, 'Wrong address');
    if (q.method !== 'GET' && q.method !== 'HEAD') return no(405, 'Read only');
    const url = q.url.split('?')[0];
    if (url === '/state') {
      if (!same(q.headers['x-key'] || '', this.key)) return no(403, 'Wrong key');
      const s = this.o.state();
      return s ? send(200, TYPE.json, JSON.stringify(forPhone(s))) : no(503, 'Not ready');
    }
    const f = Object.prototype.hasOwnProperty.call(this.files, url) ? this.files[url] : null;
    return f ? send(200, f[0], f[1]) : no(404, 'Not here');
  }
}

module.exports = { Share, pickAddresses, PRIVATE, FILES, TYPE, SAFE, forPhone };
