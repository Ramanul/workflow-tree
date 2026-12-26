// Films the app with its built-in example (made-up sessions) and explains the screen while it moves. Needs ffmpeg.
//   node tools/film.mjs [en|ro] [outdir]      default: en, docs/film
// Makes: film.<lang>.mp4 (1920 x 1080, no sound), film.<lang>.jpg (its cover), loop.<lang>.gif (a few seconds of it) and
// guide.<lang>.webp (the numbered screen).
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.join(import.meta.dirname, '..'), lang = process.argv[2] === 'ro' ? 'ro' : 'en', out = path.resolve(process.argv[3] || path.join(root, 'docs', 'film'));
const W = 1280, H = 720, SCALE = 1.5, zz = (ms) => new Promise((r) => setTimeout(r, ms));
const SAY = {
  en: {
    open: ['Three AI sessions at once.', 'Which one is working? Which one waits for you?'],
    what: 'Workflow Tree shows the answer on one screen.',
    now: 'NOW: how many sessions work this moment.',
    turn: 'YELLOW means it is your turn. One click takes you to the session that waits.',
    card: 'The opened card: how long it worked, what it changed, how much it used.',
    tree: 'Read the tree from the bottom up. Each knot is a kind of work: the request, reading, thinking, editing, commands, tests.',
    thread: 'Each thread is one session. It ends at the step where that session is now.',
    tip: 'Point at a knot and it explains itself in plain words.',
    journal: 'What happened, when, and whether it worked. Red is an error.',
    themes: 'Eight looks. The plain one is made for older computers.',
    safe: 'It only looks. No account, nothing sent to the internet.',
    end: ['Workflow Tree', 'Free and open source', 'npx github:Ramanul/workflow-tree', 'The sessions in this film are made up. Independent project, not made by Anthropic.'],
  },
  ro: {
    open: ['Trei sesiuni AI deodată.', 'Care lucrează? Care te așteaptă pe tine?'],
    what: 'Workflow Tree arată răspunsul pe un singur ecran.',
    now: 'ACUM: câte sesiuni lucrează în clipa asta.',
    turn: 'GALBEN înseamnă că e rândul tău. Un clic te duce la sesiunea care așteaptă.',
    card: 'Cardul deschis: cât a lucrat, ce a schimbat, cât a consumat.',
    tree: 'Arborele se citește de jos în sus. Fiecare nod e un fel de muncă: cererea, cititul, gânditul, scrisul, comenzile, testele.',
    thread: 'Fiecare fir e o sesiune. Se oprește la pasul unde e sesiunea acum.',
    tip: 'Pui mouse-ul pe un nod și îți explică în cuvinte simple.',
    journal: 'Ce s-a întâmplat, când, și dacă a mers. Roșu înseamnă eroare.',
    themes: 'Opt aspecte. Cel simplu e făcut pentru calculatoare mai vechi.',
    safe: 'Doar se uită. Fără cont, nimic trimis pe internet.',
    end: ['Workflow Tree', 'Gratuit, cu codul la vedere', 'npx github:Ramanul/workflow-tree', 'Sesiunile din film sunt inventate. Proiect independent, nu e făcut de Anthropic.'],
  },
}[lang];

