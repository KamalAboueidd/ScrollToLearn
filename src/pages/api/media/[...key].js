export const prerender = false;

export async function GET(context) {
  const env = context.locals?.runtime?.env;
  const bucket = env?.MEDIA_BUCKET;
  const db = env?.DB;
  if (!bucket && !db) {
    return new Response('Media storage not configured', { status: 500 });
  }

  const rawKey = context.params.key;
  if (!rawKey) {
    return new Response('Not found', { status: 404 });
  }

  // Prevent path traversal
  const key = rawKey.replace(/\.\./g, '').replace(/^\/+/, '');

  if (bucket) {
    const object = await bucket.get(key);
    if (object) {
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
  }

  if (db) {
    const row = await db
      .prepare('SELECT content_type, data_base64 FROM media_blobs WHERE r2_key = ? LIMIT 1')
      .bind(key)
      .first();
    if (row) {
      const binary = atob(row.data_base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Response(bytes, {
        headers: {
          'Content-Type': row.content_type || 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }
  }

  return new Response('Media not found', { status: 404 });
}
