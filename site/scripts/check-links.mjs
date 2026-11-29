/**
 * Post-build link gate. Scans every built HTML page in dist/ and fails when:
 *   1. an internal href/src does not start with BASE_PATH (a link that would
 *      escape a GitHub Pages project subpath and 404),
 *   2. an internal link's target does not exist in dist/ (a broken link), or
 *   3. an internal link's #fragment names no id on the target page.
 * External (http/https/mailto), and data: URLs are ignored. Runs automatically
 * after `npm run build` (postbuild), locally and in CI.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_PATH } from '../site.config.mjs';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
if (!fs.existsSync(DIST)) {
  console.error('check-links: dist/ not found. Run `npm run build` first.');
  process.exit(2);
}

const htmlFiles = [];
const walk = (dir) => {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, f.name);
    if (f.isDirectory()) walk(full);
    else if (f.name.endsWith('.html')) htmlFiles.push(full);
  }
};
walk(DIST);

// Resolve a site-absolute URL path to the file that serves it, or null.
const fileFor = (urlPath) => {
  const rel = decodeURIComponent(urlPath.slice(BASE_PATH.length)).replace(/^\//, '');
  const p = path.join(DIST, rel);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  for (const candidate of [path.join(p, 'index.html'), p + '.html']) if (fs.existsSync(candidate)) return candidate;
  return null;
};
const idCache = new Map();
const idsOf = (file) => {
  if (!idCache.has(file)) {
    const html = fs.readFileSync(file, 'utf8');
    idCache.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
};

let violations = 0;
const fail = (page, msg) => {
  console.error(`✗ ${page}: ${msg}`);
  violations++;
};
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const page = '/' + path.relative(DIST, file).split(path.sep).join('/');
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = m[1].replace(/&amp;/g, '&');
    if (/^(https?:|mailto:|data:)/i.test(url)) continue;
    const [beforeHash, fragment] = url.split('#');
    const clean = beforeHash.split('?')[0];
    let target = file;
    if (clean) {
      if (!url.startsWith('/')) {
        fail(page, `relative link (use an absolute, base-prefixed path): ${url}`);
        continue;
      }
      if (BASE_PATH && !clean.startsWith(BASE_PATH + '/') && clean !== BASE_PATH) {
        fail(page, `missing base prefix: ${url}`);
        continue;
      }
      target = fileFor(clean);
      if (!target) {
        fail(page, `broken internal link: ${url}`);
        continue;
      }
    }
    if (fragment && target.endsWith('.html') && !idsOf(target).has(decodeURIComponent(fragment))) {
      fail(page, `no element with id "${fragment}" on the target page: ${url}`);
    }
  }
}

if (violations) {
  console.error(`\ncheck-links: ${violations} violation(s). Failing the build.`);
  process.exit(1);
}
console.log(`check-links: ${htmlFiles.length} pages scanned; every internal link and anchor resolves.`);
