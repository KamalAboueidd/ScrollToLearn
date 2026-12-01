import { getPublishedArticles } from '../../../lib/db.js';
import { jsonResponse, errorResponse } from '../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const url = new URL(context.request.url);
  const search = url.searchParams.get('q') || '';
  const topicSlug = url.searchParams.get('topic') || '';
  const sort = url.searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '12', 10) || 12));
  const offset = Math.max(0, parseInt(url.searchParams.get('offset') || '0', 10) || 0);

  const result = await getPublishedArticles(db, {
    limit,
    offset,
    search,
    topicSlug,
    sort,
  });

  return jsonResponse(result, 200, {
    'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
  });
}
