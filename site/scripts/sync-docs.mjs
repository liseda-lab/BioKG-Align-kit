/**
 * Replaces the kit's docs/ folder with the built site (dist/), for the
 * "Deploy from a branch -> main:/docs" GitHub Pages setting. The folder is
 * emptied first so pages removed from the site stop being served, and a
 * .nojekyll file is written so Pages serves the files as they are (Astro's
 * _astro/ directory would otherwise be skipped).
 *
 *   npm run build:docs      # build, check links, then sync
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(HERE, '../dist');
const DOCS = path.resolve(HERE, '../../docs');

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('sync-docs: dist/index.html not found. Run `npm run build` first.');
  process.exit(2);
}
fs.mkdirSync(DOCS, { recursive: true });
for (const entry of fs.readdirSync(DOCS)) fs.rmSync(path.join(DOCS, entry), { recursive: true, force: true });
fs.cpSync(DIST, DOCS, { recursive: true });
fs.writeFileSync(path.join(DOCS, '.nojekyll'), '');

const count = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? count(path.join(dir, f.name)) : 1), 0);
console.log(`sync-docs: docs/ now holds the built site (${count(DOCS)} files).`);
