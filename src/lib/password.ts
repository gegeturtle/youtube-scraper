import "server-only";
import { timingSafeEqual } from "node:crypto";
import { derivePasswordKey, passwordHashVersion } from "./password-core.mjs";

export { hashPassword, passwordHashVersion } from "./password-core.mjs";

export async function verifyPassword(password: string, stored: string) {
  const [algorithm, salt, hash, ...extra] = stored.split(":");
  if ((algorithm !== "scrypt" && algorithm !== passwordHashVersion) || !/^[a-f0-9]{32}$/.test(salt ?? "") ||
    !/^[a-f0-9]{128}$/.test(hash ?? "") || extra.length) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = await derivePasswordKey(password, salt, algorithm === "scrypt");
  return timingSafeEqual(expected, actual);
}
