'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const zlib = require('node:zlib');
const { OtlpReceiver, parseTraces, parseLogs } = require('../core/otlp');

const post = (port, path, body, o = {}) => new Promise((ok, no) => {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
  const r = http.request({
    host: '127.0.0.1', port, path, method: o.method || 'POST',
    headers: Object.assign({ Host: '127.0.0.1:' + port, 'Content-Type': 'application/json', 'Content-Length': buf.length }, o.headers),
    agent: false,
  }, (res) => {
    let data = '';
    res.setEncoding('utf8');
    res.on('data', (d) => { data += d; });
    res.on('end', () => ok({ code: res.statusCode, body: data, head: res.headers }));
  });
  r.on('error', no);
  r.end(buf);
});

const SAMPLE_TRACE = {
  resourceSpans: [{
    resource: { attributes: [{ key: 'service.name', value: { stringValue: 'codex-cli' } }] },
    scopeSpans: [{
      spans: [{
        traceId: 'trace123',
        spanId: 'span1',
        name: 'edit_file',
        startTimeUnixNano: '1700000000000000000',
        endTimeUnixNano: '1700000002000000000',
        status: { code: 1 },
        attributes: [
          { key: 'gen_ai.request.model', value: { stringValue: 'gpt-4o' } },
          { key: 'gen_ai.usage.input_tokens', value: { intValue: 1200 } },
          { key: 'gen_ai.usage.output_tokens', value: { intValue: 300 } },
          { key: 'code.file.path', value: { stringValue: 'C:\\secret\\.env' } },
          { key: 'gen_ai.prompt', value: { stringValue: 'SUPER SECRET PROMPT' } },
          { key: 'gen_ai.completion', value: { stringValue: 'SUPER SECRET COMPLETION' } },
          { key: 'exception.message', value: { stringValue: 'LEAKED TOKEN 123' } },
        ],
      }],
    }],
  }],
};

test('parseTraces and parseLogs drop all non-allowlisted prompt/secret attributes', () => {
  const traces = parseTraces(SAMPLE_TRACE);
  assert.equal(traces.length, 1);
  assert.equal(traces[0].agent, 'codex-cli');
  assert.equal(traces[0].target, '[redacted]');
  assert.equal(traces[0].sensitive, true);
  assert.ok(traces[0].fileKey);
  const dump = JSON.stringify(traces);
  assert.ok(!dump.includes('SUPER SECRET'));
  assert.ok(!dump.includes('LEAKED TOKEN'));
  assert.ok(!dump.includes('.env'));

  const logs = parseLogs({
    resourceLogs: [{
      resource: { attributes: [{ key: 'service.name', value: { stringValue: 'gemini-cli' } }] },
      scopeLogs: [{
        logRecords: [{
          timeUnixNano: '1700000000000000000',
          attributes: [
            { key: 'model', value: { stringValue: 'gemini-2.5-pro' } },
            { key: 'input_tokens', value: { intValue: 500 } },
            { key: 'output_tokens', value: { intValue: 100 } },
            { key: 'prompt', value: { stringValue: 'DO NOT KEEP' } },
          ],
        }],
      }],
    }],
  });
  assert.equal(logs.length, 1);
  assert.ok(!JSON.stringify(logs).includes('DO NOT KEEP'));
});

test('OtlpReceiver enforces loopback Host, Origin, JSON, gzip and 1 MiB cap', async (t) => {
  const recv = new OtlpReceiver();
  const info = await recv.start(0);
  t.after(() => recv.stop());
  assert.equal(info.host, '127.0.0.1');

  const ok = await post(info.port, '/v1/traces', JSON.stringify(SAMPLE_TRACE));
  assert.equal(ok.code, 200);
  assert.equal(JSON.parse(ok.body).accepted, 1);
  assert.equal(ok.head['access-control-allow-origin'], undefined);
  assert.equal(recv.items().length, 1);

  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(SAMPLE_TRACE)));
  assert.equal((await post(info.port, '/v1/traces', gz, { headers: { 'Content-Encoding': 'gzip' } })).code, 200);

  assert.equal((await post(info.port, '/v1/traces', '{}', { headers: { Host: 'evil.example' } })).code, 421);
  assert.equal((await post(info.port, '/v1/traces', '{}', { headers: { Origin: 'evil.example' } })).code, 403);
  assert.equal((await post(info.port, '/v1/traces', '{}', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).code, 403);
  assert.equal((await post(info.port, '/v1/traces', '{}', { headers: { 'Content-Type': 'text/plain' } })).code, 415);
  assert.equal((await post(info.port, '/v1/traces', '{}', { method: 'GET' })).code, 405);
  assert.equal((await post(info.port, '/v1/traces', Buffer.alloc(1024 * 1024 + 10, 65))).code, 413);
});
