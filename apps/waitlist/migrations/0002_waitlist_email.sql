-- Only new inserts enqueue a receipt. Never backfill mail for existing members.
ALTER TABLE waitlist ADD COLUMN confirmation TEXT NOT NULL DEFAULT 'legacy'
  CHECK (confirmation IN ('legacy', 'queued', 'sending', 'sent', 'failed'));
ALTER TABLE waitlist ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3);
ALTER TABLE waitlist ADD COLUMN due_at INTEGER;
ALTER TABLE waitlist ADD COLUMN claim TEXT;
ALTER TABLE waitlist ADD COLUMN sent_at INTEGER;
CREATE INDEX waitlist_due ON waitlist(due_at) WHERE due_at IS NOT NULL;
CREATE UNIQUE INDEX waitlist_claim ON waitlist(claim) WHERE claim IS NOT NULL;

-- A timed-out delivery may still arrive. Keep every issued link valid until removal.
CREATE TABLE waitlist_links (
  digest TEXT PRIMARY KEY CHECK (length(digest) = 64),
  email TEXT NOT NULL COLLATE NOCASE REFERENCES waitlist(email) ON DELETE CASCADE
) STRICT;
CREATE INDEX waitlist_links_member ON waitlist_links(email);
