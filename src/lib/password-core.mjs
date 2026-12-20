import { randomBytes, scrypt } from "node:crypto";

export const passwordHashVersion = "scrypt-v2";
const passwordCost = { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 };

/** @param {string} password @param {string} salt @returns {Promise<Buffer>} */
export function derivePasswordKey(password, salt, legacy = false) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, legacy ? {} : passwordCost, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

/** @param {string} password */
export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await derivePasswordKey(password, salt);
  return `${passwordHashVersion}:${salt}:${key.toString("hex")}`;
}
