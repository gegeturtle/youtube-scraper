import "server-only";
import { Client, Pool } from "pg";

const globalForPg = globalThis as typeof globalThis & { pgPool?: Pool };
const databaseUrl = process.env.DATABASE_URL;
const connectionString = databaseUrl || process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING;
const sessionConnectionString = process.env.DATABASE_SESSION_URL || databaseUrl || process.env.POSTGRES_URL_NON_POOLING;
const ca = process.env.DATABASE_CA_CERT?.replaceAll("\\n", "\n");
const ssl = ca || process.env.DATABASE_SSL === "true" ? { ca, rejectUnauthorized: true } : undefined;

function connectionOptions(url?: string) {
  if (!ca || !url) return { connectionString: url, ssl };
  const urlWithCa = new URL(url);
  // node-postgres replaces the explicit SSL options when these URL options are present.
  for (const option of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
    urlWithCa.searchParams.delete(option);
  }
  return { connectionString: urlWithCa.href, ssl };
}

export const db = globalForPg.pgPool ??= new Pool({
  ...connectionOptions(connectionString),
  max: 5,
  idleTimeoutMillis: 5_000,
  connectionTimeoutMillis: 10_000,
});

export function createSessionClient() {
  if (!sessionConnectionString && connectionString) {
    throw new Error("A session-mode database URL is required for the daily summary lock.");
  }
  return new Client({ ...connectionOptions(sessionConnectionString), connectionTimeoutMillis: 10_000 });
}
