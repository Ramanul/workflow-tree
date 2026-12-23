'use strict';
// Where the data comes from. In the desktop app: the preload bridge. On a phone or another computer: the small
// read-only server of the app (core/share.js). Opened as a plain page: nothing, so only the example is offered.
window.WTRunLinks = { runKey: (id) => String(id == null ? '' : id) }; // flow-colors.js asks for it
window.WTLink = window.wt || (/^http/.test(location.protocol) ? {
  kind: 'remote',
  onState(cb) {
    const ask = async () => {
      let next = 1500;
      try {
        const r = await fetch('state', { cache: 'no-store', credentials: 'same-origin' });
        if (r.status === 404) return; // a plain web page, without the app behind it
        if (r.ok) cb(await r.json()); else next = 5000;
      } catch { next = 3000; } // the page shows by itself how old the data is
      setTimeout(ask, document.hidden ? 6000 : next);
    };
    ask();
  },
} : { kind: 'none', onState() {} });
