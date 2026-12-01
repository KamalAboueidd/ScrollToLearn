export const prerender = false;

export async function GET(context) {
  const bucket = context.locals?.runtime?.env?.MEDIA_BUCKET;
  if (!bucket) {
    return new Response('Media storage not configured', { status: 500 });
  }

  const rawKey = context.params.key;
  if (!rawKey) {
    return new Response('Not found', { status: 404 });
  }

  // Prevent path traversal
  const key = rawKey.replace(/\.\./g, '').replace(/^\/+/, '');
  const object = await bucket.get(key);
  if (!object) {
    return new Response('Media not found', { status: 404 });
  }

  const contentType = object.httpMetadata?.contentType || 'application/octet-stream';
  const headers = new Headers();
  headers.set('Content-Type', contentType);
  if (object.httpEtag) {
    headers.set('ETag', object.httpEtag);
  }
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');

  const body = await object.arrayBuffer();
  return new Response(body, { headers });
}
