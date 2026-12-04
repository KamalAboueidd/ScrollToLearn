import { requireAdmin } from '../../../../lib/auth.js';
import { generateId, jsonResponse, errorResponse } from '../../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const { results } = await db
    .prepare('SELECT id, title, thumbnail_data_url, created_at, updated_at FROM sketches ORDER BY updated_at DESC')
    .all();

  return jsonResponse({ sketches: results || [] });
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

  const title = String(body?.title || 'Untitled Sketch').trim().slice(0, 120) || 'Untitled Sketch';
  const elements = Array.isArray(body?.elements) ? body.elements : [];
  const thumbnailDataUrl = typeof body?.thumbnailDataUrl === 'string' && body.thumbnailDataUrl.startsWith('data:image/')
    ? body.thumbnailDataUrl.slice(0, 500000)
    : '';

  const id = generateId('skt');
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO sketches (id, title, elements_json, thumbnail_data_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(id, title, JSON.stringify(elements), thumbnailDataUrl, now, now)
    .run();

  const sketch = await db.prepare('SELECT * FROM sketches WHERE id = ?').bind(id).first();
  return jsonResponse({ sketch }, 201);
}
