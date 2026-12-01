import { checkRateLimit, getClientIp, sha256Hex, verifyCsrfOrigin } from '../../../lib/auth.js';
import { createComment } from '../../../lib/db.js';
import { verifyTurnstile } from '../../../lib/turnstile.js';
import { commentSubmitSchema } from '../../../lib/validation.js';
import { jsonResponse, errorResponse } from '../../../lib/utils.js';

export const prerender = false;

export async function POST(context) {
  if (!verifyCsrfOrigin(context.request)) {
    return errorResponse('Invalid request origin', 403);
  }

  const env = context.locals?.runtime?.env;
  const db = env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const ip = getClientIp(context.request);
  const ipHash = await sha256Hex(ip);

  const rate = await checkRateLimit(db, `comment:${ipHash}`, 5, 600);
  if (!rate.allowed) {
    return errorResponse('You are commenting too quickly. Please wait a few minutes.', 429);
  }

  let body;
  try {
    body = await context.request.json();
  } catch {
    return errorResponse('Invalid JSON payload', 400);
  }

  const parsed = commentSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message || 'Validation failed', 400);
  }

  // Verify Turnstile if configured
  const turnstileResult = await verifyTurnstile({
    token: parsed.data.turnstileToken,
    secretKey: env?.TURNSTILE_SECRET_KEY,
    ip,
  });
  if (!turnstileResult.success) {
    return errorResponse(turnstileResult.error || 'Spam check failed', 400);
  }

  // Verify article exists and is published
  const article = await db
    .prepare("SELECT id FROM articles WHERE id = ? AND status = 'published' LIMIT 1")
    .bind(parsed.data.articleId)
    .first();
  if (!article) {
    return errorResponse('Article not found', 404);
  }

  const comment = await createComment(db, {
    articleId: parsed.data.articleId,
    authorName: parsed.data.authorName,
    authorEmail: parsed.data.authorEmail,
    content: parsed.data.content,
    ipHash,
  });

  return jsonResponse(
    {
      comment: { id: comment.id, status: comment.status },
      message: 'Thank you. Your comment has been submitted and is awaiting moderation.',
    },
    201
  );
}
