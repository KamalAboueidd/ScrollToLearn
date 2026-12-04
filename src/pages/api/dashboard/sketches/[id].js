import { requireAdmin } from '../../../../lib/auth.js';
import { jsonResponse, errorResponse } from '../../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const sketch = await db
    .prepare('SELECT * FROM sketches WHERE id = ? LIMIT 1')
    .bind(context.params.id)
    .first();

  if (!sketch) return errorResponse('Sketch not found', 404);
  return jsonResponse({ sketch });
}

export async function PUT(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const existing = await db
    .prepare('SELECT id FROM sketches WHERE id = ? LIMIT 1')
    .bind(context.params.id)
    .first();
  if (!existing) return errorResponse('Sketch not found', 404);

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
  const now = new Date().toISOString();

  await db
    .prepare(
      `UPDATE sketches
       SET title = ?, elements_json = ?, thumbnail_data_url = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(title, JSON.stringify(elements), thumbnailDataUrl, now, context.params.id)
    .run();

  const sketch = await db.prepare('SELECT * FROM sketches WHERE id = ?').bind(context.params.id).first();
  return jsonResponse({ sketch });
}

export async function DELETE(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  await db.prepare('DELETE FROM sketches WHERE id = ?').bind(context.params.id).run();
  return jsonResponse({ ok: true });
}
