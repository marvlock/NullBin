-- Timestamps are Unix milliseconds. expires_at NULL means the paste never expires.
CREATE TABLE pastes (
  id TEXT PRIMARY KEY,
  title TEXT, -- plaintext; only set on pastes imported from MongoDB
  content TEXT NOT NULL, -- base64 AES-GCM ciphertext
  language TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  iv TEXT NOT NULL,
  salt TEXT,
  password_protected INTEGER NOT NULL DEFAULT 0,
  view_count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX pastes_expires_at ON pastes (expires_at) WHERE expires_at IS NOT NULL;
