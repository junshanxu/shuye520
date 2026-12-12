import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const origin = 'https://shuye520.space';
const base = '/shuye520/';
const pages = ['', 'memories/', 'events/', 'events/birthday-2026/', 'statements/', 'privacy/', 'open-source/'];

function download(path) {
  return execFileSync('curl', ['-fsS', '--max-time', '25', '--retry', '3', origin + path], {
    maxBuffer: 5 * 1024 * 1024,
  });
}

rmSync('dist', { recursive: true, force: true });
cpSync('site', 'dist', { recursive: true });
mkdirSync('dist/assets');
const assets = new Set(['stack-sans-headline-OFL.txt']);
function collectAssets(text) {
  for (const match of text.matchAll(/\/assets\/([\w.-]+\.(?:svg|webp|jpe?g|png|woff2?))\b/g)) {
    assets.add(match[1]);
  }
}

// Keep personal page content out of the repository and the locked event on the origin.
for (const page of pages) {
  let html = download('/' + page).toString('utf8');
  if (!html.includes('</head>')) throw new Error(`Invalid page: ${page}`);
  html = html.replace(/<meta name="baidu-site-verification"[^>]*>/g, '')
    .replaceAll('href="/events/christmas-2026/"', `href="${origin}/events/christmas-2026/"`)
    .replace(/(\b(?:src|href|srcset)=")\/(?!\/)/g, `$1${base}`)
    .replaceAll(', /assets/', `, ${base}assets/`);
  if (!html.includes('rel="canonical"')) {
    html = html.replace('</head>', `<link rel="canonical" href="${origin}/${page}"></head>`);
  }
  collectAssets(html);
  const target = `dist/${page}index.html`;
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
}
writeFileSync('dist/config.js', download('/config.js'));
for (const path of readdirSync('dist', { recursive: true })) {
  if (!path.endsWith('.css')) continue;
  const css = readFileSync(`dist/${path}`, 'utf8');
  collectAssets(css);
  writeFileSync(`dist/${path}`, css.replaceAll('/assets/', `${base}assets/`));
}
for (const asset of assets) {
  writeFileSync(`dist/assets/${asset}`, download(`/assets/${asset}`));
}
