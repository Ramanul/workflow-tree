# Custom Themes & Shaders

Workflow Tree separates meaning from aesthetics. Every theme changes colors and rendering while keeping state semantics consistent: blue = working, green = worked, yellow = waiting, red = error.

## 1. Add a color theme (`ui/themes.js`)

Add one entry to `DEF` in `ui/themes.js`:

```js
{
  id: 'blueprint',
  invert: true, // set true for light backgrounds
  bg: '#eef4fb',
  surf: '#ffffff',
  line: '#bfd1e6',
  faint: '#5a6f87',
  text: '#10243a',
  hues: {
    ok: '#0f766e',
    warn: '#b45309',
    fail: '#be123c',
    accent: '#0369a1',
    accent2: '#0e7490',
    info: '#1d4ed8',
    violet: '#6d28d9',
  },
}
```

Then add `theme.blueprint` to both `TEXT.ro` and `TEXT.en` in `ui/i18n.js`.

For light themes, also add `html[data-theme="blueprint"] { color-scheme: light; }` in `ui/app.css`.

## 2. Add a live 3D WebGL2 theme (`ui/art-skins.js`)

Reference your skin key with `art: 'myskin'` and `tint: [[r,g,b], [r,g,b], [r,g,b]]` (linear `0..1`).
Register `T.myskin` in `ui/art-skins.js` implementing:

- `fund(vec2 p, vec2 uv)` — background shader returning `vec3`.
- `prof(float s, float w, float k)` — tube silhouette multiplier (`k = 0` trunk, `k = 1` branch).
- `tub(vec3 N, float v, float s, float w, vec3 col, float e, float k, float fl, float sd)` — tube surface returning premultiplied `vec4`.
- `nod(vec2 q, vec3 col, float st, float en, float sd, float ki, float px)` — node geometry returning `vec4`.

If WebGL2 fails or is unavailable, Workflow Tree automatically falls back to the clean 2D drawing.

## 3. Test your theme

```sh
npm test        # verifies RO/EN i18n parity, zero external URLs, and real window checks
npm run build:web
```

Open `docs/demo/index.html` or run `node bin/workflow-tree.js --demo` to preview your theme live.
