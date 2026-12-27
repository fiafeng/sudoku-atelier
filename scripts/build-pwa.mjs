import { createHash } from 'node:crypto';
import { readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(process.cwd(), 'dist/build/h5');

async function listFiles(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...await listFiles(path.join(directory, entry.name), relative));
    } else {
      files.push(relative);
    }
  }
  return files;
}

async function main() {
  try {
    const info = await stat(root);
    if (!info.isDirectory()) throw new Error('H5 输出目录不存在');
  } catch (error) {
    throw new Error(`找不到 H5 构建目录：${root}`);
  }

  const manifest = {
    name: '数独工坊',
    short_name: '数独工坊',
    description: '标准数独、特殊规则与专项变体，支持计时、题库、每日一题和逐步推理。',
    lang: 'zh-CN',
    start_url: './',
    scope: './',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f3eee3',
    theme_color: '#14181b',
    icons: [
      { src: './static/app-icons/192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: './static/app-icons/512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
  await writeFile(path.join(root, 'manifest.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  const files = await listFiles(root);
  const precache = Array.from(new Set([
    './index.html',
    './manifest.webmanifest',
    ...files.filter((file) => file !== 'sw.js').map((file) => `./${file.replace(/\\/g, '/')}`),
  ]));
  const digest = createHash('sha256').update(precache.join('|')).digest('hex').slice(0, 12);
  const swSource = `const CACHE_NAME = 'sudoku-atelier-${digest}';
const PRECACHE = ${JSON.stringify(precache, null, 2)};
const INDEX_URL = new URL('./index.html', self.location.href).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith('sudoku-atelier-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(INDEX_URL).then((cached) => cached || caches.match('./'))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(INDEX_URL));
    }),
  );
});
`;
  await writeFile(path.join(root, 'sw.js'), swSource, 'utf8');
  console.log(`PWA assets generated: ${precache.length} files, cache sudoku-atelier-${digest}`);
}

await main();
