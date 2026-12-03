-- Reader review: items a newer import no longer has, and a per-reader counter for the answers-a-minute limit.

-- When an item was retired; the queue, progress, pictures and export leave retired items out. NULL while it is live.
ALTER TABLE review_items ADD COLUMN retired_at TEXT;

-- The start of the reader's current 1-minute window and how many saves it has had, updated in 1 statement.
ALTER TABLE review_readers ADD COLUMN rate_start TEXT;
ALTER TABLE review_readers ADD COLUMN rate_count INTEGER NOT NULL DEFAULT 0;
