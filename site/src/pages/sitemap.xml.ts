import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { NAV } from '../config';

// Every indexable page: the home page, the navigation targets, the pages
// linked only from the footer, and one page per documentation file.
export const GET: APIRoute = async ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const docs = (await getCollection('docs')).filter((d) => d.id !== 'readme').map((d) => `/documentation/${d.id}/`);
  const paths = ['/', ...NAV.map((n) => n.href), '/organisers/', '/privacy/', '/accessibility/', ...docs.sort()];
  const urls = [...new Set(paths)].map((p) => `  <url><loc>${new URL(base + p, site).href}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
