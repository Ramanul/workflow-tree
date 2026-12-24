'use strict';
// Browser-side notification & procedural Web Audio chime helper (zero external audio files).
// Sound and OS/Web notifications are strictly opt-in; title badge works silently.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WTNotify = api;
}(typeof self !== 'undefined' ? self : this, function () {
  let audioCtx = null;

  function ensureAudio() {
    const Ctor = typeof AudioContext !== 'undefined' ? AudioContext : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
    if (!Ctor) return null;
    if (!audioCtx) audioCtx = new Ctor();
    if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playChime(kind) {
    try {
      const ctx = ensureAudio();
      if (!ctx) return false;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      if (kind === 'alert' || kind === 'collision' || kind === 'loop' || kind === 'budget_over') {
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(330, now + 0.18);
      } else {
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      }
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
      return true;
    } catch (_) {
      return false;
    }
  }

  function notifPermission() {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission || 'default';
  }

  async function requestPermission() {
    if (typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    try {
      return await Notification.requestPermission();
    } catch (_) {
      return 'denied';
    }
  }

  function sendWebNotification(title, body) {
    try {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
      new Notification(String(title || 'Workflow Tree'), { body: String(body || ''), silent: true });
      return true;
    } catch (_) {
      return false;
    }
  }

  function updateTitleBadge(count, baseTitle) {
    if (typeof document === 'undefined') return '';
    const base = String(baseTitle || 'Workflow Tree');
    const n = Number(count) || 0;
    const next = n > 0 ? '(' + n + ') ' + base : base;
    if (document.title !== next) document.title = next;
    return next;
  }

  return { playChime, notifPermission, requestPermission, sendWebNotification, updateTitleBadge };
}));
