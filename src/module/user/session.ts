import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createHmac, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { findUserById } from "./repository";
import { db } from "@/lib/db";

const ACCESS_SECONDS = 60 * 15;
const REFRESH_SECONDS = 60 * 60 * 24 * 30;
const ACCESS_COOKIE = "devdigest_session";
const REFRESH_COOKIE = "devdigest_refresh";

function sign(value: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return createHmac("sha256", secret).update(value).digest("base64url");
}

function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge };
}

async function issueRefreshToken(userId: number) {
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + REFRESH_SECONDS * 1000);
  await db.query("INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)", [userId, tokenHash, expiresAt]);
  return rawToken;
}

function accessToken(userId: number) {
  const expires = Math.floor(Date.now() / 1000) + ACCESS_SECONDS;
  const payload = `${userId}.${expires}`;
  return `${payload}.${sign(payload)}`;
}

export async function createSession(userId: number) {
  const jar = await cookies();
  const refresh = await issueRefreshToken(userId);
  jar.set(ACCESS_COOKIE, accessToken(userId), cookieOptions(ACCESS_SECONDS));
  jar.set(REFRESH_COOKIE, refresh, { ...cookieOptions(REFRESH_SECONDS), path: "/api/auth" });
}

export async function getSessionUserId() {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  const [userIdText, expiryText, signature, ...extra] = token.split(".");
  if (!userIdText || !expiryText || !signature || extra.length) return null;
  const payload = `${userIdText}.${expiryText}`;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  const userId = Number(userIdText);
  const expiry = Number(expiryText);
  await connection();
  return Number.isSafeInteger(userId) && userId > 0 && expiry > Date.now() / 1000 ? userId : null;
}

export async function destroySession() {
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    const hash = createHash("sha256").update(refreshToken).digest("hex");
    await db.query("UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL", [hash]);
  }
  jar.delete(ACCESS_COOKIE);
  jar.set(REFRESH_COOKIE, "", { ...cookieOptions(0), path: "/api/auth" });
}

export async function rotateRefreshToken(rawToken?: string) {
  if (!rawToken) return null;
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ id: number; user_id: number }>(
      "SELECT id, user_id FROM refresh_tokens WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW() FOR UPDATE",
      [tokenHash],
    );
    const token = result.rows[0];
    if (!token) { await client.query("ROLLBACK"); return null; }
    await client.query("UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1", [token.id]);
    const replacement = randomBytes(32).toString("base64url");
    const replacementHash = createHash("sha256").update(replacement).digest("hex");
    await client.query("INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')", [token.user_id, replacementHash]);
    await client.query("COMMIT");
    return { userId: token.user_id, refreshToken: replacement };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function refreshSession(rawToken: string) {
  const rotated = await rotateRefreshToken(rawToken);
  if (!rotated) return false;
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, accessToken(rotated.userId), cookieOptions(ACCESS_SECONDS));
  jar.set(REFRESH_COOKIE, rotated.refreshToken, { ...cookieOptions(REFRESH_SECONDS), path: "/api/auth" });
  return true;
}

export async function getSessionUsername() {
  const userId = await getSessionUserId();
  if (!userId) return null;
  return findUserById(userId);
}
