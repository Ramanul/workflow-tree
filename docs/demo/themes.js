// ui/themes.js — the themes. A theme changes the look, never the meaning: green stays "worked", yellow "waiting",
// red "error", blue "working"; only their shade changes. Names shown to people are in i18n.js.
(function (g) {
  'use strict';
  // ---------- colour math ----------
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function hexToRgb(h) {
    let s = String(h).replace('#', '');
    if (s.length === 3 || s.length === 4) s = s.split('').map(c => c + c).join('');
    const n = parseInt(s.slice(0, 6), 16);
    const a = s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a };
  }
  const toHex = (r, gg, b) => '#' + [r, gg, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  function rgbToHsl(r, gg, b) {
    r /= 255; gg /= 255; b /= 255;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return { h: 0, s: 0, l };
    const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = mx === r ? (gg - b) / d + (gg < b ? 6 : 0) : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4;
    return { h: h * 60, s, l };
  }
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    if (!s) return { r: l * 255, g: l * 255, b: l * 255 };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return { r: f(h + 1 / 3) * 255, g: f(h) * 255, b: f(h - 1 / 3) * 255 };
  }
  const mixHex = (a, b, t) => {
    const x = hexToRgb(a), y = hexToRgb(b);
    return toHex(x.r + (y.r - x.r) * t, x.g + (y.g - x.g) * t, x.b + (y.b - x.b) * t);
  };
  // `art` names the 3D picture in art-skins.js, `tint` its three decorative colours (linear 0..1).
  const DEF = [
    { id: 'adanc', art: 'adanc', tint: [[0.10, 0.62, 0.70], [0.42, 0.28, 0.85], [0.55, 0.95, 0.90]],
      bg: '#031019', surf: '#0c2b3a', line: '#1c5064', faint: '#6a9dae', text: '#e6fbff',
      hues: { ok: '#3ee6a0', warn: '#ffd166', fail: '#ff5c7a', accent: '#3fe0e6', accent2: '#7ff0e0', info: '#4fa8ff', violet: '#a58cff' } },
    { id: 'ra', art: 'ra', tint: [[0.22, 0.38, 1.0], [0.55, 0.70, 1.0], [1.0, 0.86, 0.55]],
      bg: '#070a1f', surf: '#1a2250', line: '#33408a', faint: '#8794cc', text: '#fdf6e3',
      hues: { ok: '#4fe0a0', warn: '#ffb52e', fail: '#ff5470', accent: '#ffe08a', accent2: '#a9d4ff', info: '#63a6ff', violet: '#b9a2ff' } },
    { id: 'minte', art: 'minte', tint: [[0.45, 0.20, 0.85], [0.12, 0.75, 0.55], [0.85, 0.70, 1.0]],
      bg: '#0b0714', surf: '#251a40', line: '#45327a', faint: '#9385c4', text: '#f3ecff',
      hues: { ok: '#5cf0a0', warn: '#ffd24d', fail: '#ff4f7b', accent: '#c28bff', accent2: '#8dffd6', info: '#6d9bff', violet: '#c9a2ff' } },
    { id: 'holo', art: 'holo', tint: [[0.30, 0.74, 0.95], [0.45, 0.45, 0.95], [0.80, 0.90, 1.0]],
      bg: '#03070d', surf: '#0c1c2a', line: '#1d4258', faint: '#6f9bb0', text: '#eefaff',
      hues: { ok: '#4fe3a4', warn: '#ffc95c', fail: '#ff5a72', accent: '#8fe6ff', accent2: '#c9d8ff', info: '#6fb4ff', violet: '#b3a4ff' } },
    { id: 'dincolo', art: 'dincolo', tint: [[0.35, 0.75, 1.0], [1.0, 0.45, 0.90], [0.75, 0.80, 1.0]],
      bg: '#050508', surf: '#1d1d2b', line: '#3d3d5c', faint: '#8c8cb2', text: '#f5f5ff',
      hues: { ok: '#3dffa0', warn: '#ffe14d', fail: '#ff4a6e', accent: '#7df9ff', accent2: '#ff9df5', info: '#5b9dff', violet: '#b79bff' } },
    { id: 'simplu', identity: true,
      bg: '#0b0d12', surf: '#1b2029', line: '#3a3d48', faint: '#64748b', text: '#eceef2',
      hues: { ok: '#34d399', warn: '#fbbf24', fail: '#f43f5e', accent: '#38bdf8', accent2: '#22d3ee', info: '#60a5fa', violet: '#a78bfa' } },
    { id: 'contrast',
      bg: '#000000', surf: '#1a1a1a', line: '#8c8c8c', faint: '#b8b8b8', text: '#ffffff',
      hues: { ok: '#00ff7f', warn: '#ffe600', fail: '#ff5252', accent: '#00d9ff', accent2: '#00ffd5', info: '#66b3ff', violet: '#d0a8ff' } },
    { id: 'lumina', invert: true,
      bg: '#f5f4ef', surf: '#ffffff', line: '#d4d0c5', faint: '#64707d', text: '#161b22',
      hues: { ok: '#0f766e', warn: '#b45309', fail: '#be123c', accent: '#0369a1', accent2: '#0e7490', info: '#1d4ed8', violet: '#6d28d9' } },
  ];

  // Original (default skin) lightness stops of the neutral ramp, measured on the app's own palette.
  const RAMP_L = [0.057, 0.078, 0.106, 0.134, 0.188, 0.255, 0.469, 0.53, 0.65, 0.84, 0.94];
  function buildRamp(s) {
    const mid = (t) => mixHex(s.faint, s.text, t);
    const stops = [
      s.bg, mixHex(s.bg, s.surf, 0.25), mixHex(s.bg, s.surf, 0.7), s.surf,
      mixHex(s.surf, s.line, 0.5), s.line, s.faint, mid(0.1), mid(0.42), mid(0.8), s.text,
    ];
    return stops.map(h => hexToRgb(h));
  }
  const ANCHOR = { ok: '#34d399', warn: '#fbbf24', fail: '#f43f5e', accent: '#38bdf8', accent2: '#22d3ee', info: '#60a5fa', violet: '#a78bfa' };
  const ANCHOR_HSL = {};
  Object.keys(ANCHOR).forEach(k => { const c = hexToRgb(ANCHOR[k]); ANCHOR_HSL[k] = rgbToHsl(c.r, c.g, c.b); });
  function familyOf(h) {
    if (h >= 330 || h < 12) return 'fail';
    if (h < 70) return 'warn';
    if (h < 165) return 'ok';
    if (h < 193) return 'accent2';
    if (h < 207) return 'accent';
    if (h < 245) return 'info';
    return 'violet';
  }

  const THEMES = DEF.map((s) => {
    const hsl = {};
    Object.keys(s.hues).forEach((k) => { const c = hexToRgb(s.hues[k]); hsl[k] = rgbToHsl(c.r, c.g, c.b); });
    return Object.assign({}, s, { ramp: buildRamp(s), hsl });
  });
  const byId = (id) => THEMES.find((s) => s.id === id) || THEMES[0];

  // ---------- recolouring ----------
  function neutralRamp(skin, l) {
    const R = skin.ramp;
    if (l <= RAMP_L[0]) return R[0];
    if (l >= RAMP_L[RAMP_L.length - 1]) return R[R.length - 1];
    let i = 0; while (l > RAMP_L[i + 1]) i++;
    const t = (l - RAMP_L[i]) / (RAMP_L[i + 1] - RAMP_L[i]);
    const a = R[i], b = R[i + 1];
    return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
  }
  // -> {r,g,b} recoloured, or the same colour for identity / pure black (shadows keep being black).
  const FLOW_INTS = new Set((g.WTFlow).INTS);
  function remapRgb(skin, r, gg, b) {
    if (skin.identity) return { r, g: gg, b };
    if (r === 0 && gg === 0 && b === 0) return { r, g: gg, b };
    if (skin.art && FLOW_INTS.has(r << 16 | gg << 8 | b)) return { r, g: gg, b }; // a flow keeps its own colour in every window
    const c = rgbToHsl(r, gg, b);
    if (c.s < 0.30 || c.l < 0.16) return neutralRamp(skin, c.l);
    const fam = familyOf(c.h), A = ANCHOR_HSL[fam], T = skin.hsl[fam];
    const dir = skin.invert ? -1 : 1;
    const l = clamp(T.l + dir * (c.l - A.l), 0.05, 0.95);
    const s = clamp(T.s * Math.min(1, c.s / A.s), 0, 1);
    return hslToRgb(T.h, s, l);
  }

  const api = { THEMES, byId, remapRgb, current: THEMES[0] };
  // Takes effect at once: colours through CSS variables, the 3D picture through WTArt.reset().
  api.use = function (id) {
    const s = api.current = byId(id), st = document.documentElement.style;
    const vars = Object.assign({ bg: s.bg, surf: s.surf, line: s.line, faint: s.faint, text: s.text, soft: mixHex(s.faint, s.text, 0.5) }, s.hues, { run: rgbHex(remapRgb(s, 96, 165, 250)) });
    Object.keys(vars).forEach((k) => st.setProperty('--' + k, vars[k]));
    document.documentElement.dataset.theme = s.id;
    if (g.WTArt) g.WTArt.reset();
    return s;
  };
  const rgbHex = (c) => toHex(c.r, c.g, c.b);
  g.WTSkins = api; // the name art-skins.js looks for
})(window);
