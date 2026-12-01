import {
  hashPassword,
  createSession,
  buildSessionCookie,
  verifyCsrfOrigin,
} from '../../../lib/auth.js';
import { setupAdminSchema } from '../../../lib/validation.js';
import { generateId, jsonResponse, errorResponse } from '../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const row = await db.prepare('SELECT COUNT(*) AS count FROM admins').first();
  const setupRequired = (row?.count || 0) === 0;
  const requiresToken = Boolean(context.locals?.runtime?.env?.ADMIN_SETUP_TOKEN);

  return jsonResponse({ setupRequired, requiresToken });
}

export async function POST(context) {
  if (!verifyCsrfOrigin(context.request)) {
    return errorResponse('Invalid request origin', 403);
  }

  const env = context.locals?.runtime?.env;
  const db = env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const countRow = await db.prepare('SELECT COUNT(*) AS count FROM admins').first();
  if ((countRow?.count || 0) > 0) {
    return errorResponse('Initial admin account already exists', 403);
  }

  let body;
  try {
    body = await context.request.json();
  } catch {
    return errorResponse('Invalid JSON payload', 400);
  }

  const parsed = setupAdminSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message || 'Validation failed', 400);
  }

  if (env?.ADMIN_SETUP_TOKEN && parsed.data.setupToken !== env.ADMIN_SETUP_TOKEN) {
    return errorResponse('Invalid setup token', 403);
  }

  const id = generateId('adm');
  const passwordHash = await hashPassword(parsed.data.password);

  await db
    .prepare(
      `INSERT INTO admins (id, email, username, display_name, bio, password_hash)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      parsed.data.email.toLowerCase(),
      parsed.data.username,
      parsed.data.displayName,
      'Documenting interesting discoveries in software engineering, AI, and technology.',
      passwordHash
    )
    .run();

  const { rawToken } = await createSession(db, id);
  const cookie = buildSessionCookie(rawToken, context.request.url);

  return jsonResponse(
    {
      admin: {
        id,
        email: parsed.data.email.toLowerCase(),
        username: parsed.data.username,
        displayName: parsed.data.displayName,
      },
    },
    201,
    { 'Set-Cookie': cookie }
  );
}
