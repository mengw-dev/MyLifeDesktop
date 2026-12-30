import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';
import * as RE from 'resedit';
import * as PE from 'pe-library';
const source = path.resolve('build/mirror.zip');
const sha = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3';
if (!fs.existsSync(source)) throw Error('请将 electron-v45.8.2-win32-x64.zip 放到 build/mirror.zip');
if (createHash('sha256').update(fs.readFileSync(source)).digest('hex') !== sha)
  throw Error('Electron 运行包校验失败');
const stage = fs.mkdtempSync(path.resolve('build/stage-'));
const folder = path.join(stage, 'MyLife-便携版');
fs.mkdirSync(folder);
execFileSync('tar.exe', ['-xf', source, '-C', folder], { windowsHide: true });
fs.unlinkSync(path.join(folder, 'resources/default_app.asar'));
const app = path.join(folder, 'resources/app');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8').trim());
fs.mkdirSync(path.join(app, 'assets'), { recursive: true });
fs.writeFileSync(
  path.join(app, 'package.json'),
  JSON.stringify({ name: pkg.name, version: pkg.version, main: pkg.main, productName: 'MyLife' }),
);
for (const p of ['main', 'dist']) fs.cpSync(p, path.join(app, p), { recursive: true });
fs.copyFileSync('LICENSE', path.join(app, 'LICENSE'));
fs.copyFileSync('使用说明.txt', path.join(folder, '使用说明.txt'));
const notices = [
  'vue',
  'lucide-vue-next',
  'element-plus',
  'dompurify',
  'marked',
  'pinia',
  'vue-router',
  '@element-plus/icons-vue',
  '@fontsource-variable/noto-sans-sc',
  'exifr',
  '@fontsource-variable/noto-serif-sc',
].map(
  (s) =>
    s +
    '\n' +
    fs.readFileSync('node_modules/' + s + (s === 'marked' ? '/LICENSE.md' : '/LICENSE'), 'utf8'),
);
fs.writeFileSync(path.join(app, 'NOTICES.txt'), notices.join('\n\n'));
// Each Windows size comes directly from the same transparent master as the title bar.
const sizes = [256, 128, 96, 80, 64, 48, 40, 32, 24, 20, 16];
const frames = await Promise.all(sizes.map(size =>
  sharp('assets/mylife.png').resize(size, size).png().toBuffer(),
));
fs.writeFileSync(path.join(app, 'assets/mylife.png'), frames[0]);
const ico = await pngToIco(frames);
fs.writeFileSync('build/MyLife.ico', ico);
const icons = RE.Data.IconFile.from(ico).icons.map((i) => i.data);
const binary = path.join(folder, 'electron.exe');
const exe = PE.NtExecutable.from(fs.readFileSync(binary), { ignoreCert: true });
const resource = PE.NtExecutableResource.from(exe);
for (const g of RE.Resource.IconGroupEntry.fromEntries(resource.entries))
  RE.Resource.IconGroupEntry.replaceIconsForResource(resource.entries, g.id, g.lang, icons);
const [major, minor, patch] = pkg.version.split('.').map(Number);
for (const v of RE.Resource.VersionInfo.fromEntries(resource.entries)) {
  v.setFileVersion(major, minor, patch, 0, 1033);
  v.setProductVersion(major, minor, patch, 0, 1033);
  v.setStringValues(
    { lang: 1033, codepage: 1200 },
    {
      FileDescription: 'MyLife 私人年鉴',
      ProductName: 'MyLife',
      InternalName: 'MyLife',
      OriginalFilename: 'MyLife.exe',
      CompanyName: 'MyLife',
    },
  );
  v.outputToResourceEntries(resource.entries);
}
resource.outputResource(exe);
fs.writeFileSync(path.join(folder, 'MyLife.exe'), Buffer.from(exe.generate()));
fs.unlinkSync(binary);
fs.writeFileSync('build/latest.txt', folder);
console.log(folder);
