CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  upload_id TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued', 'running', 'succeeded', 'failed', 'canceled', 'expired')),
  gpu_job_id TEXT,
  error TEXT,
  created_at TEXT NOT NULL
);
