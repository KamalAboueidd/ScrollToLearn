import { generateId } from './utils.js';

export const SESSION_COOKIE_NAME = 'stl_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PBKDF2_ITERATIONS = 100000;

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(bits)}`;
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;

  const iterations = parseInt(parts[1], 10);
  const salt = fromHex(parts[2]);
  const expectedHex = parts[3];

  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return timingSafeEqual(toHex(bits), expectedHex);
}

export async function sha256Hex(value) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(digest);
}

export function getClientIp(request) {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}

export function verifyCsrfOrigin(request) {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin) {
    return origin === url.origin;
  }
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).origin === url.origin;
    } catch {
      return false;
    }
  }
  // Allow non-browser curl/API calls only if no origin/referer? For browser security, require Origin or Referer on cookie-authenticated endpoints.
  return false;
}

export async function checkRateLimit(db, key, maxRequests, windowSeconds) {
  if (!db) return { allowed: true, remaining: maxRequests };
  const now = Math.floor(Date.now() / 1000);
  const row = await db
    .prepare('SELECT count, reset_at FROM rate_limits WHERE key = ?')
    .bind(key)
    .first();

  if (!row || row.reset_at <= now) {
    const resetAt = now + windowSeconds;
    await db
      .prepare(
        'INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at'
      )
      .bind(key, resetAt)
      .run();
    return { allowed: true, remaining: maxRequests - 1 };
  }

  if (row.count >= maxRequests) {
    return { allowed: false, remaining: 0, retryAfter: row.reset_at - now };
  }

  await db
    .prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?')
    .bind(key)
    .run();
  return { allowed: true, remaining: maxRequests - (row.count + 1) };
}

export async function createSession(db, adminId) {
  const rawBytes = crypto.getRandomValues(new Uint8Array(32));
  const rawToken = toHex(rawBytes);
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  const id = generateId('sess');

  // Clean up expired sessions opportunistically
  await db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();

  await db
    .prepare('INSERT INTO sessions (id, admin_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
    .bind(id, adminId, tokenHash, expiresAt)
    .run();

  return { rawToken, expiresAt };
}

export function buildSessionCookie(rawToken, requestUrl) {
  const isHttps = new URL(requestUrl).protocol === 'https:';
  const parts = [
    `${SESSION_COOKIE_NAME}=${rawToken}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie(requestUrl) {
  const isHttps = new URL(requestUrl).protocol === 'https:';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

export async function getAdminFromRequest(context) {
  const db = context.locals?.runtime?.env?.DB;
  if (!db) return null;

  const cookies = parseCookies(context.request.headers.get('cookie'));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const tokenHash = await sha256Hex(rawToken);
  const admin = await db
    .prepare(
      `SELECT a.id, a.email, a.username, a.display_name, a.bio, a.avatar_url, s.id AS session_id, s.expires_at
       FROM sessions s
       JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now')
       LIMIT 1`
    )
    .bind(tokenHash)
    .first();

  return admin || null;
}

export async function deleteSessionByRequest(context) {
  const db = context.locals?.runtime?.env?.DB;
  if (!db) return;
  const cookies = parseCookies(context.request.headers.get('cookie'));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return;
  const tokenHash = await sha256Hex(rawToken);
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
}

export async function requireAdmin(context) {
  if (!verifyCsrfOrigin(context.request)) {
    return {
      admin: null,
      response: new Response(JSON.stringify({ error: 'Invalid request origin' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    };
  }
  const admin = await getAdminFromRequest(context);
  if (!admin) {
    return {
      admin: null,
      response: new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    };
  }
  return { admin, response: null };
}
