-- All times in these tables are Unix milliseconds. The existing receipt queue uses seconds.
CREATE TABLE waitlist_requests (
  email TEXT PRIMARY KEY COLLATE NOCASE CHECK (length(email) BETWEEN 5 AND 254),
  requested_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  digest TEXT UNIQUE CHECK (length(digest) = 64),
  delivery TEXT NOT NULL DEFAULT 'queued' CHECK (delivery IN ('queued', 'sending', 'sent', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
  due_at INTEGER
) STRICT;
CREATE INDEX waitlist_requests_due ON waitlist_requests(due_at) WHERE due_at IS NOT NULL;
CREATE INDEX waitlist_requests_retention ON waitlist_requests(requested_at);

CREATE TABLE waitlist_resends (
  email TEXT COLLATE NOCASE REFERENCES waitlist_requests(email) ON DELETE CASCADE,
  requested_at INTEGER NOT NULL,
  PRIMARY KEY (email, requested_at)
) STRICT;

-- Only an accepted replacement updates requested_at. A request past retention starts fresh.
CREATE TRIGGER waitlist_record_resend AFTER UPDATE OF requested_at ON waitlist_requests
BEGIN
  DELETE FROM waitlist_resends WHERE email = NEW.email AND requested_at <= NEW.requested_at - 86400000;
  INSERT INTO waitlist_resends (email, requested_at)
    SELECT NEW.email, NEW.requested_at WHERE OLD.requested_at > NEW.requested_at - 604800000;
END;

-- This digest can only report an already-used link, never authorize another registration.
CREATE TABLE waitlist_verified (
  digest TEXT PRIMARY KEY CHECK (length(digest) = 64),
  email TEXT NOT NULL UNIQUE COLLATE NOCASE REFERENCES waitlist(email) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX waitlist_verified_expiry ON waitlist_verified(expires_at);

-- Consume the request and its resend history in the same statement as the membership insert.
CREATE TRIGGER waitlist_consume_request AFTER INSERT ON waitlist
BEGIN
  INSERT INTO waitlist_verified (digest, email, expires_at)
    SELECT digest, email, expires_at FROM waitlist_requests WHERE email = NEW.email AND digest IS NOT NULL;
  DELETE FROM waitlist_requests WHERE email = NEW.email;
END;
