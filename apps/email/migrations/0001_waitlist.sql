CREATE TABLE waitlist (
  email TEXT NOT NULL PRIMARY KEY COLLATE NOCASE CHECK (length(email) BETWEEN 5 AND 254),
  registered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'invited'))
) STRICT;
