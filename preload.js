'use strict';
// All the page can do: receive the state, and report its own errors to the local log.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('wt', {
  kind: 'desktop',
  onState: (cb) => { ipcRenderer.on('state', (e, s) => cb(s)); },
  report: (text) => ipcRenderer.send('report', String(text)),
});
