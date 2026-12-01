import { getAdminFromRequest } from '../../../lib/auth.js';
import { jsonResponse, errorResponse } from '../../../lib/utils.js';

export const prerender = false;

export async function GET(context) {
  const admin = await getAdminFromRequest(context);
  if (!admin) {
    return errorResponse('Unauthorized', 401);
  }
  return jsonResponse({
    admin: {
      id: admin.id,
      email: admin.email,
      username: admin.username,
      displayName: admin.display_name,
      bio: admin.bio,
    },
  });
}
