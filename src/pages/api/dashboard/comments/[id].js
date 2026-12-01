import { requireAdmin } from '../../../../lib/auth.js';
import { moderateCommentAdmin, deleteCommentAdmin } from '../../../../lib/db.js';
import { commentModerateSchema } from '../../../../lib/validation.js';
import { jsonResponse, errorResponse } from '../../../../lib/utils.js';

export const prerender = false;

export async function PATCH(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  let body;
  try {
    body = await context.request.json();
  } catch {
    return errorResponse('Invalid JSON payload', 400);
  }

  const parsed = commentModerateSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse('Invalid status', 400);
  }

  await moderateCommentAdmin(db, context.params.id, parsed.data.status);
  return jsonResponse({ ok: true, status: parsed.data.status });
}

export async function DELETE(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  await deleteCommentAdmin(db, context.params.id);
  return jsonResponse({ ok: true });
}
