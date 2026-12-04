-- Saved Sketches table for Sketchpad persistence

CREATE TABLE IF NOT EXISTS sketches (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  elements_json TEXT NOT NULL DEFAULT '[]',
  thumbnail_data_url TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sketches_updated ON sketches(updated_at DESC);
