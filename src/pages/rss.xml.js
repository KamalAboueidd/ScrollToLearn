import { getPublishedArticles, getSiteSettings } from '../lib/db.js';

export const prerender = false;

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET(context) {
  const env = context.locals?.runtime?.env;
  const db = env?.DB;
  const siteUrl = env?.SITE_URL || new URL(context.request.url).origin;

  const [{ articles }, settings] = await Promise.all([
    getPublishedArticles(db, { limit: 30, offset: 0, sort: 'newest' }),
    getSiteSettings(db),
  ]);

  const itemsXml = (articles || [])
    .map((a) => {
      const link = `${siteUrl}/articles/${a.slug}`;
      const pubDate = new Date(a.published_at || a.created_at).toUTCString();
      return `    <item>
      <title>${escapeXml(a.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(a.description || '')}</description>
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(settings.site_name || 'Scroll to Learn')}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(settings.site_description || '')}</description>
    <atom:link href="${escapeXml(siteUrl)}/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
