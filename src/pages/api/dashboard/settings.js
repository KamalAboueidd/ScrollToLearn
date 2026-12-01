import { requireAdmin, verifyPassword, hashPassword } from '../../../lib/auth.js';
import { getSiteSettings } from '../../../lib/db.js';
import { settingsUpdateSchema, passwordChangeSchema } from '../../../lib/validation.js';
import { jsonResponse, errorResponse } from '../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const { admin, response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const settings = await getSiteSettings(db);
  return jsonResponse({
    admin: {
      id: admin.id,
      email: admin.email,
      username: admin.username,
      displayName: admin.display_name,
      bio: admin.bio,
    },
    settings,
  });
}

export async function PUT(context) {
  const { admin, response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  let body;
  try {
    body = await context.request.json();
  } catch {
    return errorResponse('Invalid JSON payload', 400);
  }

  const parsed = settingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message || 'Validation failed', 400);
  }

  const data = parsed.data;
  if (data.displayName !== undefined || data.bio !== undefined) {
    await db
      .prepare(
        `UPDATE admins
         SET display_name = COALESCE(?, display_name),
             bio = COALESCE(?, bio),
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(data.displayName ?? null, data.bio ?? null, admin.id)
      .run();
  }

  const settingEntries = [
    ['site_name', data.siteName],
    ['site_tagline', data.siteTagline],
    ['site_description', data.siteDescription],
    ['about_intro', data.aboutIntro],
  ];

  for (const [key, value] of settingEntries) {
    if (value !== undefined) {
      await db
        .prepare(
          `INSERT INTO site_settings (key, value, updated_at)
           VALUES (?, ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
        )
        .bind(key, value)
        .run();
    }
  }

  return jsonResponse({ ok: true });
}

export async function PATCH(context) {
  const { admin, response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  let body;
  try {
    body = await context.request.json();
  } catch {
    return errorResponse('Invalid JSON payload', 400);
  }

  const parsed = passwordChangeSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message || 'Validation failed', 400);
  }

  const row = await db
    .prepare('SELECT password_hash FROM admins WHERE id = ? LIMIT 1')
    .bind(admin.id)
    .first();

  if (!row || !(await verifyPassword(parsed.data.currentPassword, row.password_hash))) {
    return errorResponse('Current password is incorrect', 400);
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await db
    .prepare("UPDATE admins SET password_hash = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(newHash, admin.id)
    .run();

  return jsonResponse({ ok: true, message: 'Password updated successfully.' });
}
