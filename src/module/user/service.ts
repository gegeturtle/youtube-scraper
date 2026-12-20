import "server-only";
import { findUserByUsername, finishLogin, reserveLoginAttempt } from "./repository";
import { hashPassword, passwordHashVersion, verifyPassword } from "@/lib/password";
import { createSession } from "./session";
import { loginSchema } from "./schema";

const dummyPasswordHash = `${passwordHashVersion}:${"0".repeat(32)}:${"0".repeat(128)}`;

export async function authenticateUser(input: unknown) {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return false;
  const user = await findUserByUsername(parsed.data.username);
  // A single bucket for unknown users keeps the limiter table bounded.
  const accountKey = user ? `user:${user.id}` : "unknown";
  if (!await reserveLoginAttempt(accountKey)) return false;
  const matches = await verifyPassword(parsed.data.password, user?.password_hash ?? dummyPasswordHash);
  if (!user || !matches) return false;
  const replacement = user.password_hash.startsWith("scrypt:") ? await hashPassword(parsed.data.password) : null;
  await finishLogin(accountKey, user.id, user.password_hash, replacement);
  await createSession(user.id);
  return true;
}
