import { getPublishedArticles, getAllTopicsWithCounts } from '../lib/db.js';

export const prerender = false;

export async function GET(context) {
  const env = context.locals?.runtime?.env;
  const db = env?.DB;
  const siteUrl = env?.SITE_URL || new URL(context.request.url).origin;

  const [{ articles }, topics] = await Promise.all([
    getPublishedArticles(db, { limit: 500, offset: 0, sort: 'newest' }),
    getAllTopicsWithCounts(db),
  ]);

  const staticPaths = ['/', '/writing', '/about'];
  const urls = [
    ...staticPaths.map((p) => ({ loc: `${siteUrl}${p}`, lastmod: null })),
    ...(articles || []).map((a) => ({
      loc: `${siteUrl}/articles/${a.slug}`,
      lastmod: (a.published_at || a.created_at || '').slice(0, 10),
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
  </url>`
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
