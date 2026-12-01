import { generateId, slugify, calculateReadingTime } from './utils.js';

/**
 * Helper to attach topics and tags to a list of article rows.
 */
async function enrichArticles(db, articles, includePrivateSource = false) {
  if (!articles || articles.length === 0) return [];
  const ids = articles.map((a) => a.id);
  const placeholders = ids.map(() => '?').join(',');

  const [topicsRes, tagsRes, sourcesRes] = await Promise.all([
    db
      .prepare(
        `SELECT at.article_id, t.id, t.name, t.slug, t.icon
         FROM article_topics at
         JOIN topics t ON t.id = at.topic_id
         WHERE at.article_id IN (${placeholders})
         ORDER BY t.name ASC`
      )
      .bind(...ids)
      .all(),
    db
      .prepare(
        `SELECT at.article_id, tg.id, tg.name, tg.slug
         FROM article_tags at
         JOIN tags tg ON tg.id = at.tag_id
         WHERE at.article_id IN (${placeholders})
         ORDER BY tg.name ASC`
      )
      .bind(...ids)
      .all(),
    db
      .prepare(`SELECT * FROM article_sources WHERE article_id IN (${placeholders})`)
      .bind(...ids)
      .all(),
  ]);

  const topicsByArticle = new Map();
  for (const row of topicsRes.results || []) {
    if (!topicsByArticle.has(row.article_id)) topicsByArticle.set(row.article_id, []);
    topicsByArticle.get(row.article_id).push({
      id: row.id,
      name: row.name,
      slug: row.slug,
      icon: row.icon,
    });
  }

  const tagsByArticle = new Map();
  for (const row of tagsRes.results || []) {
    if (!tagsByArticle.has(row.article_id)) tagsByArticle.set(row.article_id, []);
    tagsByArticle.get(row.article_id).push({
      id: row.id,
      name: row.name,
      slug: row.slug,
    });
  }

  const sourceByArticle = new Map();
  for (const row of sourcesRes.results || []) {
    if (!includePrivateSource && !row.is_public) continue;
    sourceByArticle.set(row.article_id, {
      platform: row.platform,
      originalUrl: row.original_url,
      originalAuthor: row.original_author,
      discoveredAt: row.discovered_at,
      notes: includePrivateSource ? row.notes : '',
      isPublic: Boolean(row.is_public),
    });
  }

  return articles.map((a) => ({
    ...a,
    topics: topicsByArticle.get(a.id) || [],
    tags: tagsByArticle.get(a.id) || [],
    source: sourceByArticle.get(a.id) || null,
  }));
}

export async function getSiteSettings(db) {
  if (!db) {
    return {
      site_name: 'Scroll to Learn',
      site_tagline: 'Things I discover. Things I learn. Things I keep.',
      site_description:
        'A personal archive of ideas, concepts, and discoveries from software engineering, AI, and technology.',
      about_intro:
        'Scroll to Learn is my personal knowledge archive where discoveries from the feed become structured technical writing.',
    };
  }
  const { results } = await db.prepare('SELECT key, value FROM site_settings').all();
  const settings = {
    site_name: 'Scroll to Learn',
    site_tagline: 'Things I discover. Things I learn. Things I keep.',
    site_description:
      'A personal archive of ideas, concepts, and discoveries from software engineering, AI, and technology.',
    about_intro: '',
  };
  for (const row of results || []) {
    settings[row.key] = row.value;
  }
  return settings;
}

export async function getPublicAuthor(db) {
  if (!db) {
    return {
      display_name: 'The Curator',
      bio: 'Documenting discoveries in software engineering, AI, and technology.',
      avatar_url: '',
    };
  }
  const admin = await db
    .prepare('SELECT display_name, bio, avatar_url FROM admins ORDER BY created_at ASC LIMIT 1')
    .first();
  return (
    admin || {
      display_name: 'The Curator',
      bio: 'Documenting discoveries in software engineering, AI, and technology.',
      avatar_url: '',
    }
  );
}

