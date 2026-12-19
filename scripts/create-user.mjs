#!/usr/bin/env node
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const scrypt = promisify(scryptCallback);
const [usernameArg, passwordArg, modeArg = "local"] = process.argv.slice(2);
if (!usernameArg || !passwordArg || process.argv.length > 5) {
  console.error("Usage: npm run user:add -- <username> <password> [local|prod]");
  process.exit(2);
}
const mode = modeArg === "production" ? "prod" : modeArg;
if (mode !== "local" && mode !== "prod") {
  console.error("Mode must be 'local' or 'prod'.");
  process.exit(2);
}
const username = usernameArg.trim();
if (!/^[A-Za-z0-9_.-]{2,64}$/.test(username)) {
  console.error("Username must be 2–64 characters: letters, numbers, dot, underscore, or hyphen.");
  process.exit(2);
}
if (passwordArg.length < 12 || passwordArg.length > 1024) {
  console.error("Password must be between 12 and 1024 characters.");
  process.exit(2);
}

function parseEnv(content) {
  const result = {};
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    result[match[1]] = value.replace(/\\n/g, "\n");
  }
  return result;
}

let env = {};
try { env = parseEnv(await readFile(resolve(process.cwd(), ".env"), "utf8")); }
catch { console.error("Missing .env; copy .env.example to .env and configure both database URLs."); process.exit(1); }
const databaseUrl = mode === "prod" ? env.PROD_DATABASE_URL : env.DATABASE_URL;
if (!databaseUrl) {
  console.error(`${mode === "prod" ? "PROD_DATABASE_URL" : "DATABASE_URL"} is missing from .env.`);
  process.exit(1);
}

const salt = randomBytes(16).toString("hex");
const hash = (await scrypt(passwordArg, salt, 64)).toString("hex");
const passwordHash = `scrypt:${salt}:${hash}`;
const pool = new pg.Pool({ connectionString: databaseUrl, ssl: mode === "prod" ? { rejectUnauthorized: true } : undefined });
try {
  await pool.query("INSERT INTO users (username, password_hash) VALUES ($1, $2)", [username, passwordHash]);
  console.log(`Created user '${username}' in ${mode} database.`);
} catch (error) {
  if (error?.code === "23505") console.error(`User '${username}' already exists.`);
  else console.error(`Could not create user: ${error.message}`);
  process.exitCode = 1;
} finally { await pool.end(); }
