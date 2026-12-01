import {
  verifyPassword,
  createSession,
  buildSessionCookie,
  checkRateLimit,
  getClientIp,
  verifyCsrfOrigin,
  sha256Hex,
} from '../../../lib/auth.js';
import { loginSchema } from '../../../lib/validation.js';
import { jsonResponse, errorResponse } from '../../../lib/utils.js';

export const prerender = false;

export async function POST(context) {
  if (!verifyCsrfOrigin(context.request)) {
    return errorResponse('Invalid request origin', 403);
  }

  const db = context.locals?.runtime?.env?.DB;
  if (!db) {
    return errorResponse('Database binding not configured', 500);
  }

  const ip = getClientIp(context.request);
  const ipHash = await sha256Hex(ip);
  const rate = await checkRateLimit(db, `login:${ipHash}`, 8, 900);
  if (!rate.allowed) {
    return errorResponse(
      `Too many login attempts. Please wait ${rate.retryAfter} seconds before trying again.`,
      429
    );
  }

  let body;
  try {
    body = await context.request.json();
  } catch {
    return errorResponse('Invalid JSON payload', 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message || 'Invalid credentials format', 400);
  }

  const { identifier, password } = parsed.data;
  const admin = await db
    .prepare('SELECT * FROM admins WHERE email = ? OR username = ? LIMIT 1')
    .bind(identifier.toLowerCase(), identifier)
    .first();

  if (!admin) {
    return errorResponse('Invalid email/username or password', 401);
  }

  const valid = await verifyPassword(password, admin.password_hash);
  if (!valid) {
    return errorResponse('Invalid email/username or password', 401);
  }

  const { rawToken } = await createSession(db, admin.id);
  const cookie = buildSessionCookie(rawToken, context.request.url);

  return jsonResponse(
    {
      admin: {
        id: admin.id,
        email: admin.email,
        username: admin.username,
        displayName: admin.display_name,
      },
    },
    200,
    { 'Set-Cookie': cookie }
  );
}