export async function getPublishedArticles(
  db,
  { limit = 12, offset = 0, search = '', topicSlug = '', sort = 'newest' } = {}
) {
  if (!db) return { articles: [], total: 0 };

  const conditions = ["a.status = 'published'"];
  const params = [];

  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    conditions.push('(a.title LIKE ? OR a.description LIKE ?)');
    params.push(q, q);
  }

  let joinTopic = '';
  if (topicSlug && topicSlug.trim()) {
    joinTopic =
      'JOIN article_topics at_filter ON at_filter.article_id = a.id JOIN topics t_filter ON t_filter.id = at_filter.topic_id';
    conditions.push('t_filter.slug = ?');
    params.push(topicSlug.trim());
  }

  const whereClause = conditions.join(' AND ');
  const orderClause =
    sort === 'oldest'
      ? 'COALESCE(a.published_at, a.created_at) ASC'
      : 'COALESCE(a.published_at, a.created_at) DESC';

  const countRow = await db
    .prepare(`SELECT COUNT(DISTINCT a.id) AS total FROM articles a ${joinTopic} WHERE ${whereClause}`)
    .bind(...params)
    .first();

  const { results } = await db
    .prepare(
      `SELECT DISTINCT a.id, a.title, a.slug, a.description, a.reading_time_minutes, a.cover_image_url, a.audio_url, a.published_at, a.created_at
       FROM articles a
       ${joinTopic}
       WHERE ${whereClause}
       ORDER BY ${orderClause}
       LIMIT ? OFFSET ?`
    )
    .bind(...params, limit, offset)
    .all();

  const enriched = await enrichArticles(db, results || [], false);
  return {
    articles: enriched,
    total: countRow?.total || 0,
  };
}

export async function getPublishedArticleBySlug(db, slug) {
  if (!db) return null;
  const article = await db
    .prepare("SELECT * FROM articles WHERE slug = ? AND status = 'published' LIMIT 1")
    .bind(slug)
    .first();
  if (!article) return null;
  const [enriched] = await enrichArticles(db, [article], false);
  return enriched;
}

export async function getRelatedArticles(db, articleId, topicIds = [], limit = 3) {
  if (!db) return [];
  let results = [];
  if (topicIds.length > 0) {
    const placeholders = topicIds.map(() => '?').join(',');
    const res = await db
      .prepare(
        `SELECT DISTINCT a.id, a.title, a.slug, a.description, a.reading_time_minutes, a.cover_image_url, a.published_at
         FROM articles a
         JOIN article_topics at ON at.article_id = a.id
         WHERE a.status = 'published' AND a.id != ? AND at.topic_id IN (${placeholders})
         ORDER BY COALESCE(a.published_at, a.created_at) DESC
         LIMIT ?`
      )
      .bind(articleId, ...topicIds, limit)
      .all();
    results = res.results || [];
  }

  if (results.length < limit) {
    const existingIds = [articleId, ...results.map((r) => r.id)];
    const placeholders = existingIds.map(() => '?').join(',');
    const res = await db
      .prepare(
        `SELECT a.id, a.title, a.slug, a.description, a.reading_time_minutes, a.cover_image_url, a.published_at
         FROM articles a
         WHERE a.status = 'published' AND a.id NOT IN (${placeholders})
         ORDER BY COALESCE(a.published_at, a.created_at) DESC
         LIMIT ?`
      )
      .bind(...existingIds, limit - results.length)
      .all();
    results = [...results, ...(res.results || [])];
  }

  return enrichArticles(db, results, false);
}

export async function getAllTopicsWithCounts(db) {
  if (!db) return [];
  const { results } = await db
    .prepare(
      `SELECT t.id, t.name, t.slug, t.description, t.icon, t.created_at,
              COUNT(CASE WHEN a.status = 'published' THEN 1 END) AS article_count
       FROM topics t
       LEFT JOIN article_topics at ON at.topic_id = t.id
       LEFT JOIN articles a ON a.id = at.article_id
       GROUP BY t.id
       ORDER BY t.name ASC`
    )
    .all();
  return results || [];
}

export async function getTopicBySlug(db, slug) {
  if (!db) return null;
  return db
    .prepare(
      `SELECT t.id, t.name, t.slug, t.description, t.icon,
              COUNT(CASE WHEN a.status = 'published' THEN 1 END) AS article_count
       FROM topics t
       LEFT JOIN article_topics at ON at.topic_id = t.id
       LEFT JOIN articles a ON a.id = at.article_id
       WHERE t.slug = ?
       GROUP BY t.id
       LIMIT 1`
    )
    .bind(slug)
    .first();
}

