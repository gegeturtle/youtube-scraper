import "server-only";
import { db } from "@/lib/db";
import { userSchema, type User } from "./schema";

export async function findUserByUsername(username: string) {
  const result = await db.query<{ id: number; username: string; password_hash: string }>(
    "SELECT id, username, password_hash FROM users WHERE username = $1",
    [username],
  );
  return result.rows[0] ?? null;
}

export async function findUserById(id: number): Promise<User | null> {
  const result = await db.query<{ id: number; username: string }>(
    "SELECT id, username FROM users WHERE id = $1",
    [id],
  );
  const parsed = userSchema.safeParse(result.rows[0]);
  return parsed.success ? parsed.data : null;
}
