'use strict';
// All the page can do: receive the state, turn the page for the phone on or off, and report its own errors to the local log.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('wt', {
  kind: 'desktop',
  platform: process.platform,
  onState: (cb) => { ipcRenderer.on('state', (e, s) => cb(s)); },
  share: (on) => ipcRenderer.invoke('share', on), // true, false or one of the addresses offered
  onShareEnd: (cb) => { ipcRenderer.on('share-end', (e, why) => cb(String(why))); },
  report: (text) => ipcRenderer.send('report', String(text)),
});
