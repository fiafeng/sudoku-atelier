import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2] === 'sync' ? 'sync' : 'check';
const packagePath = path.join(root, 'package.json');
const manifestPath = path.join(root, 'src', 'manifest.json');
const configPath = path.join(root, 'src', 'config.js');
const lockPath = path.join(root, 'package-lock.json');

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function write(file, content) {
  fs.writeFileSync(file, content, 'utf8');
}

function versionCodeFor(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`package.json 版本号不是 x.y.z：${version}`);
  return Number(match[1]) * 10000 + Number(match[2]) * 100 + Number(match[3]);
}

const pkg = JSON.parse(read(packagePath));
const version = pkg.version;
const versionCode = versionCodeFor(version);

function syncOrCheck(label, file, transform) {
  const before = read(file);
  const after = transform(before);
  if (after === null) throw new Error(`${label} 中找不到可更新的版本字段。`);
  if (after === before) return;
  if (mode === 'sync') {
    write(file, after);
    console.log(`updated ${label}: ${version} (${versionCode})`);
  } else {
    throw new Error(`${label} 版本不一致，请先运行 npm run version:sync。`);
  }
}

const manifest = syncOrCheck('src/manifest.json', manifestPath, (source) => {
  const next = source
    .replace(/("versionName"\s*:\s*")[^"]*(")/, `$1${version}$2`)
    .replace(/("versionCode"\s*:\s*")[^"]*(")/, `$1${versionCode}$2`);
  return next === source && (!source.includes(`"versionName" : "${version}"`) || !source.includes(`"versionCode" : "${versionCode}"`))
    ? null
    : next;
});

const config = syncOrCheck('src/config.js', configPath, (source) => {
  const next = source.replace(/(export const APP_VERSION = ')[^']*(';)/, `$1${version}$2`);
  return next === source && !source.includes(`export const APP_VERSION = '${version}';`) ? null : next;
});

const lock = JSON.parse(read(lockPath));
syncOrCheck('package-lock.json', lockPath, () => {
  lock.version = version;
  if (lock.packages && lock.packages['']) lock.packages[''].version = version;
  const next = `${JSON.stringify(lock, null, 2)}\n`;
  return next === read(lockPath) ? read(lockPath) : next;
});

if (mode === 'check') {
  console.log(`versions ok: ${version} (versionCode ${versionCode})`);
}
