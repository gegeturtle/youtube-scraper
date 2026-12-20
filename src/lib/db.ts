import "server-only";
import { Pool } from "pg";

const globalForPg = globalThis as typeof globalThis & { pgPool?: Pool };
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL_NON_POOLING;
const ca = process.env.DATABASE_CA_CERT?.replaceAll("\\n", "\n");
const urlWithCa = ca && connectionString ? new URL(connectionString) : undefined;

// node-postgres replaces the explicit SSL options when these URL options are present.
for (const option of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
  urlWithCa?.searchParams.delete(option);
}

export const db = globalForPg.pgPool ?? new Pool({
  connectionString: urlWithCa?.href ?? connectionString,
  ssl: ca || process.env.DATABASE_SSL === "true" ? { ca, rejectUnauthorized: true } : undefined,
});

if (process.env.NODE_ENV !== "production") globalForPg.pgPool = db;
