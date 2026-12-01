export const prerender = false;

export async function GET(context) {
  const siteUrl = context.locals?.runtime?.env?.SITE_URL || new URL(context.request.url).origin;
  const body = `User-agent: *
Allow: /
Disallow: /system-dash-scrolly-dashboard
Disallow: /api/dashboard

Sitemap: ${siteUrl}/sitemap.xml
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
