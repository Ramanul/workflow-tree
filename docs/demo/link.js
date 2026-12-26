'use strict';
// Where the data comes from. In the desktop app: the preload bridge. On a phone or another computer: the small
// read-only server of the app (core/share.js). Opened as a plain page, or as the online example (tools/build-web.mjs marks
// it with data-example): nothing, so only the example is offered.
window.WTRunLinks = { runKey: (id) => String(id == null ? '' : id) }; // flow-colors.js asks for it
window.WTLink = window.wt || (/^http/.test(location.protocol) && !document.documentElement.hasAttribute('data-example') ? {
  kind: 'remote',
  git(sid) { this.gitFor = sid; },
  onState(cb) {
    // The key stands after the # of the link. It stays there, so "open in browser" and reload keep working.
    let timer = 0, busy = false;
    const hasKey = location.hash.length > 1;
    const ask = async () => {
      if (busy) return;
      busy = true; clearTimeout(timer); let next = 1500;
      try {
        const headers = hasKey ? { 'X-Key': location.hash.slice(1) } : {};
        const q = this.gitFor ? '?git=' + encodeURIComponent(this.gitFor) : ''; this.gitFor = '';
        const r = await fetch('state' + q, { cache: 'no-store', headers, signal: AbortSignal.timeout(6000) });
        if (r.status === 404) return; // a plain web page, without the app behind it
        if (r.status === 403 && hasKey) return cb({ expired: true }); // a link from an earlier start; asking again cannot help
        if (r.ok) cb(await r.json()); else next = 5000;
      } catch { next = 3000; } finally { busy = false; } // the page shows by itself how old the data is
      timer = setTimeout(ask, document.hidden ? 6000 : next);
    };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(); }); // the phone was unlocked: do not wait
    ask(); addEventListener('hashchange', () => location.reload()); // scanned again in the same tab
  },
} : { kind: 'none', onState() {} });
