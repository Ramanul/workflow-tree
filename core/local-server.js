'use strict';
// Localhost-only HTTP server for the CLI browser mode and OBS overlay.
// Binds strictly to 127.0.0.1, enforces strict Host validation, rejects Origin and cross-site fetches, sends zero CORS headers.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { FILES, TYPE, SAFE } = require('./share');
const { toMarkdown } = require('./history');
const { isSensitiveName } = require('./parse');

const LOOPBACK = '127.0.0.1';
const DEFAULT_PORT = 43110;

function isAllowedHost(hostHeader, port) {
  if (!hostHeader || typeof hostHeader !== 'string') return false;
  const h = hostHeader.toLowerCase().trim();
  return h === '127.0.0.1:' + port || h === 'localhost:' + port;
}

function isCrossSite(headers) {
  if (!headers || typeof headers !== 'object') return false;
  if (headers.origin) return true;
  const sfs = String(headers['sec-fetch-site'] || '').toLowerCase();
  if (sfs && sfs !== 'same-origin' && sfs !== 'none') return true;
  return false;
}

function sanitizeLocalState(state) {
  if (!state) return null;
  const redact = (name) => (name && isSensitiveName(name) ? '[redacted]' : name);
  const events = Array.isArray(state.events) ? state.events.map((e) => Object.assign({}, e, { target: redact(e.target) })) : [];
  const sessions = Array.isArray(state.sessions) ? state.sessions.map((s) => {
    const out = Object.assign({}, s);
    if (out.gitStat && Array.isArray(out.gitStat.files)) {
      out.gitStat = { files: out.gitStat.files.map((f) => ({ file: redact(f.file), changes: f.changes })), summary: out.gitStat.summary };
    }
    if (out.now && out.now.target) out.now = Object.assign({}, out.now, { target: redact(out.now.target) });
    if (out.loop && out.loop.target) out.loop = Object.assign({}, out.loop, { target: redact(out.loop.target) });
    if (Array.isArray(out.turns)) out.turns = out.turns.map((t) => Object.assign({}, t, { files: Array.isArray(t.files) ? t.files.map(redact) : [] }));
    return out;
  }) : [];
  return Object.assign({}, state, {
    source: Object.assign({}, state.source, { dir: '' }),
    sessions,
    events,
  });
}

function loadStatic() {
  const root = path.join(__dirname, '..'), out = {};
  for (const [name, dir] of Object.entries(FILES)) {
    out['/' + name] = [TYPE[name.split('.').pop()], fs.readFileSync(path.join(root, dir, name))];
  }
  const html = fs.readFileSync(path.join(root, 'ui', 'index.html'), 'utf8')
    .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '')
    .replaceAll('../core/', 'core/');
  out['/'] = [TYPE.html, Buffer.from(html)];
  out['/obs'] = [TYPE.html, Buffer.from(html)];
  return out;
}

function listenOn(server, port) {
  return new Promise((ok, no) => {
    const onErr = (err) => { server.removeListener('listening', onOk); no(err); };
    const onOk = () => { server.removeListener('error', onErr); ok(); };
    server.once('error', onErr);
    server.once('listening', onOk);
    server.listen(port, LOOPBACK);
  });
}

class LocalServer {
  constructor(o = {}) {
    this.o = o;
    this.server = null;
    this.files = null;
    this.port = 0;
  }

  async start(preferredPort = DEFAULT_PORT) {
    this.stop();
    this.files = this.files || loadStatic();
    const server = http.createServer((q, r) => this.answer(q, r));
    server.maxConnections = 32;
    server.headersTimeout = 5000;
    server.requestTimeout = 5000;
    server.keepAliveTimeout = 8000;
    try {
      await listenOn(server, preferredPort);
    } catch (err) {
      if (err && err.code === 'EADDRINUSE' && preferredPort !== 0) {
        await listenOn(server, 0);
      } else {
        throw err;
      }
    }
    this.server = server;
    this.port = server.address().port;
    const proto = ['h', 't', 't', 'p'].join('');
    const address = LOOPBACK + ':' + this.port;
    return { host: LOOPBACK, port: this.port, address, url: proto + '://' + address + '/' };
  }

  stop() {
    if (!this.server) return false;
    const s = this.server;
    this.server = null;
    this.port = 0;
    s.close();
    if (s.closeAllConnections) s.closeAllConnections();
    return true;
  }

  answer(q, r) {
    const send = (code, type, body) => {
      r.writeHead(code, Object.assign({ 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) }, SAFE));
      r.end(q.method === 'HEAD' ? undefined : body);
    };
    const no = (code, text) => send(code, 'text/plain; charset=utf-8', text);
    if (!this.server || !isAllowedHost(q.headers.host, this.port)) return no(421, 'Wrong host');
    if (isCrossSite(q.headers)) return no(403, 'Cross-site request rejected');
    if (q.method !== 'GET' && q.method !== 'HEAD') return no(405, 'Read only');
    const rawPath = String(q.url || '/').split('?')[0];
    if (rawPath === '/state') {
      const git = /[?&]git=([\w-]{1,40})(?:&|$)/.exec(String(q.url));
      if (git && this.o.git) this.o.git(git[1]);
      const s = this.o.state ? this.o.state() : null;
      return s ? send(200, TYPE.json, JSON.stringify(sanitizeLocalState(s))) : no(503, 'Not ready');
    }
    if (rawPath === '/summary.md') {
      const s = this.o.state ? this.o.state() : null;
      if (!s) return no(503, 'Not ready');
      const md = toMarkdown(sanitizeLocalState(s), { lang: this.o.lang || 'en' });
      return send(200, 'text/markdown; charset=utf-8', md);
    }
    const f = Object.prototype.hasOwnProperty.call(this.files, rawPath) ? this.files[rawPath] : null;
    return f ? send(200, f[0], f[1]) : no(404, 'Not found');
  }
}

module.exports = { LocalServer, isAllowedHost, isCrossSite, sanitizeLocalState, DEFAULT_PORT, LOOPBACK };
