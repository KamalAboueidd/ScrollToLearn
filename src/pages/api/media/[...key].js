export const prerender = false;

function buildMediaResponse(bytes, contentType, rangeHeader, etag = null) {
  const totalLength = bytes.byteLength;
  const headers = new Headers();
  headers.set('Content-Type', contentType || 'application/octet-stream');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  if (etag) headers.set('ETag', etag);

  if (rangeHeader && rangeHeader.startsWith('bytes=')) {
    const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
    const start = startStr ? parseInt(startStr, 10) : 0;
    const end = endStr ? Math.min(totalLength - 1, parseInt(endStr, 10)) : totalLength - 1;

    if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end && start < totalLength) {
      const slice = bytes.slice(start, end + 1);
      headers.set('Content-Range', `bytes ${start}-${end}/${totalLength}`);
      headers.set('Content-Length', String(slice.byteLength));
      return new Response(slice, { status: 206, headers });
    }
  }

  headers.set('Content-Length', String(totalLength));
  return new Response(bytes, { status: 200, headers });
}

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

  const key = rawKey.replace(/\.\./g, '').replace(/^\/+/, '');
  const rangeHeader = context.request.headers.get('range');

  if (bucket) {
    const object = await bucket.get(key);
    if (object) {
      const contentType = object.httpMetadata?.contentType || 'application/octet-stream';
      const buffer = await object.arrayBuffer();
      return buildMediaResponse(new Uint8Array(buffer), contentType, rangeHeader, object.httpEtag);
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
      return buildMediaResponse(bytes, row.content_type, rangeHeader);
    }
  }

  return new Response('Media not found', { status: 404 });
}
