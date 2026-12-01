import { requireAdmin } from '../../../../lib/auth.js';
import { topicSchema } from '../../../../lib/validation.js';
import { jsonResponse, errorResponse, slugify } from '../../../../lib/utils.js';

export const prerender = false;

export async function PUT(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const existing = await db
    .prepare('SELECT id FROM topics WHERE id = ? LIMIT 1')
    .bind(context.params.id)
    .first();
  if (!existing) return errorResponse('Topic not found', 404);

  let body;
  try {
    body = await context.request.json();
  } catch {
    return errorResponse('Invalid JSON payload', 400);
  }

  if (body && !body.slug && body.name) {
    body.slug = slugify(body.name);
  }

  const parsed = topicSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message || 'Validation failed', 400);
  }

  const conflict = await db
    .prepare('SELECT id FROM topics WHERE (slug = ? OR name = ?) AND id != ? LIMIT 1')
    .bind(parsed.data.slug, parsed.data.name, context.params.id)
    .first();
  if (conflict) {
    return errorResponse('Another topic already uses this name or slug.', 409);
  }

  await db
    .prepare('UPDATE topics SET name = ?, slug = ?, description = ?, icon = ? WHERE id = ?')
    .bind(
      parsed.data.name,
      parsed.data.slug,
      parsed.data.description || '',
      parsed.data.icon || '',
      context.params.id
    )
    .run();

  const topic = await db.prepare('SELECT * FROM topics WHERE id = ?').bind(context.params.id).first();
  return jsonResponse({ topic });
}

export async function DELETE(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  await db.prepare('DELETE FROM topics WHERE id = ?').bind(context.params.id).run();
  return jsonResponse({ ok: true });
}
