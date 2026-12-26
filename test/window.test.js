'use strict';
// Opens the real window with an empty profile and one made-up session, uses every control the way a person does and
// checks what each one changed on screen. WT_APP=<path to a packed program> runs the same test on a finished copy.
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { Script } = require('./helpers');

const root = path.join(__dirname, '..'), packed = process.env.WT_APP;
const electron = () => { try { return require('electron'); } catch { return ''; } };
const skip = typeof WebSocket === 'undefined' ? 'this test talks to the window over a WebSocket, which Node has from version 22' : process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY ? 'no screen here' : false;

async function until(what, f, ms = 30000) {
  const end = Date.now() + ms; let last;
  while (Date.now() < end) { try { const v = await f(); if (v) return v; } catch (e) { last = e; } await new Promise((r) => setTimeout(r, 50)); }
  throw new Error('waited too long for: ' + what + (last ? ' (' + last.message + ')' : ''));
}

async function open(home, more = []) {
  const data = path.join(home, 'data'), claude = path.join(home, '.claude');
  const env = { ...process.env, HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'roaming'), LOCALAPPDATA: path.join(home, 'local'), CLAUDE_CONFIG_DIR: claude };
  delete env.ELECTRON_RUN_AS_NODE;
  const args = [...(packed ? [] : [root]), '--user-data-dir=' + data, '--remote-debugging-port=0', '--share-host=127.0.0.1', '--disable-features=CalculateNativeWinOcclusion', ...more, ...(process.platform === 'linux' && process.env.CI ? ['--no-sandbox'] : [])];
  const child = spawn(packed || electron(), args, { env, stdio: 'ignore', detached: process.platform !== 'win32' });
  const gone = new Promise((r) => child.once('exit', r)), problems = [];
  const close = async () => {
    if (child.exitCode === null) { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); else try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ } }
    await gone;
  };
  try {
    const port = await until('the program to start', () => Number(fs.readFileSync(path.join(data, 'DevToolsActivePort'), 'utf8').split('\n')[0]));
    const page = await until('the window', async () => (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((t) => t.type === 'page' && t.url.includes('index.html')));
    const ws = new WebSocket(page.webSocketDebuggerUrl), open = new Map(); let id = 0;
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id) { open.get(m.id)(m); open.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      else if (m.method === 'Network.requestWillBeSent' && !/^(file|data):/.test(m.params.request.url)) problems.push('network: ' + m.params.request.url);
    };
    const send = (method, params = {}) => new Promise((r) => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    await send('Runtime.enable'); await send('Network.enable');
    const js = async (code) => {
      const m = await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true, userGesture: true });
      if (m.error || m.result.exceptionDetails) throw new Error(code + ' -> ' + (m.error ? m.error.message : m.result.exceptionDetails.exception?.description));
      return m.result.result.value;
    };
    return { js, send, problems, data, close: async () => { ws.close(); await close(); }, see: (what, code) => until(what, () => js(code), 10000) };
  } catch (e) { await close(); throw e; }
}

