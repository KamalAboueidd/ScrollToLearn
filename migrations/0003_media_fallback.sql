-- Fallback media blob storage in D1 when R2 is not enabled

CREATE TABLE IF NOT EXISTS media_blobs (
  r2_key TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
