#!/usr/bin/env node
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const modeArg = process.argv[2] ?? "local";
const mode = modeArg === "production" ? "prod" : modeArg;
if ((mode !== "local" && mode !== "prod") || process.argv.length > 3) {
  console.error("Usage: npm run db:migrate -- [local|prod]");
  process.exit(2);
}

function parseEnv(text) {
  return Object.fromEntries(text.split(/\r?\n/).flatMap((line) => {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) return [];
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    return [[match[1], value.replace(/\\n/g, "\n")]];
  }));
}

let env;
try { env = parseEnv(await readFile(resolve(process.cwd(), ".env"), "utf8")); }
catch { console.error("Missing .env. Copy .env.example to .env and configure database URLs."); process.exit(1); }
const databaseUrl = mode === "local" ? env.DATABASE_URL : env.PROD_DATABASE_URL;
if (!databaseUrl) { console.error(`Missing ${mode === "local" ? "DATABASE_URL" : "PROD_DATABASE_URL"} in .env.`); process.exit(1); }

const pool = new pg.Pool({ connectionString: databaseUrl, ssl: mode === "prod" ? { rejectUnauthorized: true } : undefined });
const client = await pool.connect();
try {
  await client.query("SELECT pg_advisory_lock($1)", [73194522]);
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
  const appliedResult = await client.query("SELECT name FROM schema_migrations");
  const applied = new Set(appliedResult.rows.map((row) => row.name));
  const migrationDir = resolve(process.cwd(), "db/migrations");
  const migrations = (await readdir(migrationDir)).filter((name) => /^\d+_[a-z0-9_-]+\.sql$/.test(name)).sort();

  for (const name of migrations) {
    if (applied.has(name)) { console.log(`Already applied: ${name}`); continue; }
    const sql = await readFile(resolve(migrationDir, name), "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
      await client.query("COMMIT");
      console.log(`Applied: ${name}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
  console.log(`Database migrations complete (${mode}).`);
} catch (error) {
  console.error(`Migration failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  try { await client.query("SELECT pg_advisory_unlock($1)", [73194522]); } catch {}
  client.release();
  await pool.end();
}
