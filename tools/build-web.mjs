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
const html = fs.readFileSync(path.join(root, 'ui', 'index.html'), 'utf8')
  .replaceAll('../core/', 'core/')
  .replace("script-src 'self' file:;", "script-src 'self';")
  .replace("style-src 'self' file: 'unsafe-inline';", "style-src 'self' 'unsafe-inline';")
  .replace("img-src 'self' file: data:;", "img-src 'self' data:;");
fs.writeFileSync(path.join(out, 'index.html'), html, 'utf8');
console.log('Built static web demo in docs/demo/');
