-- Buyer <-> studio chat. One thread per verified email address.
-- checkout/lib/chat.mjs creates these idempotently on first use, so a preview database needs no manual step.
CREATE TABLE IF NOT EXISTS chat_threads (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  created_at INTEGER NOT NULL,
  last_message_at INTEGER,
  last_sender TEXT,
  unread_for_owner INTEGER NOT NULL DEFAULT 0,
  unread_for_buyer INTEGER NOT NULL DEFAULT 0,
  buyer_messages INTEGER NOT NULL DEFAULT 0,
  blocked INTEGER NOT NULL DEFAULT 0,
  owner_alert_at INTEGER
);
CREATE TABLE IF NOT EXISTS chat_messages (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  thread_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  sender TEXT NOT NULL CHECK(sender IN('buyer','owner')),
  body TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_messages_thread ON chat_messages(thread_id, seq);
CREATE TABLE IF NOT EXISTS chat_codes (
  email_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS chat_sessions (
  token_hash TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0
);
-- Shared fixed-window counters (already present once the checkout migration 0003 has run).
CREATE TABLE IF NOT EXISTS request_limits (key_hash TEXT PRIMARY KEY, window_start INTEGER NOT NULL, hits INTEGER NOT NULL CHECK(hits>0), expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS request_limits_expiry ON request_limits(expires_at);
