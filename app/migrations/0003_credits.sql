-- One row per change, never edited: a user's balance is the sum of their amounts.
-- A reserved credit is spent once its job succeeds; any other end adds a 'released' row.
CREATE TABLE credit_entries (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id),
  kind TEXT NOT NULL, -- free, reserved, released
  amount INTEGER NOT NULL,
  job_id TEXT, -- no foreign key, so that the entry can outlive a deleted job
  created_at TEXT NOT NULL
);
CREATE INDEX credit_entries_user ON credit_entries (user_id);
CREATE UNIQUE INDEX credit_entries_free_once ON credit_entries (user_id) WHERE kind = 'free';
CREATE UNIQUE INDEX credit_entries_job_once ON credit_entries (job_id, kind);

ALTER TABLE jobs ADD COLUMN idempotency_key TEXT;
CREATE UNIQUE INDEX jobs_idempotency_key ON jobs (user_id, idempotency_key);
