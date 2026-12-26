'use strict';
// All the page can do: receive the state, turn the page for the phone on or off, and report its own errors to the local log.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('wt', {
  kind: 'desktop',
  platform: process.platform,
  onState: (cb) => { ipcRenderer.on('state', (e, s) => cb(s)); },
  share: (on) => ipcRenderer.invoke('share', on), // true, false or one of the addresses offered
  onShareEnd: (cb) => { ipcRenderer.on('share-end', (e, why) => cb(String(why))); },
  otlp: (on) => ipcRenderer.invoke('otlp', Boolean(on)),
  alwaysOnTop: (on) => ipcRenderer.invoke('always-on-top', Boolean(on)),
  git: (sid) => ipcRenderer.send('git', String(sid || '')), // the open session, while its changed files are shown
  openFolder: (sid) => ipcRenderer.invoke('open-folder', String(sid || '')),
  report: (text) => ipcRenderer.send('report', String(text)),
});
