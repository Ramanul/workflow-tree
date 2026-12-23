// Makes the portable copies: one folder with the program and its texts, then one archive of it.
//   node tools/pack.mjs [platform] [arch,arch]      default: this computer
// Windows: Electron's official program is used exactly as published, only its file name changes, and the app stands next
// to it (electronjs.org, "Application distribution"). Writing our own icon and name into it would make it a program that
// Windows has never seen, and Smart App Control refuses those with no way to allow them.
// macOS and Linux go through @electron/packager. Nothing is signed (see README).
import { packager } from '@electron/packager';
import { downloadArtifact } from '@electron/get';
import { createPackage } from '@electron/asar';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..'), meta = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const [platform = process.platform, archs = process.arch] = process.argv.slice(2), out = path.join(root, 'dist');
const NAME = { win32: 'windows', darwin: 'mac', linux: 'linux' }[platform];
// Only what the app runs; everything else in the project stays out
const KEEP = [/^\/(main|preload)\.js$/, /^\/package\.json$/, /^\/(core|ui)(\/|$)/];
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';

async function windows(arch) {
  const version = meta.devDependencies.electron, dir = path.join(out, `win-${arch}`), stage = path.join(out, 'app');
  for (const d of [dir, stage]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
  const zip = await downloadArtifact({ version, platform: 'win32', arch, artifactName: 'electron' }); // checked against Electron's published sums
  execFileSync(tar, ['-xf', zip, '-C', dir], { stdio: 'inherit' });
  for (const f of ['main.js', 'preload.js', 'core', 'ui']) fs.cpSync(path.join(root, f), path.join(stage, f), { recursive: true });
  const { name, productName, version: own, main, author, license } = meta;
  fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify({ name, productName, version: own, main, author, license }));
  fs.rmSync(path.join(dir, 'resources', 'default_app.asar'), { force: true });
  await createPackage(stage, path.join(dir, 'resources', 'app.asar'));
  fs.rmSync(stage, { recursive: true, force: true });
  fs.renameSync(path.join(dir, 'electron.exe'), path.join(dir, 'Workflow Tree.exe'));
  if (fs.existsSync(path.join(dir, 'electron_wer.dll'))) fs.renameSync(path.join(dir, 'electron_wer.dll'), path.join(dir, 'Workflow Tree_wer.dll'));
  return dir;
}
const others = () => packager({
  dir: root, out, platform, arch: archs.split(','), overwrite: true, asar: true, quiet: true, prune: true,
  name: 'Workflow Tree', executableName: platform === 'linux' ? 'workflow-tree' : undefined,
  appBundleId: 'io.github.ramanul.workflowtree', appCategoryType: 'public.app-category.developer-tools', appCopyright: 'Copyright (c) 2026 Ramanul. MIT licence.',
  ignore: (f) => f !== '' && !KEEP.some((r) => r.test(f)),
});
const made = [];
if (platform === 'win32') for (const arch of archs.split(',')) made.push(await windows(arch)); else made.push(...await others());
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
  else execFileSync(tar, [platform === 'linux' ? '-czf' : '-acf', file, name], { cwd: out, stdio: 'inherit' });
  console.log(pack, (fs.statSync(file).size / 1e6).toFixed(0) + ' MB');
}