export async function getApprovedCommentsForArticle(db, articleId) {
  if (!db) return [];
  const { results } = await db
    .prepare(
      `SELECT id, article_id, author_name, content, created_at
       FROM comments
       WHERE article_id = ? AND status = 'approved'
       ORDER BY created_at DESC`
    )
    .bind(articleId)
    .all();
  return results || [];
}

export async function createComment(db, { articleId, authorName, authorEmail, content, ipHash }) {
  const id = generateId('cmt');
  await db
    .prepare(
      `INSERT INTO comments (id, article_id, author_name, author_email, content, status, ip_hash)
       VALUES (?, ?, ?, ?, ?, 'pending', ?)`
    )
    .bind(id, articleId, authorName, authorEmail, content, ipHash || '')
    .run();
  return { id, status: 'pending' };
}

/* ==================== ADMIN / DASHBOARD QUERIES ==================== */

export async function getDashboardStats(db) {
  const [counts, pendingComments, recentArticles] = await Promise.all([
    db
      .prepare(
        `SELECT
          COUNT(*) AS total_articles,
          SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published_articles,
          SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft_articles
         FROM articles`
      )
      .first(),
    db
      .prepare(
        `SELECT
          COUNT(*) AS total_comments,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_comments
         FROM comments`
      )
      .first(),
    db
      .prepare(
        `SELECT id, title, slug, status, updated_at, published_at, reading_time_minutes
         FROM articles
         ORDER BY updated_at DESC
         LIMIT 6`
      )
      .all(),
  ]);

  return {
    totalArticles: counts?.total_articles || 0,
    publishedArticles: counts?.published_articles || 0,
    draftArticles: counts?.draft_articles || 0,
    totalComments: pendingComments?.total_comments || 0,
    pendingComments: pendingComments?.pending_comments || 0,
    recentArticles: recentArticles.results || [],
  };
}

