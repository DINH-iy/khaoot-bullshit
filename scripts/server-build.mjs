// Web-only releases still bundle the current commit's patch notes. Avoid starting Prisma
// and two TypeScript processes on the Pi if the entire backend is already built.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { projectRoot } from './database/environment.mjs';

process.chdir(projectRoot);
const stamp = '.local/tsc/backend.sha256';
const inputs = [
  'package.json', 'package-lock.json', 'tsconfig.base.json', 'scripts/server-build.mjs',
  'scripts/database/prisma.mjs', 'apps/server/prisma.config.ts', 'apps/server/database/schema.prisma',
  ...['apps/server', 'packages/contracts'].flatMap(dir =>
    ['package.json', 'tsconfig.json', 'tsconfig.build.json'].map(file => dir + '/' + file)),
];

function fingerprint(outputs) {
  const hash = createHash('sha256').update([process.version, process.platform, process.arch].join('/'));
  function file(path) {
    const data = readFileSync(path);
    hash.update(JSON.stringify([path, data.length])).update(data);
  }
  function tree(path) {
    for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const child = path + '/' + entry.name;
      if (entry.isDirectory()) tree(child);
      else file(child);
    }
  }
  if (!outputs) inputs.forEach(file);
  // Includes generated sources and emitted JS/declarations, so partial restores invalidate the cache too.
  for (const dir of outputs ? ['packages/contracts/dist', 'apps/server/dist'] : ['apps/server/src', 'packages/contracts/src']) tree(dir);
  return hash.digest('hex');
}

function previous() {
  try { return readFileSync(stamp, 'utf8').split(':'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return []; }
}

const [source, built] = previous();
let intact = false;
if (built && process.env.PARTY_CLEAN_BUILD !== '1') {
  try { intact = built === fingerprint(true); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
if (intact && source === fingerprint(false)) {
  console.log('Reusing verified contracts, Prisma client and server build.');
} else {
  rmSync(stamp, { force: true });
  // Incremental tsc trusts its metadata even when an output has disappeared.
  if (!intact) {
    for (const dir of ['packages/contracts/dist', 'apps/server/dist']) rmSync(dir + '/.tsbuildinfo', { force: true });
  }
  let key;
  for (const args of [['db:generate'], ['build', '-w', '@party/contracts'], ['build', '-w', '@party/server']]) {
    const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', ...args], { stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
    if (args[0] === 'db:generate') key = fingerprint(false);
  }
  if (key !== fingerprint(false)) throw new Error('Backend inputs changed during compilation. Run the build again.');
  mkdirSync('.local/tsc', { recursive: true });
  writeFileSync(stamp, key + ':' + fingerprint(true));
}
