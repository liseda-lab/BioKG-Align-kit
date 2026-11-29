// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import remarkStripH1 from './src/plugins/remark-strip-h1.mjs';
import remarkMathFences from './src/plugins/remark-math-fences.mjs';
import remarkDocLinks from './src/plugins/remark-doc-links.mjs';
import rehypeWrapTables from './src/plugins/rehype-wrap-tables.mjs';
import { SITE_ORIGIN, BASE_PATH } from './site.config.mjs';

export default defineConfig({
  // Deployment origin + base path live in site.config.mjs: change them there.
  site: SITE_ORIGIN,
  base: BASE_PATH || '/',
  trailingSlash: 'ignore',
  build: {
    // One external stylesheet, no inlined <style> blocks.
    inlineStylesheets: 'never',
  },
  markdown: {
    remarkPlugins: [remarkStripH1, remarkDocLinks, remarkMathFences, remarkMath],
    rehypePlugins: [[rehypeKatex, { strict: false }], rehypeWrapTables],
    syntaxHighlight: 'shiki',
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark-high-contrast' },
      defaultColor: false,
    },
  },
  vite: {
    plugins: [tailwindcss()],
    server: {
      fs: {
        // the documentation collection reads Markdown from the kit root, one level up
        allow: ['..'],
      },
      watch: {
        ignored: ['**/.git/**', '**/node_modules/**', '**/__pycache__/**', '**/.pytest_cache/**', '**/dist/**', '**/.astro/**', '**/docs/**'],
      },
    },
  },
});