export async function getAllArticlesAdmin(db, { status = 'all', search = '' } = {}) {
  const conditions = [];
  const params = [];
  if (status === 'published' || status === 'draft') {
    conditions.push('status = ?');
    params.push(status);
  }
  if (search && search.trim()) {
    conditions.push('(title LIKE ? OR slug LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { results } = await db
    .prepare(`SELECT * FROM articles ${where} ORDER BY updated_at DESC`)
    .bind(...params)
    .all();

  return enrichArticles(db, results || [], true);
}

export async function getArticleByIdAdmin(db, id) {
  const article = await db.prepare('SELECT * FROM articles WHERE id = ? LIMIT 1').bind(id).first();
  if (!article) return null;
  const [enriched] = await enrichArticles(db, [article], true);
  return enriched;
}

export async function saveArticleAdmin(db, data, existingId = null) {
  const id = existingId || generateId('art');
  const now = new Date().toISOString();
  const contentJsonString = JSON.stringify(data.contentJson);
  const readingTime = calculateReadingTime(data.contentJson);

  let publishedAt = data.publishedAt || null;
  if (data.status === 'published' && !publishedAt) {
    publishedAt = now;
  }

  if (existingId) {
    await db
      .prepare(
        `UPDATE articles
         SET title = ?, slug = ?, description = ?, content_json = ?, reading_time_minutes = ?,
             status = ?, cover_image_url = ?, audio_url = ?, audio_duration_seconds = ?,
             published_at = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        data.title,
        data.slug,
        data.description || '',
        contentJsonString,
        readingTime,
        data.status,
        data.coverImageUrl || '',
        data.audioUrl || '',
        data.audioDurationSeconds || 0,
        publishedAt,
        now,
        id
      )
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO articles (
           id, title, slug, description, content_json, reading_time_minutes,
           status, cover_image_url, audio_url, audio_duration_seconds, published_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        data.title,
        data.slug,
        data.description || '',
        contentJsonString,
        readingTime,
        data.status,
        data.coverImageUrl || '',
        data.audioUrl || '',
        data.audioDurationSeconds || 0,
        publishedAt,
        now,
        now
      )
      .run();
  }

  // Sync topics
  await db.prepare('DELETE FROM article_topics WHERE article_id = ?').bind(id).run();
  for (const topicId of data.topicIds || []) {
    await db
      .prepare('INSERT OR IGNORE INTO article_topics (article_id, topic_id) VALUES (?, ?)')
      .bind(id, topicId)
      .run();
  }

  // Sync tags
  await db.prepare('DELETE FROM article_tags WHERE article_id = ?').bind(id).run();
  for (const rawTag of data.tags || []) {
    const tagName = rawTag.trim();
    if (!tagName) continue;
    const tagSlug = slugify(tagName);
    let tagRow = await db.prepare('SELECT id FROM tags WHERE slug = ?').bind(tagSlug).first();
    if (!tagRow) {
      const tagId = generateId('tag');
      await db
        .prepare('INSERT OR IGNORE INTO tags (id, name, slug) VALUES (?, ?, ?)')
        .bind(tagId, tagName, tagSlug)
        .run();
      tagRow = await db.prepare('SELECT id FROM tags WHERE slug = ?').bind(tagSlug).first();
    }
    if (tagRow) {
      await db
        .prepare('INSERT OR IGNORE INTO article_tags (article_id, tag_id) VALUES (?, ?)')
        .bind(id, tagRow.id)
        .run();
    }
  }

  // Sync source metadata
  if (data.source) {
    const sourceId = generateId('src');
    await db
      .prepare(
        `INSERT INTO article_sources (id, article_id, platform, original_url, original_author, discovered_at, notes, is_public)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(article_id) DO UPDATE SET
           platform = excluded.platform,
           original_url = excluded.original_url,
           original_author = excluded.original_author,
           discovered_at = excluded.discovered_at,
           notes = excluded.notes,
           is_public = excluded.is_public`
      )
      .bind(
        sourceId,
        id,
        data.source.platform || 'Other',
        data.source.originalUrl || '',
        data.source.originalAuthor || '',
        data.source.discoveredAt || '',
        data.source.notes || '',
        data.source.isPublic ? 1 : 0
      )
      .run();
  }

  return getArticleByIdAdmin(db, id);
}

export async function deleteArticleAdmin(db, id) {
  await db.prepare('DELETE FROM articles WHERE id = ?').bind(id).run();
}

export async function getCommentsAdmin(db, status = 'all') {
  const where = status !== 'all' ? 'WHERE c.status = ?' : '';
  const stmt = db.prepare(
    `SELECT c.*, a.title AS article_title, a.slug AS article_slug
     FROM comments c
     JOIN articles a ON a.id = c.article_id
     ${where}
     ORDER BY c.created_at DESC`
  );
  const { results } = status !== 'all' ? await stmt.bind(status).all() : await stmt.all();
  return results || [];
}

export async function moderateCommentAdmin(db, id, status) {
  await db.prepare('UPDATE comments SET status = ? WHERE id = ?').bind(status, id).run();
}

export async function deleteCommentAdmin(db, id) {
  await db.prepare('DELETE FROM comments WHERE id = ?').bind(id).run();
}

export async function getMediaListAdmin(db, mediaType = 'all') {
  const where = mediaType === 'image' || mediaType === 'audio' ? 'WHERE media_type = ?' : '';
  const stmt = db.prepare(`SELECT * FROM media ${where} ORDER BY created_at DESC`);
  const { results } =
    mediaType === 'image' || mediaType === 'audio' ? await stmt.bind(mediaType).all() : await stmt.all();
  return results || [];
}

export async function createMediaRecord(db, record) {
  const id = generateId('med');
  await db
    .prepare(
      `INSERT INTO media (id, filename, r2_key, url, mime_type, size_bytes, media_type, alt_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      record.filename,
      record.r2Key,
      record.url,
      record.mimeType,
      record.sizeBytes,
      record.mediaType,
      record.altText || ''
    )
    .run();
  return db.prepare('SELECT * FROM media WHERE id = ?').bind(id).first();
}

export async function deleteMediaRecord(db, id) {
  const existing = await db.prepare('SELECT * FROM media WHERE id = ?').bind(id).first();
  if (!existing) return null;
  await db.prepare('DELETE FROM media WHERE id = ?').bind(id).run();
  return existing;
}
