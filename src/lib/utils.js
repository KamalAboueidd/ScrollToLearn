/**
 * Shared utility helpers for Scroll to Learn.
 */

export function generateId(prefix = '') {
  const uuid = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return prefix ? `${prefix}_${uuid}` : uuid;
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled';
}

/**
 * Extract plain text from a Tiptap JSON document for reading time & search.
 */
export function extractTextFromTiptap(node) {
  if (!node || typeof node !== 'object') return '';
  let text = '';
  if (typeof node.text === 'string') {
    text += node.text + ' ';
  }
  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      text += extractTextFromTiptap(child);
    }
  }
  return text;
}

/**
 * Calculate estimated reading time in minutes (minimum 1).
 */
export function calculateReadingTime(contentJson) {
  let parsed = contentJson;
  if (typeof contentJson === 'string') {
    try {
      parsed = JSON.parse(contentJson);
    } catch {
      return 1;
    }
  }
  const text = extractTextFromTiptap(parsed).trim();
  if (!text) return 1;
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function formatDate(isoString, options = {}) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options,
  });
}

export function isSafeUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return ['http:', 'https:', 'mailto:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
  });
}

export function errorResponse(message, status = 400, details = undefined) {
  const body = { error: message };
  if (details !== undefined) body.details = details;
  return jsonResponse(body, status);
}
