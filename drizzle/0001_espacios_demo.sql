CREATE TABLE IF NOT EXISTS warehouse_sessions (
  session_key TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK (revision >= 0),
  payload TEXT NOT NULL
);
