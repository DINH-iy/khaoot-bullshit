// The check copy's own database (the one start wrote down, else the newest design_check_* one), for the fill scripts that need what the API cannot set (when someone was last seen, when a report came in).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { work } from './paths.mjs';
import { loadLocalEnvironment, testDatabaseUrl } from '../../database/environment.mjs';

export async function checkDatabase() {
  loadLocalEnvironment();
  const base = testDatabaseUrl(process.env.TEST_DATABASE_URL);
  const file = join(work, 'check.db');
  const admin = new pg.Client({ connectionString: base }); await admin.connect();
  const name = existsSync(file) ? readFileSync(file, 'utf8').trim() : (await admin.query(`SELECT datname FROM pg_database WHERE datname LIKE 'design_check_%' ORDER BY oid DESC LIMIT 1`)).rows[0]?.datname; await admin.end();
  if (!name) throw new Error('No check copy is running (npm run design:check -- start).');
  const target = new URL(base); target.pathname = `/${name}`;
  const db = new pg.Client({ connectionString: target.toString() }); await db.connect(); return db;
}
