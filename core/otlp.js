'use strict';
// Opt-in localhost-only OTLP/HTTP JSON receiver (127.0.0.1, POST /v1/traces and /v1/logs).
// Strict attribute allowlist: never keeps prompts, completions, exception messages or full commands.
const http = require('http');
const zlib = require('zlib');
const { Turns, STEP_OF, isSensitiveName, normFileKey } = require('./parse');

const LOOPBACK = '127.0.0.1';
const DEFAULT_OTLP_PORT = 4318;
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_SESSIONS = 20;
const MAX_CALLS_PER_SESSION = 200;
const TTL_MS = 24 * 3600000;

function isAllowedHost(hostHeader, port) {
  if (!hostHeader || typeof hostHeader !== 'string') return false;
  const h = hostHeader.toLowerCase().trim();
  return h === '127.0.0.1:' + port || h === 'localhost:' + port;
}

function isCrossSite(headers) {
  if (!headers || typeof headers !== 'object') return false;
  if (headers.origin) return true;
  const sfs = String(headers['sec-fetch-site'] || '').toLowerCase();
  return Boolean(sfs && sfs !== 'same-origin' && sfs !== 'none');
}

function unwrapVal(v) {
  if (!v || typeof v !== 'object') return undefined;
  if (v.stringValue !== undefined) return String(v.stringValue);
  if (v.intValue !== undefined) return Number(v.intValue);
  if (v.doubleValue !== undefined) return Number(v.doubleValue);
  if (v.boolValue !== undefined) return Boolean(v.boolValue);
  return undefined;
}

// Strict allowlist: drops every attribute key not explicitly listed here.
const ATTR_ALLOW = new Set([
  'service.name', 'session.id', 'gen_ai.conversation.id', 'gen_ai.system',
  'gen_ai.response.model', 'gen_ai.request.model', 'llm.model_name', 'model',
  'gen_ai.usage.input_tokens', 'gen_ai.usage.prompt_tokens', 'llm.token_count.prompt', 'input_tokens',
  'gen_ai.usage.output_tokens', 'gen_ai.usage.completion_tokens', 'llm.token_count.completion', 'output_tokens',
  'gen_ai.usage.cache_read_input_tokens', 'gen_ai.usage.cache_read.input_tokens', 'cache_read_tokens', 'cache_read_input_tokens',
  'tool.name', 'gen_ai.tool.name', 'code.file.path', 'event.name', 'duration_ms',
]);

function allowAttrs(list) {
  const out = Object.create(null);
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    if (item && typeof item.key === 'string' && ATTR_ALLOW.has(item.key)) {
      out[item.key] = unwrapVal(item.value);
    }
  }
  return out;
}

function nanoToMs(nano) {
  if (nano === undefined || nano === null || nano === '') return 0;
  const s = String(nano).trim();
  if (!/^\d+$/.test(s)) return 0;
  try {
    const ms = Number(BigInt(s) / 1000000n);
    return Number.isFinite(ms) && ms > 0 ? ms : 0;
  } catch { return 0; }
}

const baseName = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';
const posNum = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };

function kindFromTool(name) {
  const n = String(name || '').toLowerCase();
  if (/edit|write|patch|replace/.test(n)) return 'edit';
  if (/read|grep|glob|search|list/.test(n)) return 'read';
  if (/test|pytest|jest|vitest|lint|check/.test(n)) return 'test';
  if (/bash|shell|exec|command|run/.test(n)) return 'shell';
  if (/web|fetch|http/.test(n)) return 'web';
  return 'other';
}

