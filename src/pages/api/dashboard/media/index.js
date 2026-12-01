import { requireAdmin } from '../../../../lib/auth.js';
import { getMediaListAdmin, createMediaRecord } from '../../../../lib/db.js';
import { jsonResponse, errorResponse } from '../../../../lib/utils.js';

export const prerender = false;

const ALLOWED_IMAGE_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

const ALLOWED_AUDIO_TYPES = new Map([
  ['audio/webm', 'webm'],
  ['audio/mp4', 'm4a'],
  ['audio/mpeg', 'mp3'],
  ['audio/ogg', 'ogg'],
  ['audio/wav', 'wav'],
  ['audio/x-wav', 'wav'],
  ['audio/aac', 'aac'],
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25MB

export async function GET(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const db = context.locals?.runtime?.env?.DB;
  if (!db) return errorResponse('Database binding not configured', 500);

  const url = new URL(context.request.url);
  const type = url.searchParams.get('type') || 'all';
  const media = await getMediaListAdmin(db, type);
  return jsonResponse({ media });
}

export async function POST(context) {
  const { response } = await requireAdmin(context);
  if (response) return response;

  const env = context.locals?.runtime?.env;
  const db = env?.DB;
  const bucket = env?.MEDIA_BUCKET;
  if (!db) {
    return errorResponse('Database binding (DB) not configured', 500);
  }

  let formData;
  try {
    formData = await context.request.formData();
  } catch {
    return errorResponse('Invalid multipart form data', 400);
  }

  const file = formData.get('file');
  const altText = String(formData.get('altText') || '').slice(0, 300);

  if (!file || typeof file === 'string') {
    return errorResponse('No file provided', 400);
  }

  // Strip codec suffix e.g. audio/webm;codecs=opus -> audio/webm
  const baseMime = (file.type || '').split(';')[0].trim().toLowerCase();

  let mediaType = null;
  let ext = null;
  let maxSize = 0;

  if (ALLOWED_IMAGE_TYPES.has(baseMime)) {
    mediaType = 'image';
    ext = ALLOWED_IMAGE_TYPES.get(baseMime);
    maxSize = MAX_IMAGE_BYTES;
  } else if (ALLOWED_AUDIO_TYPES.has(baseMime)) {
    mediaType = 'audio';
    ext = ALLOWED_AUDIO_TYPES.get(baseMime);
    maxSize = MAX_AUDIO_BYTES;
  } else {
    return errorResponse(
      `Unsupported file type (${baseMime || 'unknown'}). Allowed: JPG, PNG, WebP, GIF, WebM, MP3, M4A, OGG, WAV.`,
      400
    );
  }

  if (file.size <= 0 || file.size > maxSize) {
    const limitMb = Math.round(maxSize / (1024 * 1024));
    return errorResponse(`File size must be between 1 byte and ${limitMb} MB.`, 400);
  }

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const uuid = crypto.randomUUID();
  const folder = mediaType === 'image' ? 'images' : 'audio';
  const r2Key = `${folder}/${year}/${month}/${uuid}.${ext}`;

  const buffer = await file.arrayBuffer();
  if (bucket) {
    await bucket.put(r2Key, buffer, {
      httpMetadata: {
        contentType: baseMime,
      },
    });
  } else {
    // D1 fallback when R2 is not enabled
    if (file.size > 1500 * 1024) {
      return errorResponse('Without R2 enabled, max file size is 1.5 MB.', 400);
    }
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    const dataBase64 = btoa(binary);
    await db
      .prepare('INSERT INTO media_blobs (r2_key, content_type, data_base64) VALUES (?, ?, ?)')
      .bind(r2Key, baseMime, dataBase64)
      .run();
  }

  const url = `/api/media/${r2Key}`;
  const safeFilename = (file.name || `${mediaType}.${ext}`).replace(/[^\w.\- ]+/g, '').slice(0, 120);

  const record = await createMediaRecord(db, {
    filename: safeFilename || `${mediaType}.${ext}`,
    r2Key,
    url,
    mimeType: baseMime,
    sizeBytes: file.size,
    mediaType,
    altText,
  });

  return jsonResponse({ media: record }, 201);
}
