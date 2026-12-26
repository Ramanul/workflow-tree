// Builds a static, zero-backend web demo (GitHub Pages ready) in docs/demo/.
// Supports the built-in example data and local drag-and-drop .jsonl files (zero uploads).
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const out = path.join(root, 'docs', 'demo');
const coreFiles = ['parse.js', 'cost.js', 'health.js', 'history.js', 'alerts.js', 'state.js'];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'core'), { recursive: true });

for (const name of fs.readdirSync(path.join(root, 'ui'))) {
  if (name === 'index.html') continue;
  fs.copyFileSync(path.join(root, 'ui', name), path.join(out, name));
}
for (const name of coreFiles) {
  fs.copyFileSync(path.join(root, 'core', name), path.join(out, 'core', name));
}
const ctaStyle = '<style>.demo-cta{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:10px;padding:6px 14px;border-radius:999px;border:1px solid rgba(116,210,255,.45);background:rgba(7,15,28,.9);color:#e8f2ff;font:12px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.45);white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis}.demo-cta a{color:#74d2ff;font-weight:600;text-decoration:none}.demo-cta a:hover{text-decoration:underline}@media (max-width:600px){.demo-cta{font-size:11px;padding:5px 11px;bottom:6px}}</style>';
const ctaBar = '<div class="demo-cta" role="region" aria-label="Source repository"><span>Interactive demo (sample data)</span><span>·</span><a href="https://github.com/Ramanul/workflow-tree" target="_blank" rel="noopener noreferrer">Run on your real Claude Code sessions → GitHub</a></div>';
const html = fs.readFileSync(path.join(root, 'ui', 'index.html'), 'utf8')
  .replace('<html lang="en">', '<html lang="en" data-example>') // no app behind this page: it starts with the example (ui/link.js)
  .replaceAll('../core/', 'core/')
  .replace("script-src 'self' file:;", "script-src 'self';")
  .replace("style-src 'self' file: 'unsafe-inline';", "style-src 'self' 'unsafe-inline';")
  .replace("img-src 'self' file: data:;", "img-src 'self' data:;")
  .replace('</head>', ctaStyle + '\n</head>')
  .replace('</body>', ctaBar + '\n</body>');
fs.writeFileSync(path.join(out, 'index.html'), html, 'utf8');
console.log('Built static web demo in docs/demo/');
