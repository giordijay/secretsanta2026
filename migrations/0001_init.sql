-- Secret Santa 2026: schema iniziale

CREATE TABLE participants (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  gift_to       TEXT REFERENCES participants(id)
);

CREATE TABLE wishes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id   TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  text       TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 200),
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_wishes_owner ON wishes(owner_id);

CREATE TABLE sessions (
  token          TEXT PRIMARY KEY,
  participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  expires_at     INTEGER NOT NULL
);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);
