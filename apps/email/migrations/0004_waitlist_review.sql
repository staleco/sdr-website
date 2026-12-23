-- The message is an invitation to join the list, never a grant of access.
ALTER TABLE waitlist_requests ADD COLUMN message TEXT NOT NULL DEFAULT 'signup'
  CHECK (message IN ('signup', 'add', 'invite'));
ALTER TABLE waitlist ADD COLUMN accepted_invitation INTEGER NOT NULL DEFAULT 0
  CHECK (accepted_invitation IN (0, 1));

-- A new id on confirmation or re-registration prevents stale administrative
-- actions from removing a different registration. Deletion follows the owner.
CREATE TABLE waitlist_review (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member TEXT UNIQUE COLLATE NOCASE REFERENCES waitlist(email) ON DELETE CASCADE,
  request TEXT UNIQUE COLLATE NOCASE REFERENCES waitlist_requests(email) ON DELETE CASCADE,
  CHECK ((member IS NULL) <> (request IS NULL))
) STRICT;
INSERT INTO waitlist_review (member) SELECT email FROM waitlist ORDER BY registered_at, rowid;
INSERT INTO waitlist_review (request) SELECT email FROM waitlist_requests ORDER BY requested_at, rowid;

CREATE TRIGGER waitlist_review_member AFTER INSERT ON waitlist
BEGIN
  INSERT INTO waitlist_review (member) VALUES (NEW.email);
END;
CREATE TRIGGER waitlist_review_request AFTER INSERT ON waitlist_requests
BEGIN
  INSERT INTO waitlist_review (request) VALUES (NEW.email);
END;

-- Only successful writes are audited. No addresses, tokens or search terms.
CREATE TABLE waitlist_admin_events (
  actor TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('add', 'invite', 'resend', 'remove')),
  target INTEGER NOT NULL,
  occurred_at INTEGER NOT NULL
) STRICT;
CREATE INDEX waitlist_actor_time ON waitlist_admin_events(actor, occurred_at);
CREATE INDEX waitlist_event_time ON waitlist_admin_events(occurred_at);

-- SQLite and D1 both execute this command and its audit record as one statement.
-- The input row is transient, including for rejected commands.
CREATE TABLE waitlist_commands (
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  email TEXT NOT NULL,
  target INTEGER NOT NULL,
  issued_at INTEGER NOT NULL,
  result TEXT NOT NULL CHECK (result IN ('ok', 'conflict', 'limited'))
) STRICT;
CREATE TRIGGER waitlist_apply_command AFTER INSERT ON waitlist_commands
WHEN NEW.result = 'ok'
BEGIN
  INSERT INTO waitlist_requests (email, requested_at, expires_at, due_at, message)
    SELECT NEW.email, NEW.issued_at, NEW.issued_at + 86400000, NEW.issued_at, NEW.action
    WHERE NEW.action IN ('add', 'invite');

  UPDATE waitlist_requests SET requested_at = NEW.issued_at, expires_at = NEW.issued_at + 86400000,
    due_at = NEW.issued_at, delivery = 'queued', attempts = 0, digest = NULL
    WHERE NEW.action = 'resend' AND email = NEW.email;

  INSERT INTO waitlist_admin_events (actor, action, target, occurred_at)
    VALUES (NEW.actor, NEW.action, coalesce(nullif(NEW.target, 0),
      (SELECT id FROM waitlist_review WHERE request = NEW.email)), NEW.issued_at);

  DELETE FROM waitlist_requests WHERE NEW.action = 'remove' AND email = NEW.email;
  DELETE FROM waitlist WHERE NEW.action = 'remove' AND email = NEW.email;
END;
CREATE TRIGGER waitlist_clear_command AFTER INSERT ON waitlist_commands
BEGIN
  DELETE FROM waitlist_commands WHERE rowid = NEW.rowid;
END;
