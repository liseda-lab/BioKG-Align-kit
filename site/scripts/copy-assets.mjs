/**
 * Runs before every build and dev start. Writes the generated files of
 * site/public/ so nothing in the repository is a hand-kept second copy:
 *
 *  - CNAME, from site.config.mjs (absent for a GitHub Pages project site,
 *    where a stray CNAME would break the deployment);
 *  - the kit's submission_schema.json, at the path its own `$id` names, so the
 *    identifier resolves on the live site.
 *
 * With --fresh (the build, not the dev server) it first clears Astro's content
 * cache. It then checks the release facts the pages display against the kit's data
 * card (scripts/check-facts.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CNAME } from '../site.config.mjs';
import { schemaPublicPath, schemaSourceFile } from '../lib/kit.mjs';
import { checkFacts } from './check-facts.mjs';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(SITE, 'public');

// A production build starts from a clean content cache (--fresh). Astro keeps
// rendered Markdown between builds, keyed by the file's content, so without
// this a change to a Markdown plugin or to site.config.mjs would not reach
// documentation pages whose source file did not change.
if (process.argv.includes('--fresh')) {
  for (const dir of ['.astro', 'node_modules/.astro']) fs.rmSync(path.join(SITE, dir), { recursive: true, force: true });
}

fs.rmSync(path.join(PUB, 'CNAME'), { force: true });
if (CNAME) fs.writeFileSync(path.join(PUB, 'CNAME'), CNAME + '\n');

fs.rmSync(path.join(PUB, 'schemas'), { recursive: true, force: true });
const schemaDest = path.join(PUB, schemaPublicPath());
if (!schemaDest.startsWith(PUB + path.sep)) throw new Error(`copy-assets: refusing to write the schema outside public/: ${schemaDest}`);
JSON.parse(fs.readFileSync(schemaSourceFile, 'utf8')); // fail the build on a broken schema file
fs.mkdirSync(path.dirname(schemaDest), { recursive: true });
fs.copyFileSync(schemaSourceFile, schemaDest);
console.log(`copy-assets: CNAME ${CNAME ? 'written' : 'omitted'}; schema published at ${schemaPublicPath()}`);

if (!checkFacts()) process.exit(1);
