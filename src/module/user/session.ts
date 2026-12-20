import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/lib/db";
import { userSchema } from "./schema";

const SESSION_SECONDS = 30 * 24 * 60 * 60;
const secure = process.env.NODE_ENV === "production";
const sessionCookie = secure ? "__Host-devdigest_session_v2" : "devdigest_session_v2";
const cookieOptions = { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };

function tokenHash(token?: string) {
  return token && /^[A-Za-z0-9_-]{43}$/.test(token)
    ? createHash("sha256").update(token).digest("hex")
    : null;
}

function clearLegacyCookies(jar: Awaited<ReturnType<typeof cookies>>) {
  jar.set("devdigest_session", "", { ...cookieOptions, maxAge: 0 });
  jar.set("devdigest_refresh", "", { ...cookieOptions, path: "/api/auth", maxAge: 0 });
}

export async function createSession(userId: number) {
  const jar = await cookies();
  const previousHash = tokenHash(jar.get(sessionCookie)?.value);
  const token = randomBytes(32).toString("base64url");

  await db.query(
    `WITH removed AS (
       DELETE FROM user_sessions WHERE token_hash = $3 OR expires_at <= NOW()
     )
     INSERT INTO user_sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, NOW() + make_interval(secs => $4::int))`,
    [tokenHash(token), userId, previousHash, SESSION_SECONDS],
  );

  clearLegacyCookies(jar);
  jar.set(sessionCookie, token, { ...cookieOptions, maxAge: SESSION_SECONDS });
}

export const getSessionUsername = cache(async () => {
  const hash = tokenHash((await cookies()).get(sessionCookie)?.value);
  if (!hash) return null;

  const { rows } = await db.query(
    `SELECT u.id, u.username
     FROM user_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [hash],
  );
  const user = userSchema.safeParse(rows[0]);
  return user.success ? user.data : null;
});

export async function getSessionUserId() {
  return (await getSessionUsername())?.id ?? null;
}

export async function destroySession() {
  const jar = await cookies();
  const hash = tokenHash(jar.get(sessionCookie)?.value);
  if (hash) await db.query("DELETE FROM user_sessions WHERE token_hash = $1", [hash]);
  jar.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
  clearLegacyCookies(jar);
}