function parseTraces(payload, now = Date.now()) {
  const out = [];
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.resourceSpans)) return out;
  for (const rs of payload.resourceSpans) {
    if (!rs || typeof rs !== 'object') continue;
    const ra = allowAttrs(rs.resource && rs.resource.attributes);
    const service = String(ra['service.name'] || 'otlp-agent').slice(0, 32);
    const scopes = Array.isArray(rs.scopeSpans) ? rs.scopeSpans : (Array.isArray(rs.instrumentationLibrarySpans) ? rs.instrumentationLibrarySpans : []);
    for (const ss of scopes) {
      if (!ss || !Array.isArray(ss.spans)) continue;
      for (const sp of ss.spans) {
        if (!sp || typeof sp !== 'object') continue;
        const a = allowAttrs(sp.attributes);
        const startMs = nanoToMs(sp.startTimeUnixNano) || now;
        const endMs = nanoToMs(sp.endTimeUnixNano);
        const sid = String(a['session.id'] || a['gen_ai.conversation.id'] || sp.traceId || service).replace(/[^\w-]/g, '').slice(0, 32) || service;
        const tool = String(a['tool.name'] || a['gen_ai.tool.name'] || sp.name || 'span').slice(0, 32);
        const rawFile = a['code.file.path'] ? String(a['code.file.path']) : '';
        const target = rawFile ? baseName(rawFile).slice(0, 48) : tool;
        const sensitive = rawFile ? isSensitiveName(target) : false;
        const fileKey = rawFile ? normFileKey(rawFile, '') : '';
        const kind = kindFromTool(tool);
        const isErr = Boolean(sp.status && (sp.status.code === 2 || sp.status.code === 'STATUS_CODE_ERROR'));
        out.push({
          id: String(sp.spanId || (sid + ':' + startMs + ':' + out.length)),
          sid,
          agent: service,
          model: String(a['gen_ai.response.model'] || a['gen_ai.request.model'] || a['llm.model_name'] || '').slice(0, 64),
          startMs,
          endMs: endMs >= startMs ? endMs : 0,
          ok: endMs > 0 ? !isErr : (isErr ? false : null),
          kind,
          step: STEP_OF[kind] || 6,
          target: sensitive ? '[redacted]' : target,
          fileKey,
          sensitive,
          usage: {
            input_tokens: posNum(a['gen_ai.usage.input_tokens'] ?? a['gen_ai.usage.prompt_tokens'] ?? a['llm.token_count.prompt']),
            output_tokens: posNum(a['gen_ai.usage.output_tokens'] ?? a['gen_ai.usage.completion_tokens'] ?? a['llm.token_count.completion']),
            cache_read_input_tokens: posNum(a['gen_ai.usage.cache_read_input_tokens'] ?? a['gen_ai.usage.cache_read.input_tokens']),
          },
        });
      }
    }
  }
  return out;
}

function parseLogs(payload, now = Date.now()) {
  const out = [];
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.resourceLogs)) return out;
  for (const rl of payload.resourceLogs) {
    if (!rl || typeof rl !== 'object') continue;
    const ra = allowAttrs(rl.resource && rl.resource.attributes);
    const service = String(ra['service.name'] || 'otlp-agent').slice(0, 32);
    const scopes = Array.isArray(rl.scopeLogs) ? rl.scopeLogs : (Array.isArray(rl.instrumentationLibraryLogs) ? rl.instrumentationLibraryLogs : []);
    for (const sl of scopes) {
      if (!sl || !Array.isArray(sl.logRecords)) continue;
      for (const lr of sl.logRecords) {
        if (!lr || typeof lr !== 'object') continue;
        const a = allowAttrs(lr.attributes);
        const tsMs = nanoToMs(lr.timeUnixNano || lr.observedTimeUnixNano) || now;
        const inp = posNum(a['input_tokens'] ?? a['gen_ai.usage.input_tokens']);
        const outp = posNum(a['output_tokens'] ?? a['gen_ai.usage.output_tokens']);
        const cache = posNum(a['cache_read_tokens'] ?? a['cache_read_input_tokens']);
        if (!inp && !outp && !cache) continue;
        const sid = String(a['session.id'] || a['gen_ai.conversation.id'] || lr.traceId || service).replace(/[^\w-]/g, '').slice(0, 32) || service;
        const evName = String(a['event.name'] || 'api_request').slice(0, 32);
        out.push({
          id: String(lr.spanId || ('log:' + tsMs + ':' + out.length)),
          sid,
          agent: service,
          model: String(a['model'] || a['gen_ai.response.model'] || a['gen_ai.request.model'] || '').slice(0, 64),
          startMs: tsMs,
          endMs: tsMs,
          ok: true,
          kind: 'other',
          step: 4,
          target: evName,
          fileKey: '',
          sensitive: false,
          usage: { input_tokens: inp, output_tokens: outp, cache_read_input_tokens: cache },
        });
      }
    }
  }
  return out;
}

