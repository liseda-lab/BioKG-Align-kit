/**
 * Facts read from the kit at build time, shared by the build scripts, the
 * Markdown link rewriter and the pages, so the site never keeps a second copy.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_ORIGIN } from '../site.config.mjs';

// The kit root is the directory holding documentation/ and submission_schema.json.
// This module is also bundled into the Astro build, where import.meta.url no
// longer points into site/lib, so look upwards from the working directory first
// (npm runs every script from site/).
function findKitRoot() {
  const starts = [process.cwd(), path.dirname(fileURLToPath(import.meta.url))];
  for (const start of starts) {
    let dir = start;
    for (let i = 0; i < 4; i++) {
      if (fs.existsSync(path.join(dir, 'documentation')) && fs.existsSync(path.join(dir, 'submission_schema.json'))) return dir;
      dir = path.dirname(dir);
    }
  }
  throw new Error('lib/kit.mjs: could not find the kit root (documentation/ and submission_schema.json) above ' + process.cwd());
}
export const KIT_ROOT = findKitRoot();
export const DOCS_DIR = path.join(KIT_ROOT, 'documentation');
const SCHEMA_FILE = path.join(KIT_ROOT, 'submission_schema.json');

/**
 * Where the kit's submission_schema.json is published on the site. The schema
 * names its own URL in `$id`; when that URL is on this site, the file is served
 * at exactly that path, so the identifier resolves.
 */
export function schemaPublicPath() {
  const fallback = '/schemas/submission_schema.json';
  try {
    const id = JSON.parse(fs.readFileSync(SCHEMA_FILE, 'utf8')).$id;
    if (typeof id === 'string' && id.startsWith(SITE_ORIGIN + '/')) return new URL(id).pathname;
  } catch {
    /* fall through */
  }
  return fallback;
}

export const schemaSourceFile = SCHEMA_FILE;
