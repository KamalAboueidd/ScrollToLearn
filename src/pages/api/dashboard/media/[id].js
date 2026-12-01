import { requireAdmin } from '../../../../lib/auth.js';
import { deleteMediaRecord } from '../../../../lib/db.js';
import { jsonResponse, errorResponse } from '../../../../lib/utils.js';

export const prerender = false;

export async function DELETE(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const env = context.locals?.runtime?.env;
  const db = env?.DB;
  const bucket = env?.MEDIA_BUCKET;
  if (!db || !bucket) {
    return errorResponse('Storage bindings not configured', 500);
  }

  const deleted = await deleteMediaRecord(db, context.params.id);
  if (!deleted) {
    return errorResponse('Media item not found', 404);
  }

  try {
    await bucket.delete(deleted.r2_key);
  } catch {
    // Even if R2 object was already removed, DB record is cleaned up
  }

  return jsonResponse({ ok: true });
}
