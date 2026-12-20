import "server-only";
import { db } from "@/lib/db";

export async function findUserByUsername(username: string) {
  const result = await db.query<{ id: number; username: string; password_hash: string }>(
    "SELECT id, username, password_hash FROM users WHERE username = $1",
    [username],
  );
  return result.rows[0] ?? null;
}

export async function reserveLoginAttempt(accountKey: string) {
  const { rowCount } = await db.query(
    `INSERT INTO login_attempt_windows (account_key) VALUES ($1)
     ON CONFLICT (account_key) DO UPDATE SET
       attempts = CASE WHEN login_attempt_windows.started_at <= NOW() - INTERVAL '15 minutes'
         THEN 1 ELSE login_attempt_windows.attempts + 1 END,
       started_at = CASE WHEN login_attempt_windows.started_at <= NOW() - INTERVAL '15 minutes'
         THEN NOW() ELSE login_attempt_windows.started_at END
     WHERE login_attempt_windows.attempts < 8
        OR login_attempt_windows.started_at <= NOW() - INTERVAL '15 minutes'`,
    [accountKey],
  );
  return rowCount === 1;
}

export async function finishLogin(accountKey: string, userId: number, previousHash: string, replacementHash: string | null) {
  await db.query(
    `WITH password_upgrade AS (
       UPDATE users SET password_hash = $4
       WHERE id = $2 AND password_hash = $3 AND $4::text IS NOT NULL
     )
     DELETE FROM login_attempt_windows WHERE account_key = $1`,
    [accountKey, userId, previousHash, replacementHash],
  );
}
