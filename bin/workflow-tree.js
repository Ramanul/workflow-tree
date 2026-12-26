#!/usr/bin/env node
'use strict';
// Local CLI launcher for Workflow Tree without Electron.
// Starts a loopback-only HTTP server on 127.0.0.1 and reads local session files read-only.
const { spawn } = require('child_process');
const { MultiSource } = require('../core/sources');
const { DEFAULT_OTLP_PORT } = require('../core/otlp');
const { LocalServer, DEFAULT_PORT } = require('../core/local-server');
const { fmtUsd } = require('../core/cost');
const demoMod = require('../ui/demo');

function parseArgs(argv) {
  const out = { port: DEFAULT_PORT, open: true, demo: false, obs: false, budget: 0, otlp: false, otlpPort: DEFAULT_OTLP_PORT, dir: '', help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--no-open') out.open = false;
    else if (a === '--demo') out.demo = true;
    else if (a === '--obs') out.obs = true;
    else if (a === '--otlp') out.otlp = true;
    else if (a.startsWith('--otlp=')) {
      const n = Number(a.slice(7));
      if (Number.isInteger(n) && n >= 0 && n <= 65535) { out.otlp = true; out.otlpPort = n; }
    } else if (a.startsWith('--dir=')) {
      const d = a.slice(6).trim();
      if (d) out.dir = d;
    } else if (a === '--dir' && i + 1 < argv.length) {
      const d = String(argv[i + 1] || '').trim();
      if (d) { out.dir = d; i++; }
    } else if (a.startsWith('--port=')) {
      const n = Number(a.slice(7));
      if (Number.isInteger(n) && n >= 0 && n <= 65535) out.port = n;
    } else if (a.startsWith('--budget=')) {
      const n = Number(a.slice(9));
      if (Number.isFinite(n) && n >= 0) out.budget = n;
    }
  }
  return out;
}

function openBrowser(target) {
  const cmd = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', target] : [target];
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true });
    child.unref();
  } catch (_) { /* printing address below is enough */ }
}

function tickerLine(state, budget) {
  const tot = state.totals || { working: 0, waiting: 0, stopped: 0, unknown: 0 };
  const open = tot.working + tot.waiting;
  const cost = state.cost && state.cost.usd != null ? (state.cost.level === 'sure' ? fmtUsd(state.cost.usd) : '~' + fmtUsd(state.cost.usd)) : 'unknown';
  const h = state.health || { collisions: [], loopCount: 0 };
  const cols = Array.isArray(h.collisions) ? h.collisions.length : Number(h.count || 0);
  const b = budget > 0 && state.cost && state.cost.usd != null && state.cost.usd >= budget ? ' BUDGET!' : '';
  return '[Open: ' + open + ' | Working: ' + tot.working + ' | Waiting: ' + tot.waiting + ' | API est: ' + cost + ' | Col: ' + cols + ' | Loop: ' + (h.loopCount || 0) + b + ']';
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write([
      'Workflow Tree CLI (local, read-only, zero Electron)',
      'Usage: workflow-tree [--dir=<path>] [--port=<n>] [--no-open] [--demo] [--obs] [--budget=<usd>] [--otlp[=<port>]]',
      'Tip (WSL / custom folder): pass --dir=<path> or set CLAUDE_CONFIG_DIR to your .claude folder.',
      '',
    ].join('\n'));
    return;
  }

  let latest = null;
  let reading = false;
  const demo = opts.demo ? demoMod.create(Date.now()) : null;
  const source = demo ? null : new MultiSource(opts.dir ? { home: opts.dir } : undefined);
  let otlpInfo = null;
  if (source && opts.otlp) {
    otlpInfo = await source.otlp.start(opts.otlpPort);
  }

  async function refresh() {
    if (reading) return;
    reading = true;
    try {
      latest = demo ? demo.read(Date.now(), 'en') : await source.read();
      if (!opts.open && latest && process.stdout.isTTY) {
        process.stdout.write('\r' + tickerLine(latest, opts.budget) + '   ');
      }
    } catch (_) { /* keep polling */ }
    finally { reading = false; }
  }

  const server = new LocalServer({ state: () => latest, git: (id) => { if (source) source.wantGit(id); } });
  await refresh();
  const info = await server.start(opts.port);
  const pathSuffix = opts.obs ? 'obs' : '';
  const openUrl = info.url + pathSuffix;

  process.stdout.write('Workflow Tree listening on ' + info.address + (opts.obs ? '/obs' : '/') + '\n');
  process.stdout.write('OBS overlay: ' + info.address + '/obs  |  Compact: ' + info.address + '/obs?compact=1\n');
  if (otlpInfo && otlpInfo.on) process.stdout.write('OTLP receiver: ' + otlpInfo.address + '\n');
  if (opts.demo) process.stdout.write('Mode: EXAMPLE (made-up data)\n');
  if (!opts.open && latest) process.stdout.write(tickerLine(latest, opts.budget) + '\n');
  if (opts.open) openBrowser(openUrl);

  const timer = setInterval(refresh, 1000);
  const shutdown = () => {
    clearInterval(timer);
    server.stop();
    if (source) source.stopOtlp();
    if (!opts.open && process.stdout.isTTY) process.stdout.write('\n');
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

if (require.main === module) {
  main().catch((err) => {
    process.stderr.write(String((err && err.message) || err) + '\n');
    process.exit(1);
  });
}

module.exports = { parseArgs, tickerLine };
