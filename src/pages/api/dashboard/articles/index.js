import { requireAdmin } from '../../../../lib/auth.js';
import { getAllArticlesAdmin, saveArticleAdmin } from '../../../../lib/db.js';
import { articleSchema } from '../../../../lib/validation.js';
import { jsonResponse, errorResponse, slugify } from '../../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const url = new URL(context.request.url);
  const status = url.searchParams.get('status') || 'all';
  const search = url.searchParams.get('q') || '';

  const articles = await getAllArticlesAdmin(db, { status, search });
  return jsonResponse({ articles });
}

export async function POST(context) {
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

  if (body && !body.slug && body.title) {
    body.slug = slugify(body.title);
  }

  const parsed = articleSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message || 'Validation failed', 400, parsed.error.issues);
  }

  // Ensure slug is unique
  const existingSlug = await db
    .prepare('SELECT id FROM articles WHERE slug = ? LIMIT 1')
    .bind(parsed.data.slug)
    .first();
  if (existingSlug) {
    return errorResponse('An article with this slug already exists. Please choose another slug.', 409);
  }

  const article = await saveArticleAdmin(db, parsed.data, null);
  return jsonResponse({ article }, 201);
}
