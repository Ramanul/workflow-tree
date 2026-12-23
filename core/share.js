'use strict';
// "On your phone": a small read-only page of the same window, for a phone or tablet on the same Wi-Fi.
// Off until the person turns it on, and off again when the app closes, when they stop it or when the network changes.
//  - listens on one private address only, never on all of them, and answers only to that address (Host is checked)
//  - a new random key every time; the link holds it once, then it moves into a cookie the page cannot read
//  - only GET, only the files listed here, all kept in memory; the state goes out without the folder path
//  - too many wrong keys stop it
const http = require('http');
const crypto = require('crypto');
const dgram = require('dgram');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
const FILES = { 'i18n.js': 'ui', 'demo.js': 'ui', 'flow-colors.js': 'ui', 'art-skins.js': 'ui', 'themes.js': 'ui', 'art-dom.js': 'ui', 'link.js': 'ui', 'app.js': 'ui', 'app.css': 'ui', 'qr.js': 'ui', 'icon.ico': 'ui', 'core/parse.js': '', 'core/state.js': '' };
const TYPE = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', ico: 'image/x-icon', html: 'text/html; charset=utf-8', json: 'application/json' };
const SAFE = {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
const MAX_WRONG = 20;

// The address other devices in the house can reach: the one used by default for outside traffic. Nothing is sent to find it.
function localAddress() {
  return new Promise((done) => {
    const s = dgram.createSocket('udp4');
    const end = (a) => { try { s.close(); } catch (_) { /* already closed */ } done(a && PRIVATE.test(a) ? a : ''); };
    s.on('error', () => end(''));
    s.connect(9, '192.0.2.1', () => end(s.address().address)); // a reserved test address; connecting UDP sends no packet
  });
}
const stillMine = (host) => host === '127.0.0.1' || Object.values(os.networkInterfaces()).some((l) => (l || []).some((a) => a.address === host));
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const forPhone = (state) => Object.assign({}, state, { source: Object.assign({}, state.source, { dir: '' }) });

class Share {
  // o.state() = the newest state or null; o.onStop(why) = told when it stops by itself
  constructor(o) { this.o = o; this.server = null; this.files = null; }

  load() {
    const root = path.join(__dirname, '..'), out = {};
    for (const [name, dir] of Object.entries(FILES)) out['/' + name] = [TYPE[name.split('.').pop()], fs.readFileSync(path.join(root, dir, name))];
    // The server says the rules itself; the page's own copy allows file: addresses, which make no sense here
    out['/'] = [TYPE.html, Buffer.from(fs.readFileSync(path.join(root, 'ui', 'index.html'), 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '').replace('../core/', 'core/').replace('../core/', 'core/'))];
    return out;
  }

  async start(host) {
    if (this.server) return this.info;
    const at = host || await localAddress();
    if (!at) throw Object.assign(new Error('no private network'), { code: 'NONET' });
    this.files = this.files || this.load();
    this.key = crypto.randomBytes(16).toString('base64url'); this.wrong = 0;
    const server = http.createServer((q, r) => this.answer(q, r));
    server.maxConnections = 24; server.headersTimeout = 5000; server.requestTimeout = 5000; server.keepAliveTimeout = 8000;
    await new Promise((ok, no) => { server.once('error', no); server.listen(0, at, ok); });
    server.on('error', () => this.stop('error'));
    this.server = server; this.origin = at + ':' + server.address().port;
    this.info = { url: 'http://' + this.origin + '/k/' + this.key, address: this.origin };
    this.watch = setInterval(() => { if (!stillMine(at)) this.stop('network'); }, 5000); this.watch.unref();
    return this.info;
  }

  stop(why) {
    if (!this.server) return;
    clearInterval(this.watch);
    const s = this.server; this.server = null; this.key = ''; this.info = null;
    s.close(); s.closeAllConnections();
    if (why && this.o.onStop) this.o.onStop(why);
  }

  answer(q, r) {
    const send = (code, type, body, more) => { r.writeHead(code, Object.assign({ 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) }, SAFE, more)); r.end(q.method === 'HEAD' ? undefined : body); };
    const no = (code, text) => send(code, 'text/plain; charset=utf-8', text);
    if (!this.server || q.headers.host !== this.origin) return no(421, 'Wrong address');
    if (q.method !== 'GET' && q.method !== 'HEAD') return no(405, 'Read only');
    const url = q.url.split('?')[0], link = /^\/k\/([\w-]{1,64})$/.exec(url);
    if (link) {
      if (!same(link[1], this.key)) { if (++this.wrong >= MAX_WRONG) setImmediate(() => this.stop('wrong')); return no(403, 'This link is no longer valid. Scan the code again.\nLinkul nu mai este valabil. Scaneaza codul din nou.'); }
      return send(303, 'text/plain', '', { Location: '/', 'Set-Cookie': 'wt=' + this.key + '; HttpOnly; SameSite=Lax; Path=/' });
    }
    const has = /(?:^|;\s*)wt=([\w-]+)/.exec(q.headers.cookie || '');
    if (!has || !same(has[1], this.key)) return no(403, 'Scan the code shown in the app on your computer.\nScaneaza codul din aplicatia de pe calculator.');
    if (url === '/state') { const s = this.o.state(); return s ? send(200, TYPE.json, JSON.stringify(forPhone(s))) : no(503, 'Not ready'); }
    const f = Object.prototype.hasOwnProperty.call(this.files, url) ? this.files[url] : null;
    return f ? send(200, f[0], f[1]) : no(404, 'Not here');
  }
}

module.exports = { Share, localAddress, PRIVATE };
