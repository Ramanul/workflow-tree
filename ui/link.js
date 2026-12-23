'use strict';
// Where the data comes from. In the desktop app: the preload bridge. On a phone or another computer: the small
// read-only server of the app (core/share.js). Opened as a plain page: nothing, so only the example is offered.
window.WTRunLinks = { runKey: (id) => String(id == null ? '' : id) }; // flow-colors.js asks for it
window.WTLink = window.wt || (/^http/.test(location.protocol) ? {
  kind: 'remote',
  onState(cb) {
    // The key stands after the # of the link. It stays there, so "open in browser" and reload keep working.
    const ask = async () => {
      let next = 1500;
      try {
        const r = await fetch('state', { cache: 'no-store', headers: { 'X-Key': location.hash.slice(1) } });
        if (r.status === 404) return; // a plain web page, without the app behind it
        if (r.status === 403) return cb({ expired: true }); // a link from an earlier start; asking again cannot help
        if (r.ok) cb(await r.json()); else next = 5000;
      } catch { next = 3000; } // the page shows by itself how old the data is
      setTimeout(ask, document.hidden ? 6000 : next);
    };
    ask(); addEventListener('hashchange', () => location.reload()); // scanned again in the same tab
  },
} : { kind: 'none', onState() {} });
