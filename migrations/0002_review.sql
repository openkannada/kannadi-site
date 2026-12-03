-- Reader review on /review/: lines and words waiting for a Kannada reader, the readers invited to check them, and
-- their answers. Applied with `wrangler d1 migrations apply openkannada-interest --remote` before review opens.
-- IF NOT EXISTS lets the migration run again safely after the SQL was pasted into the dashboard's console.

-- Pictures shown with an item, stored once by the SHA-256 of their bytes.
CREATE TABLE IF NOT EXISTS review_media (
  sha TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('image/png', 'image/jpeg', 'image/webp')),
  data TEXT NOT NULL
);

-- 1 thing to check: what it came from, what we made of it, and how to find it again in its own repository.
CREATE TABLE IF NOT EXISTS review_items (
  id INTEGER PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  batch TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('converter', 'dictionary', 'analysis', 'llm', 'glyph')),
  position INTEGER NOT NULL,
  ref TEXT NOT NULL,
  question TEXT NOT NULL DEFAULT '',
  source_text TEXT NOT NULL DEFAULT '',
  source_lang TEXT NOT NULL DEFAULT 'kn' CHECK (source_lang IN ('kn', 'en')),
  source_link TEXT NOT NULL DEFAULT '',
  source_media TEXT REFERENCES review_media (sha),
  output_text TEXT NOT NULL DEFAULT '',
  output_media TEXT REFERENCES review_media (sha),
  extras TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS review_items_batch ON review_items (batch, position);

-- A reader, known by the SHA-256 of their invite code. The code itself is shown once, when it is made.
-- AUTOINCREMENT never reuses an id, so a cookie for a removed reader can never sign in as a newer one.
CREATE TABLE IF NOT EXISTS review_readers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  batches TEXT NOT NULL DEFAULT '',
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  seen_at TEXT
);

-- 1 answer per reader per item; a reader may change it.
CREATE TABLE IF NOT EXISTS review_answers (
  item_id INTEGER NOT NULL REFERENCES review_items (id),
  reader_id INTEGER NOT NULL REFERENCES review_readers (id),
  verdict TEXT NOT NULL CHECK (verdict IN ('accept', 'fix', 'unsure')),
  correction TEXT NOT NULL DEFAULT '',
  answered_at TEXT NOT NULL,
  PRIMARY KEY (item_id, reader_id)
);
CREATE INDEX IF NOT EXISTS review_answers_reader ON review_answers (reader_id, answered_at);
