// Makes the portable copies: one folder with the program and its texts, then one archive of it.
//   node tools/pack.mjs [platform] [arch,arch]      default: this computer
// Nothing is signed: Windows and macOS will say they do not know the author (see README).
import { packager } from '@electron/packager';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..'), meta = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const [platform = process.platform, archs = process.arch] = process.argv.slice(2), out = path.join(root, 'dist');
const NAME = { win32: 'windows', darwin: 'mac', linux: 'linux' }[platform];
// Only what the app runs; everything else in the project stays out
const KEEP = [/^\/(main|preload)\.js$/, /^\/package\.json$/, /^\/(core|ui)(\/|$)/];
const made = await packager({
  dir: root, out, platform, arch: archs.split(','), overwrite: true, asar: true, quiet: true, prune: true,
  name: 'Workflow Tree', executableName: platform === 'linux' ? 'workflow-tree' : undefined, icon: platform === 'win32' ? path.join(root, 'ui', 'icon.ico') : undefined,
  appBundleId: 'io.github.ramanul.workflowtree', appCategoryType: 'public.app-category.developer-tools', appCopyright: 'Copyright (c) 2026 Ramanul. MIT licence.',
  win32metadata: { CompanyName: 'Ramanul', FileDescription: 'Workflow Tree', ProductName: 'Workflow Tree', InternalName: 'Workflow Tree', OriginalFilename: 'Workflow Tree.exe' },
  ignore: (f) => f !== '' && !KEEP.some((r) => r.test(f)),
});
for (const dir of made) {
  const arch = dir.split('-').pop(), name = `Workflow-Tree-${meta.version}-${NAME}-${arch}`, nice = path.join(out, name);
  fs.rmSync(nice, { recursive: true, force: true }); fs.renameSync(dir, nice);
  // Electron's own licence keeps its name; ours stands next to it
  if (fs.existsSync(path.join(nice, 'LICENSE'))) fs.renameSync(path.join(nice, 'LICENSE'), path.join(nice, 'LICENSE.electron.txt'));
  for (const [from, to] of [['LICENSE', 'LICENSE.txt'], ['THIRD-PARTY.md', 'THIRD-PARTY.md'], ['README.md', 'README.md'], ['README.ro.md', 'README.ro.md']]) fs.copyFileSync(path.join(root, from), path.join(nice, to));
  if (platform === 'darwin') execFileSync('codesign', ['--force', '--deep', '--sign', '-', path.join(nice, 'Workflow Tree.app')], { stdio: 'inherit' });
  const pack = platform === 'linux' ? name + '.tar.gz' : name + '.zip', file = path.join(out, pack);
  fs.rmSync(file, { force: true });
  if (platform === 'darwin') execFileSync('ditto', ['-c', '-k', '--keepParent', nice, file], { stdio: 'inherit' });
  else execFileSync(process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar', [platform === 'linux' ? '-czf' : '-acf', file, name], { cwd: out, stdio: 'inherit' });
  console.log(pack, (fs.statSync(file).size / 1e6).toFixed(0) + ' MB');
}