function readBody(req, encoding) {
  return new Promise((ok, no) => {
    const chunks = [];
    let size = 0, failed = false;
    req.on('data', (chunk) => {
      if (failed) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        failed = true;
        chunks.length = 0;
        no(Object.assign(new Error('Body too large'), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (failed) return;
      const raw = Buffer.concat(chunks);
      if (encoding === 'gzip') {
        zlib.gunzip(raw, { maxOutputLength: MAX_BODY_BYTES }, (err, decoded) => {
          if (err) no(Object.assign(new Error(err.code === 'ERR_BUFFER_TOO_LARGE' ? 'Decompressed body too large' : 'Invalid gzip'), { status: err.code === 'ERR_BUFFER_TOO_LARGE' ? 413 : 400 }));
          else ok(decoded);
        });
      } else {
        ok(raw);
      }
    });
    req.on('error', (err) => { if (!failed) no(err); });
  });
}

class OtlpReceiver {
  constructor() {
    this.server = null;
    this.port = 0;
    this.sessions = new Map();
  }

  ingest(records, now = Date.now()) {
    for (const r of records) {
      let entry = this.sessions.get(r.sid);
      if (!entry) {
        entry = { id: 'otlp-' + r.sid.slice(0, 8), agent: r.agent, turns: new Turns(), lastAt: now };
        entry.turns.begin('otlp', r.startMs, 'auto', false);
        entry.turns.title = r.agent + ' · ' + r.sid.slice(0, 8);
        this.sessions.set(r.sid, entry);
      }
      if (r.agent) entry.agent = r.agent;
      if (r.model) entry.turns.model = r.model;
      const at = Math.max(r.endMs || 0, r.startMs || 0, now);
      if (at > entry.lastAt) entry.lastAt = at;
      if (at > entry.turns.lastAt) entry.turns.lastAt = at;
      entry.turns.turn.thought = true;
      entry.turns.turn.usage.set(r.id, r.usage);
      entry.turns.turn.calls.set(r.id, {
        id: r.id, at: r.startMs, end: r.endMs, ok: r.ok, batch: r.id,
        kind: r.kind, step: r.step, target: r.target, fileKey: r.fileKey, sensitive: r.sensitive,
      });
      if (entry.turns.turn.calls.size > MAX_CALLS_PER_SESSION) {
        const first = entry.turns.turn.calls.keys().next().value;
        entry.turns.turn.calls.delete(first);
      }
    }
    for (const [k, v] of this.sessions) {
      if (now - v.lastAt > TTL_MS) this.sessions.delete(k);
    }
    while (this.sessions.size > MAX_SESSIONS) {
      const oldest = Array.from(this.sessions.entries()).sort((a, b) => a[1].lastAt - b[1].lastAt)[0];
      if (!oldest) break;
      this.sessions.delete(oldest[0]);
    }
  }

  items(now = Date.now()) {
    const out = [];
    for (const entry of this.sessions.values()) {
      if (now - entry.lastAt > TTL_MS) continue;
      const hasOpen = Array.from(entry.turns.turn.calls.values()).some((c) => !c.end);
      const busy = hasOpen || now - entry.lastAt <= 45000;
      out.push({
        id: entry.id,
        agent: entry.agent,
        turns: entry.turns,
        reg: { status: busy ? 'busy' : 'idle', alive: true, statusAt: entry.lastAt, name: entry.turns.title },
        helpers: 0,
        fileAt: entry.lastAt,
      });
    }
    return out;
  }

  async start(preferredPort = DEFAULT_OTLP_PORT) {
    this.stop();
    const server = http.createServer((q, r) => this.handle(q, r));
    server.maxConnections = 16;
    server.headersTimeout = 5000;
    server.requestTimeout = 5000;
    const listen = (p) => new Promise((ok, no) => {
      const onErr = (e) => { server.removeListener('listening', onOk); no(e); };
      const onOk = () => { server.removeListener('error', onErr); ok(); };
      server.once('error', onErr); server.once('listening', onOk);
      server.listen(p, LOOPBACK);
    });
    try { await listen(preferredPort); }
    catch (err) {
      if (err && err.code === 'EADDRINUSE' && preferredPort !== 0) await listen(0);
      else throw err;
    }
    this.server = server;
    this.port = server.address().port;
    return { on: true, host: LOOPBACK, port: this.port, address: LOOPBACK + ':' + this.port + '/v1/traces' };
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

  async handle(q, r) {
    const send = (code, body, close) => {
      const text = JSON.stringify(body);
      const headers = { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(text), 'Cache-Control': 'no-store' };
      if (close) headers.Connection = 'close';
      r.writeHead(code, headers);
      r.end(text);
    };
    if (!this.server || !isAllowedHost(q.headers.host, this.port)) return send(421, { error: 'wrong_host' });
    if (isCrossSite(q.headers)) return send(403, { error: 'cross_site' });
    if (q.method !== 'POST') return send(405, { error: 'method_not_allowed' });
    const url = String(q.url || '').split('?')[0];
    if (url !== '/v1/traces' && url !== '/v1/logs') return send(404, { error: 'not_found' });
    const ct = String(q.headers['content-type'] || '').toLowerCase();
    if (!ct.includes('application/json')) return send(415, { error: 'json_only' });
    try {
      const buf = await readBody(q, String(q.headers['content-encoding'] || '').toLowerCase());
      const payload = JSON.parse(buf.toString('utf8'));
      const records = url === '/v1/traces' ? parseTraces(payload) : parseLogs(payload);
      this.ingest(records);
      return send(200, { accepted: records.length });
    } catch (e) {
      const code = e && e.status ? e.status : 400;
      return send(code, { error: 'bad_payload' }, code === 413);
    }
  }
}

module.exports = { OtlpReceiver, parseTraces, parseLogs, DEFAULT_OTLP_PORT, MAX_BODY_BYTES };
