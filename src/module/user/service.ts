import "server-only";
import { findUserByUsername } from "./repository";
import { verifyPassword } from "@/lib/password";
import { createSession } from "./session";
import { loginSchema } from "./schema";

export async function authenticateUser(input: unknown) {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return false;
  const user = await findUserByUsername(parsed.data.username);
  if (!user || !(await verifyPassword(parsed.data.password, user.password_hash))) return false;
  await createSession(user.id);
  return true;
}
