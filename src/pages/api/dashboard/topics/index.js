import { requireAdmin } from '../../../../lib/auth.js';
import { getAllTopicsWithCounts } from '../../../../lib/db.js';
import { topicSchema } from '../../../../lib/validation.js';
import { generateId, jsonResponse, errorResponse, slugify } from '../../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const topics = await getAllTopicsWithCounts(db);
  return jsonResponse({ topics });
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

  if (body && !body.slug && body.name) {
    body.slug = slugify(body.name);
  }

  const parsed = topicSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message || 'Validation failed', 400);
  }

  const existing = await db
    .prepare('SELECT id FROM topics WHERE slug = ? OR name = ? LIMIT 1')
    .bind(parsed.data.slug, parsed.data.name)
    .first();
  if (existing) {
    return errorResponse('A topic with this name or slug already exists.', 409);
  }

  const id = generateId('top');
  await db
    .prepare('INSERT INTO topics (id, name, slug, description, icon) VALUES (?, ?, ?, ?, ?)')
    .bind(id, parsed.data.name, parsed.data.slug, parsed.data.description || '', parsed.data.icon || '')
    .run();

  const topic = await db.prepare('SELECT * FROM topics WHERE id = ?').bind(id).first();
  return jsonResponse({ topic: { ...topic, article_count: 0 } }, 201);
}
