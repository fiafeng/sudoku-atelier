import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist', 'build', 'mp-weixin');
const outputDir = path.join(dist, 'workers');
const outputFile = path.join(outputDir, 'generate-worker.js');
const appJsonPath = path.join(dist, 'app.json');

if (!fs.existsSync(dist)) {
  throw new Error(`WeChat build directory not found: ${dist}`);
}

fs.mkdirSync(outputDir, { recursive: true });
await build({
  entryPoints: [path.join(root, 'src', 'workers', 'generate-worker-mp.js')],
  bundle: true,
  format: 'iife',
  target: 'es2018',
  minify: true,
  legalComments: 'none',
  outfile: outputFile,
});

const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
appJson.workers = 'workers';
fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`, 'utf8');
console.log(`WeChat worker generated: ${path.relative(root, outputFile)}`);
