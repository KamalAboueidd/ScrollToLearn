import { deleteSessionByRequest, clearSessionCookie, verifyCsrfOrigin } from '../../../lib/auth.js';
import { jsonResponse, errorResponse } from '../../../lib/utils.js';

export const prerender = false;

export async function POST(context) {
  if (!verifyCsrfOrigin(context.request)) {
    return errorResponse('Invalid request origin', 403);
  }
  await deleteSessionByRequest(context);
  return jsonResponse(
    { ok: true },
    200,
    { 'Set-Cookie': clearSessionCookie(context.request.url) }
  );
}
