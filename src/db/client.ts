import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

/**
 * PostgreSQL client (production). Created lazily only when DATABASE_URL is set,
 * so local/demo runs use the `src/lib/store.ts` adapter without a DB server.
 * All queries go through Drizzle's parameterized builder — never string SQL.
 */
let cached: { pool: Pool; db: NodePgDatabase<typeof schema> } | null = null;

export function getDb(): NodePgDatabase<typeof schema> | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!cached) {
    const pool = new Pool({ connectionString: url, ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined });
    cached = { pool, db: drizzle(pool, { schema }) };
  }
  return cached.db;
}
