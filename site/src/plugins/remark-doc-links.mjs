import path from 'node:path';
import { BASE_PATH, SITE_ORIGIN, site } from '../../site.config.mjs';
import { KIT_ROOT, schemaPublicPath } from '../../lib/kit.mjs';

function visit(node, type, fn) {
  if (node.type === type) fn(node);
  if (node.children) for (const c of node.children) visit(c, type, fn);
}

/**
 * Rewrites the links in the kit's Markdown so they work on the built site while
 * the source stays correct on github.com:
 *  - documentation/<name>.md        -> /documentation/<name>/   (README.md -> /documentation/)
 *  - submission_schema.json         -> the copy published by scripts/copy-assets.mjs
 *  - any other file in the kit      -> its page on GitHub
 *  - absolute links to this site    -> site-relative, so previews and a base path work
 * External links, anchors and mailto: pass through untouched. Relative links are
 * resolved against the linking file's directory.
 */
export default function remarkDocLinks() {
  const schemaPath = schemaPublicPath();
  return (tree, file) => {
    const fileDir = file?.path ? path.dirname(file.path) : KIT_ROOT;
    const rewrite = (node) => {
      const url = node.url;
      if (!url || /^(mailto:|#)/i.test(url)) return;
      if (url.startsWith(SITE_ORIGIN + '/') || url === SITE_ORIGIN) {
        node.url = BASE_PATH + (url.slice(SITE_ORIGIN.length) || '/');
        return;
      }
      if (/^(https?:|\/)/i.test(url)) return;
      const [target, fragment] = url.split('#');
      if (!target) return;
      const abs = path.resolve(fileDir, decodeURI(target));
      const rel = path.relative(KIT_ROOT, abs).split(path.sep).join('/');
      if (rel.startsWith('..')) return; // outside the kit: leave alone
      let dest;
      const doc = /^documentation\/([^/]+)\.md$/i.exec(rel);
      if (doc) dest = BASE_PATH + (doc[1].toLowerCase() === 'readme' ? '/documentation/' : `/documentation/${doc[1].toLowerCase()}/`);
      else if (rel === 'submission_schema.json') dest = BASE_PATH + schemaPath;
      else dest = `${site.links.kitRepo}/blob/main/${rel}`;
      node.url = fragment ? `${dest}#${fragment}` : dest;
    };
    visit(tree, 'link', rewrite);
    visit(tree, 'definition', rewrite);
    return tree;
  };
}
