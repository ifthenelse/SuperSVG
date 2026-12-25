const FREE_CREDITS = 3;

export const BALANCE = "(SELECT COALESCE(SUM(amount), 0) FROM credit_entries WHERE user_id = ?1)";

export const balance = (userId: string, env: Env) => env.DB.prepare(`SELECT ${BALANCE} AS balance`).bind(userId).first<number>("balance");

// These return statements for a D1 batch, which is one transaction: a credit moves together with the change that causes it.

export const grantFreeCredits = (email: string, env: Env) =>
  env.DB.prepare(
    `INSERT INTO credit_entries (user_id, kind, amount, created_at) SELECT id, 'free', ?, ? FROM users WHERE email = ?
     ON CONFLICT (user_id) WHERE kind = 'free' DO NOTHING`,
  ).bind(FREE_CREDITS, new Date().toISOString(), email);

// Does nothing when the job was not created.
export const reserveCredit = (jobId: string, env: Env) =>
  env.DB.prepare(
    "INSERT INTO credit_entries (user_id, kind, amount, job_id, created_at) SELECT user_id, 'reserved', -1, id, ? FROM jobs WHERE id = ?",
  ).bind(new Date().toISOString(), jobId);

// Does nothing unless the job failed, and works once per job.
export const releaseCredit = (jobId: string, env: Env) =>
  env.DB.prepare(
    `INSERT INTO credit_entries (user_id, kind, amount, job_id, created_at)
     SELECT entry.user_id, 'released', -entry.amount, entry.job_id, ? FROM credit_entries entry JOIN jobs ON jobs.id = entry.job_id
     WHERE entry.job_id = ? AND entry.kind = 'reserved' AND jobs.state = 'failed'
     ON CONFLICT (job_id, kind) DO NOTHING`,
  ).bind(new Date().toISOString(), jobId);