test('every control of the window does what it says', { skip, timeout: 90000 }, async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-window-')), dir = path.join(home, '.claude', 'projects', 'p');
  fs.mkdirSync(dir, { recursive: true });
  const s = new Script({ t: Date.now() - 4000 }).ask().use('Edit', { file_path: 'made-up.js' });
  fs.writeFileSync(path.join(dir, s.id + '.jsonl'), s.text());
  let w;
  try {
    w = await open(home);
    const { js, see } = w, click = (q) => js(`document.querySelector(${JSON.stringify(q)}).click()`), text = (q) => js(`document.querySelector(${JSON.stringify(q)}).textContent`);
    await see('the made-up session', `document.querySelectorAll('#cards [data-run-id]').length === 1`);

    // Whatever the width of the window, every button of the top bar stays inside it
    const cut = []; await click('#demo'); await see('the example, which has the longest words', `document.querySelector('#badge').textContent.length > 10`);
    for (const lang of ['en', 'ro']) for (const width of [320, 480, 700, 860, 1000, 1093, 1161, 1200, 1240, 1280, 1304, 1366, 1500, 1920]) {
      await click(`[data-lang=${lang}]`); await w.send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: false });
      const right = await js(`Math.max(...[...document.querySelectorAll('.titlebar > *, .titlebar button')].map((e) => e.getBoundingClientRect().right))`);
      if (right > width + 1) cut.push(lang + ' ' + width + ' -> ' + Math.round(right));
    }
    await w.send('Emulation.clearDeviceMetricsOverride'); assert.deepEqual(cut, []); await click('#demo');

    await click('[data-lang=ro]'); const ro = await text('#help-btn');
    await click('[data-lang=en]'); assert.notEqual(await text('#help-btn'), ro);

    const themes = await js(`[...document.getElementById('theme').options].map((o) => o.value)`);
    assert.ok(themes.length >= 8);
    const noCard = await js(`WTArt.info().reason.startsWith('no ')`); // a test machine in the cloud has no graphics card
    for (const t of themes) {
      await js(`{ const s = document.getElementById('theme'); s.value = ${JSON.stringify(t)}; s.dispatchEvent(new Event('change')); }`);
      assert.equal(await js('WTSkins.current.id'), t); if (!noCard) assert.equal(await text('#note'), '', 'theme ' + t);
    }

    await click('#settings-btn'); assert.equal(await js(`document.getElementById('settings').open`), true);
    await js(`{ const c = document.getElementById('set-sidebar'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }`);
    assert.equal(await js(`document.body.classList.contains('is-sidebar')`), true);
    await js(`{ const c = document.getElementById('set-sidebar'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }`);
    assert.equal(await js(`document.body.classList.contains('is-sidebar')`), false);
    await click('#settings form button'); assert.equal(await js(`document.getElementById('settings').open`), false);

    await click('#tabs [data-tab=journal]'); assert.equal(await js('document.body.dataset.tab'), 'journal');
    await click('#tabs [data-tab=sessions]'); assert.equal(await js('document.body.dataset.tab'), 'sessions');
    await click('#cards [data-run-id]'); assert.equal(await js(`document.querySelectorAll('#cards .is-selected').length`), 1);
    await js(`document.getElementById('all').click()`); assert.equal(await js(`document.querySelectorAll('#cards .is-selected').length`), 0);
    await click('#help-btn'); assert.equal(await js(`document.getElementById('help').open`), true);
    await click('#help form button'); assert.equal(await js(`document.getElementById('help').open`), false);

    await click('#demo'); await see('the example', `document.querySelectorAll('#cards [data-run-id]').length > 1`);
    await click('#demo'); await see('the real session again', `document.querySelectorAll('#cards [data-run-id]').length === 1`);

    // The page for a phone: the link has to appear, work with its key only, and die when it is stopped
    const off = await text('#phone-btn');
    await click('#phone-btn'); assert.equal(await js(`document.getElementById('phone').open`), true);
    await click('#phone [data-share]');
    const link = new URL(await see('the link for the phone', `(document.querySelector('#phone code') || {}).textContent`));
    assert.equal(await js(`document.querySelectorAll('#phone .qr svg').length`), 1); assert.notEqual(await text('#phone-btn'), off);
    const ask = (key) => fetch(new URL('/state', link), { headers: { 'X-Key': key } });
    const got = await (await ask(link.hash.slice(1))).json();
    assert.equal(got.sessions.length, 1); assert.equal(got.source.dir, ''); assert.equal((await ask('wrong')).status, 403);
    await click('[data-lang=ro]'); assert.equal(await text('#phone code'), link.href, 'the link stays when the language changes'); await click('[data-lang=en]');
    await click('#phone [data-share]'); await see('the link to go away', `!document.querySelector('#phone code')`);
    assert.equal(await text('#phone-btn'), off); await assert.rejects(ask('x'), 'nothing listens any more');
    await click('#phone [data-share]'); const second = await see('a second link', `(document.querySelector('#phone code') || {}).textContent`);
    assert.notEqual(new URL(second).hash, link.hash, 'a new key every time');

    assert.deepEqual(w.problems, []); assert.equal(fs.existsSync(path.join(w.data, 'errors.log')), false);
  } finally { if (w) await w.close(); fs.rmSync(home, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }); }
});

test('without a graphics card it draws the plain tree, and with nothing to do it rests', { skip, timeout: 60000 }, async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-nocard-'));
  fs.mkdirSync(path.join(home, '.claude', 'projects'), { recursive: true });
  let w;
  try {
    w = await open(home, ['--disable-gpu']);
    await w.see('the plain drawing', `WTArt.info().failed`);
    await w.see('the reason in words', `document.querySelector('#note').textContent === WTText.T('theme.fallback')`);
    await w.js(`{ const s = document.getElementById('theme'); s.value = 'simplu'; s.dispatchEvent(new Event('change')); }`);
    const asked = await w.js(`new Promise((done) => { const own = requestAnimationFrame; let n = 0; window.requestAnimationFrame = (f) => { n++; return own(f); }; setTimeout(() => { window.requestAnimationFrame = own; done(n); }, 2000); })`);
    assert.ok(asked > 0 && asked <= 30, 'pictures asked for in 2 seconds of rest: ' + asked);
    assert.deepEqual(w.problems, []);
  } finally { if (w) await w.close(); fs.rmSync(home, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }); }
});
