import { requireAdmin } from '../../../../lib/auth.js';
import {
  getArticleByIdAdmin,
  saveArticleAdmin,
  deleteArticleAdmin,
} from '../../../../lib/db.js';
import { articleSchema } from '../../../../lib/validation.js';
import { jsonResponse, errorResponse, slugify } from '../../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const article = await getArticleByIdAdmin(db, context.params.id);
  if (!article) return errorResponse('Article not found', 404);
  return jsonResponse({ article });
}

export async function PUT(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const existing = await getArticleByIdAdmin(db, context.params.id);
  if (!existing) return errorResponse('Article not found', 404);

  let body;
  try {
    body = await context.request.json();
  } catch {
    return errorResponse('Invalid JSON payload', 400);
  }

  if (body && !body.slug && body.title) {
    body.slug = slugify(body.title);
  }

  const parsed = articleSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message || 'Validation failed', 400, parsed.error.issues);
  }

  const slugConflict = await db
    .prepare('SELECT id FROM articles WHERE slug = ? AND id != ? LIMIT 1')
    .bind(parsed.data.slug, context.params.id)
    .first();
  if (slugConflict) {
    return errorResponse('Another article already uses this slug.', 409);
  }

  const article = await saveArticleAdmin(db, parsed.data, context.params.id);
  return jsonResponse({ article });
}

export async function DELETE(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const existing = await getArticleByIdAdmin(db, context.params.id);
  if (!existing) return errorResponse('Article not found', 404);

  await deleteArticleAdmin(db, context.params.id);
  return jsonResponse({ ok: true });
}
