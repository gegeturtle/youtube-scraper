import "server-only";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";

export async function authenticate(username: string, password: string) {
  const result = await db.query<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE username = $1",
    [username],
  );
  const user = result.rows[0];
  if (!user || !(await verifyPassword(password, user.password_hash))) return false;
  await createSession(user.id);
  return true;
}
