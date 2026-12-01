import { requireAdmin } from '../../../../lib/auth.js';
import { getCommentsAdmin } from '../../../../lib/db.js';
import { jsonResponse, errorResponse } from '../../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const url = new URL(context.request.url);
  const status = url.searchParams.get('status') || 'all';
  const comments = await getCommentsAdmin(db, status);
  return jsonResponse({ comments });
}
