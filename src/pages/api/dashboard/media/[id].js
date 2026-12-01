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
  if (!db) {
    return errorResponse('Database binding not configured', 500);
  }

  const deleted = await deleteMediaRecord(db, context.params.id);
  if (!deleted) {
    return errorResponse('Media item not found', 404);
  }

  try {
    if (bucket) {
      await bucket.delete(deleted.r2_key);
    }
    await db.prepare('DELETE FROM media_blobs WHERE r2_key = ?').bind(deleted.r2_key).run();
  } catch {
    // Cleanup best-effort
  }

  return jsonResponse({ ok: true });
}
