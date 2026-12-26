'use strict';
// The desktop shell: one window, one reader. It opens no network connection. It listens on the local network only while
// the person has the page for their phone turned on (core/share.js).
const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { MultiSource } = require('./core/sources');
const { Share } = require('./core/share');

// A portable copy keeps its own settings in a folder next to the program, so it leaves nothing on the computer.
// AppImage and the portable .exe say where they were started from. If that place cannot be written, the usual one is used.
function portableHome() {
  if (!app.isPackaged) return null;
  const from = process.env.PORTABLE_EXECUTABLE_DIR || (process.env.APPIMAGE && path.dirname(process.env.APPIMAGE)) || (process.platform === 'win32' ? path.dirname(app.getPath('exe')) : null);
  if (!from) return null;
  const dir = path.join(from, 'WorkflowTree-data');
  try { fs.mkdirSync(dir, { recursive: true }); fs.accessSync(dir, fs.constants.W_OK); return dir; } catch { return null; }
}
const home = app.commandLine.hasSwitch('user-data-dir') ? null : portableHome();
if (home) app.setPath('userData', home);

// Errors are kept in one small local file, so there is something to look at when a thing goes wrong. Nothing is sent.
function log(what) {
  const file = path.join(app.getPath('userData'), 'errors.log'), line = new Date().toISOString() + ' ' + app.getVersion() + ' ' + String((what && what.stack) || what) + '\n';
  try { if (fs.existsSync(file) && fs.statSync(file).size > 200000) fs.renameSync(file, file + '.old'); fs.appendFileSync(file, line); } catch { process.stderr.write(line); }
}
app.setAppUserModelId('io.github.ramanul.workflowtree'); // its own place on the Windows taskbar
process.on('uncaughtException', log);
process.on('unhandledRejection', log);

let win = null, latest = null, last = '', reading = false, lastError = '';
const source = new MultiSource();

async function look() {
  if (reading || !win || win.isDestroyed()) return;
  reading = true;
  try {
    const state = latest = await source.read(), text = JSON.stringify(Object.assign({}, state, { at: 0 }));
    win.webContents.send('state', text === last ? { same: true, at: state.at } : state);
    last = text; lastError = '';
  } catch (e) {
    if (String(e) !== lastError) { lastError = String(e); log(e); } // the window notices by itself that no data comes
  } finally { reading = false; }
}

const share = new Share({ state: () => latest, onStop: (why) => { if (win && !win.isDestroyed()) win.webContents.send('share-end', why); } });
ipcMain.handle('share', async (e, on) => {
  if (!win || e.sender !== win.webContents) return null;
  if (!on) { share.stop(); return null; }
  try { return await share.start(typeof on === 'string' ? on : app.commandLine.getSwitchValue('share-host')); } catch (err) { if (err.code !== 'NONET' && err.code !== 'CANCELLED') log(err); return { error: err.code || String(err.message) }; }
});
ipcMain.handle('otlp', async (e, on) => {
  if (!win || e.sender !== win.webContents) return null;
  if (!on) { source.stopOtlp(); return { on: false, address: '' }; }
  try { const info = await source.otlp.start(); last = ''; look(); return info; } catch (err) { log(err); return { on: false, error: err.code || String(err.message) }; }
});
ipcMain.on('git', (e, sid) => { if (win && e.sender === win.webContents && source.wantGit(sid)) look(); });
ipcMain.handle('always-on-top', (e, on) => {
  if (!win || e.sender !== win.webContents) return false;
  win.setAlwaysOnTop(Boolean(on));
  return win.isAlwaysOnTop();
});
ipcMain.handle('open-folder', async (e, sid) => {
  if (!win || e.sender !== win.webContents) return false;
  const dir = source.cwdOf(sid);
  if (!dir) return false;
  try {
    if (!fs.existsSync(dir)) return false;
    await shell.openPath(dir);
    return true;
  } catch (err) { log(err); return false; }
});

const FILE = path.join(__dirname, 'ui', 'index.html');
function open() {
  win = new BrowserWindow({
    width: 1320, height: 860, minWidth: 320, minHeight: 480, show: false, backgroundColor: '#0b0d12', title: 'Workflow Tree', icon: path.join(__dirname, 'ui', 'icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; share.stop(); source.stopOtlp(); });
  // The page is only ever the local file; everything else stays closed.
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.session.setPermissionRequestHandler((w, p, done) => done(false));
  win.webContents.on('render-process-gone', (e, d) => { log('window process gone: ' + d.reason); if (d.reason !== 'clean-exit' && win && !win.isDestroyed()) { last = ''; win.reload(); } });
  win.webContents.on('did-finish-load', () => { last = ''; share.stop(); look(); }); // a reloaded page has forgotten the link
  win.loadFile(FILE, { query: app.commandLine.hasSwitch('demo') ? { demo: '1' } : {} });
}

ipcMain.on('report', (e, text) => { if (win && e.sender === win.webContents) log('window: ' + String(text).slice(0, 2000)); });

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    open();
    setInterval(look, 1000);
    app.on('activate', () => { if (!win) open(); });
  });
  app.on('window-all-closed', () => app.quit());
}
