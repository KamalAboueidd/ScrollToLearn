import { getAllTopicsWithCounts } from '../../../lib/db.js';
import { jsonResponse, errorResponse } from '../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const topics = await getAllTopicsWithCounts(db);
  return jsonResponse(
    { topics },
    200,
    { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' }
  );
}