// ---------- the layer drawn over the app: a text, a light on the part it speaks about, a pointer, numbers ----------
const LAYER = `(() => {
  const css = document.createElement('style'); css.textContent = \`
    #fx, #fx * { box-sizing: border-box; pointer-events: none; font-family: system-ui, "Segoe UI", sans-serif; }
    #fx { position: fixed; inset: 0; z-index: 99999; }
    #fx-spot { position: absolute; border-radius: 14px; opacity: 0; box-shadow: 0 0 0 3000px rgba(1, 5, 11, .66), 0 0 0 2px #ffd166, 0 0 26px 2px rgba(255, 209, 102, .5); transition: all .55s cubic-bezier(.3, .8, .3, 1); }
    #fx-text { position: absolute; left: 50%; bottom: 46px; max-width: 900px; width: max-content; transform: translate(-50%, 14px); opacity: 0; transition: opacity .35s, transform .35s; padding: 13px 26px 15px; border-radius: 12px; background: rgba(3, 9, 17, .93); border-left: 4px solid #ffd166; color: #f4f7fb; font-size: 25px; line-height: 1.32; font-weight: 600; text-wrap: balance; }
    #fx-text.on { opacity: 1; transform: translate(-50%, 0); }
    #fx-hand { position: absolute; width: 26px; height: 26px; opacity: 0; transition: left .7s cubic-bezier(.4, 0, .2, 1), top .7s cubic-bezier(.4, 0, .2, 1), opacity .3s; filter: drop-shadow(0 2px 5px #000); }
    #fx-hand.tap { animation: fx-tap .35s; } @keyframes fx-tap { 50% { transform: scale(.7); } }
    #fx-page { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; text-align: center; background: rgba(2, 7, 14, .84); color: #f4f7fb; opacity: 0; transition: opacity .5s; }
    #fx-page.on { opacity: 1; } #fx-page b { font-size: 54px; line-height: 1.12; } #fx-page p { margin: 0; font-size: 30px; color: #ffd166; font-weight: 600; } #fx-page code { font: 600 27px Consolas, monospace; padding: 13px 24px; border-radius: 10px; background: #0c1b2a; border: 1px solid #2a4a63; color: #8be9d3; } #fx-page small { font-size: 17px; color: #a8b6c6; }
    .fx-no { position: absolute; width: 34px; height: 34px; border-radius: 50%; background: #ffd166; color: #10151d; font: 800 19px/34px system-ui, sans-serif; text-align: center; box-shadow: 0 0 0 3px rgba(2, 7, 14, .85); }
  \`; document.head.append(css);
  const fx = document.createElement('div'); fx.id = 'fx';
  fx.innerHTML = '<div id="fx-spot"></div><svg id="fx-hand" viewBox="0 0 24 24"><path d="M4 2l15 11.2-6.6.9 3.9 7-2.8 1.5-3.8-7.1L4 20z" fill="#fff" stroke="#10151d" stroke-width="1.4"/></svg><div id="fx-text"></div><div id="fx-page"></div>'; document.body.append(fx);
  const $ = (id) => document.getElementById(id), box = (q) => { const r = [].concat(q).flatMap((x) => [...document.querySelectorAll(x)]).map((e) => e.getBoundingClientRect()).filter((b) => b.width); return { l: Math.min(...r.map((b) => b.left)), t: Math.min(...r.map((b) => b.top)), r: Math.max(...r.map((b) => b.right)), b: Math.max(...r.map((b) => b.bottom)) }; };
  window.FX = {
    text(t) { const e = $('fx-text'); if (!t) return e.classList.remove('on'); e.classList.remove('on'); setTimeout(() => { e.textContent = t; e.classList.add('on'); }, 180); },
    spot(q, pad = 8) { const e = $('fx-spot'); if (!q) { e.style.opacity = 0; return; } const b = box(q); Object.assign(e.style, { opacity: 1, left: b.l - pad + 'px', top: b.t - pad + 'px', width: b.r - b.l + 2 * pad + 'px', height: b.b - b.t + 2 * pad + 'px' }); },
    hand(q) { const e = $('fx-hand'); if (!q) { e.style.opacity = 0; return; } const b = box(q); Object.assign(e.style, { opacity: 1, left: (b.l + b.r) / 2 + 'px', top: (b.t + b.b) / 2 + 'px' }); return [(b.l + b.r) / 2, (b.t + b.b) / 2]; },
    tap() { const e = $('fx-hand'); e.classList.remove('tap'); void e.getBoundingClientRect(); e.classList.add('tap'); },
    page(html) { const e = $('fx-page'); if (html) e.innerHTML = html; e.classList.toggle('on', Boolean(html)); },
    numbers(list) { list.forEach(([q, side], i) => { const b = box(q), n = document.createElement('div'); n.className = 'fx-no'; n.textContent = i + 1; n.style.left = { l: b.l - 40, r: b.r + 7, under: (b.l + b.r) / 2 - 17, corner: b.l + 4, edge: b.l - 17 }[side] + 'px'; n.style.top = (side === 'under' || side === 'corner' ? b.b + 1 : side === 'edge' ? b.t - 17 : (b.t + b.b) / 2 - 17) + 'px'; fx.append(n); }); },
  };
})()`;

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-film-')), shots = path.join(home, 'shots'); fs.mkdirSync(shots); fs.mkdirSync(out, { recursive: true });
const env = { ...process.env, HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'roaming'), LOCALAPPDATA: path.join(home, 'local'), CLAUDE_CONFIG_DIR: path.join(home, '.claude') }; delete env.ELECTRON_RUN_AS_NODE;
const data = path.join(home, 'data');
const app = spawn(createRequire(import.meta.url)('electron'), [root, '--demo', '--user-data-dir=' + data, '--remote-debugging-port=0', '--disable-features=CalculateNativeWinOcclusion'], { env, stdio: 'ignore' });
const stop = () => { if (app.exitCode === null) { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' }); else app.kill('SIGKILL'); } };
const guard = setTimeout(() => { console.error('too long, stopped'); stop(); process.exit(1); }, 170000);
const until = async (f) => { for (let i = 0; i < 400; i++) { try { const v = await f(); if (v) return v; } catch { /* not yet */ } await zz(50); } throw new Error('the window did not open'); };
try {
  const port = await until(() => Number(fs.readFileSync(path.join(data, 'DevToolsActivePort'), 'utf8').split('\n')[0]));
  const page = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page' && t.url.includes('index.html')));
  const ws = new WebSocket(page.webSocketDebuggerUrl), waits = new Map(), frames = [], loop = []; let id = 0, filming = false;
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const send = (method, params = {}) => new Promise((r) => { waits.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { waits.get(m.id)(m.result || m); waits.delete(m.id); return; }
    if (m.method !== 'Page.screencastFrame') return;
    ws.send(JSON.stringify({ id: ++id, method: 'Page.screencastFrameAck', params: { sessionId: m.params.sessionId } })); waits.set(id, () => {});
    if (filming) { const f = path.join(shots, String(frames.length).padStart(5, '0') + '.jpg'); fs.writeFileSync(f, Buffer.from(m.params.data, 'base64')); frames.push([f, m.params.metadata.timestamp]); }
  };
  const js = async (code) => { const r = await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.exceptionDetails) throw new Error(code.slice(0, 80) + ' -> ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
  const fx = (name, ...a) => js(`FX.${name}(${a.map((x) => JSON.stringify(x)).join(', ')})`);
  const theme = (t) => js(`{ const s = document.getElementById('theme'); s.value = ${JSON.stringify(t)}; s.dispatchEvent(new Event('change')); }`);
  const click = async (q) => { await fx('hand', q); await zz(800); await fx('tap'); await zz(160); await js(`document.querySelector(${JSON.stringify(q)}).click()`); };
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SCALE, mobile: false });
  await until(() => js(`document.querySelectorAll('#cards [data-run-id]').length > 1`));
  await js(`document.querySelector('[data-lang=${lang}]').click()`); await js(LAYER);
  await theme(await js(`[...document.getElementById('theme').options].map((o) => o.value).find((v) => v === 'adanc')`)); await zz(2500);

  const ff = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error('ffmpeg: ' + (r.stderr || r.error)); };

  // The numbered picture for the guide
  await js(`FX.numbers([['.sb-now', 'corner'], ['#turn', 'corner'], ['#labels > :first-child', 'l'], ['#cards [data-run-id]:first-child', 'edge'], ['#tabs [data-tab=journal]', 'r'], ['#theme', 'under'], ['#help-btn', 'under']])`); await zz(300);
  const guidePng = path.join(home, `guide.${lang}.png`);
  fs.writeFileSync(guidePng, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  ff('-i', guidePng, '-c:v', 'libwebp', '-quality', '86', '-compression_level', '6', path.join(out, `guide.${lang}.webp`));
  await js(`document.querySelectorAll('.fx-no').forEach((e) => e.remove())`);

  await fx('page', `<b>${SAY.open[0]}</b><p>${SAY.open[1]}</p>`); await zz(700);
  await send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W * SCALE, maxHeight: H * SCALE }); filming = true;
  fs.writeFileSync(path.join(home, 'cover.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  await zz(3600); await fx('page', ''); await fx('text', SAY.what); await zz(4200);
  loop.push(Date.now() / 1000); await fx('text', SAY.now); await fx('spot', '.sb-now'); await zz(3800);
  await fx('text', SAY.turn); await fx('spot', '#turn'); await zz(2600); await click('#turn'); await zz(900); await fx('hand', '');
  await fx('text', SAY.card); await zz(500); await fx('spot', '#cards .is-selected'); await zz(5600); loop.push(Date.now() / 1000);
  await fx('spot', ''); await js(`document.getElementById('all').click()`); await zz(700);
  await fx('text', SAY.tree); await fx('spot', '#labels > *', 14); await zz(7400);
  await fx('spot', ''); await fx('text', SAY.thread); await zz(4800);
  const at = await fx('hand', '#labels > :nth-child(5)'); await fx('text', SAY.tip); await zz(900);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1] }); await zz(4600); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 400 });
  await click('#tabs [data-tab=journal]'); await fx('text', SAY.journal); await fx('hand', ''); await fx('spot', '#forest-panel', 2); await zz(5200); await fx('spot', '');
  await js(`document.querySelector('#tabs [data-tab=sessions]').click()`); await fx('text', SAY.themes);
  const all = await js(`[...document.getElementById('theme').options].map((o) => o.value)`);
  for (const t of all.filter((v) => !['adanc', 'contrast'].includes(v)).slice(0, 6)) { await theme(t); await zz(1500); }
  await theme('adanc'); await fx('text', SAY.safe); await zz(4200); await fx('text', '');
  await fx('page', `<b>${SAY.end[0]}</b><p>${SAY.end[1]}</p><code>${SAY.end[2]}</code><small>${SAY.end[3]}</small>`); await zz(5200);
  filming = false; await send('Page.stopScreencast'); ws.close(); stop();

  const last = frames.length - 1, list = frames.map(([f, t], i) => `file '${f.replace(/\\/g, '/')}'\nduration ${(i < last ? Math.max(0.001, frames[i + 1][1] - t) : 0.04).toFixed(4)}`).join('\n');
  fs.writeFileSync(path.join(home, 'list.txt'), list); const mp4 = path.join(out, `film.${lang}.mp4`);
  ff('-f', 'concat', '-safe', '0', '-i', path.join(home, 'list.txt'), '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-movflags', '+faststart', mp4);
  ff('-i', path.join(home, 'cover.png'), '-vf', 'scale=1280:-1', '-q:v', '4', path.join(out, `film.${lang}.jpg`));
  const [from, to] = loop.map((t) => (t - frames[0][1]).toFixed(2));
  ff('-ss', from, '-to', to, '-i', mp4, '-vf', 'fps=8,scale=860:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', path.join(out, `loop.${lang}.gif`));
  const took = frames[last][1] - frames[0][1]; console.log(`${path.basename(mp4)}: ${took.toFixed(0)} s, ${(frames.length / took).toFixed(0)} pictures a second, ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB`);
} finally { clearTimeout(guard); stop(); fs.rmSync(home, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }); }
