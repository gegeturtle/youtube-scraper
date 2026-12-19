import "server-only";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "devdigest_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function sign(value: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export async function createSession(userId: number) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = `${userId}.${expires}`;
  const token = `${payload}.${sign(payload)}`;
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function getSessionUserId() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  const [userIdText, expiryText, signature, ...extra] = token.split(".");
  if (!userIdText || !expiryText || !signature || extra.length) return null;
  const payload = `${userIdText}.${expiryText}`;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  const userId = Number(userIdText);
  const expiry = Number(expiryText);
  return Number.isSafeInteger(userId) && userId > 0 && expiry > Date.now() / 1000 ? userId : null;
}

export async function destroySession() {
  (await cookies()).delete(COOKIE_NAME);
}
