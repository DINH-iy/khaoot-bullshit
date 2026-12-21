// A throwaway copy of the app for board checks: its own database (dropped on exit), server on 3003, Vite on 5175.
// npm run design:check -- start   (stop it with Ctrl+C or: npm run design:check -- stop)
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID, randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { loadLocalEnvironment, testDatabaseUrl } from '../../database/environment.mjs';
import { root, work } from './paths.mjs';

loadLocalEnvironment();
const base = testDatabaseUrl(process.env.TEST_DATABASE_URL);
const name = `design_check_${randomUUID().replaceAll('-', '')}_test`;
const target = new URL(base); target.pathname = `/${name}`;
const admin = new pg.Client({ connectionString: base });
const media = await mkdtemp(join(tmpdir(), 'party-media-check-'));
// Fresh secrets every start: the check copy's owner sign-in only works against this run's database.
const env = { ...process.env, MEDIA_DIR: media, NODE_ENV: 'development', DATABASE_URL: target.toString(), ROOM_TOKEN_SECRET: randomBytes(32).toString('hex'), LOCAL_OWNER_TOKEN: randomBytes(32).toString('base64url'),
  HOST: '127.0.0.1', PORT: '3003', PUBLIC_ORIGIN: 'http://127.0.0.1:5175', SERVE_WEB: 'false', LOG_LEVEL: 'warn' };
await admin.connect(); await admin.query(`CREATE DATABASE "${name}"`);
const kids = [];
const stop = async () => {
  for (const kid of kids) kid.kill('SIGTERM');
  await new Promise(done => setTimeout(done, 800));
  await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`).catch(() => {}); await admin.end();
  await rm(media, { recursive: true, force: true }); await rm(join(work, 'check.pid'), { force: true }); await rm(join(work, 'check.db'), { force: true });
  process.exit(0);
};
process.on('SIGTERM', stop); process.on('SIGINT', stop);
const migrated = spawnSync(process.execPath, ['scripts/database/prisma.mjs', 'migrate', 'deploy'], { cwd: root, env, stdio: 'ignore' });
if (migrated.status !== 0) { console.error('migrate failed'); await stop(); }
kids.push(spawn(process.execPath, ['--import', 'tsx', '--watch', 'src/index.ts'], { cwd: join(root, 'apps/server'), env, stdio: 'inherit' }));
kids.push(spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), '--config', join(import.meta.dirname, 'vite.config.mjs')], { cwd: join(root, 'apps/web'), env, stdio: 'inherit' }));
await writeFile(join(work, 'check.pid'), String(process.pid));
// Which database this run uses: a copy that failed to start can leave another design_check_* database behind.
await writeFile(join(work, 'check.db'), name);
console.log('check copy starting: server 3003, web 5175. Next: npm run design:check -- setup');
