// Web-only releases still bundle the current commit's patch notes. Avoid starting Prisma
// and two TypeScript processes on the Pi if the entire backend is already built.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { projectRoot } from './database/environment.mjs';

process.chdir(projectRoot);
const stamp = '.local/tsc/backend.sha256';
// The Prisma client only follows from these; regenerating it costs a Prisma CLI start (seconds on the Pi).
const prismaStamp = '.local/tsc/prisma.sha256';
const prismaInputs = ['package-lock.json', 'apps/server/package.json', 'scripts/database/prisma.mjs',
  'apps/server/prisma.config.ts', 'apps/server/database/schema.prisma'];
const generated = 'apps/server/src/generated';
const inputs = [
  'package.json', 'package-lock.json', 'tsconfig.base.json', 'scripts/server-build.mjs',
  'scripts/database/prisma.mjs', 'apps/server/prisma.config.ts', 'apps/server/database/schema.prisma',
  ...['apps/server', 'packages/contracts'].flatMap(dir =>
    ['package.json', 'tsconfig.json', 'tsconfig.build.json'].map(file => dir + '/' + file)),
];

function digest(files, trees) {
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
  files.forEach(file);
  trees.forEach(tree);
  return hash.digest('hex');
}

// Includes generated sources and emitted JS/declarations, so partial restores invalidate the cache too.
function fingerprint(outputs) {
  return outputs ? digest([], ['packages/contracts/dist', 'apps/server/dist']) : digest(inputs, ['apps/server/src', 'packages/contracts/src']);
}

function previous(stamp) {
  try { return readFileSync(stamp, 'utf8').split(':'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return []; }
}

const clean = process.env.PARTY_CLEAN_BUILD === '1';
const [source, built] = previous(stamp);
let intact = false;
if (built && !clean) {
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
  const run = args => {
    const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', ...args], { stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
  };
  // Prisma generation is skipped when its inputs and the generated files are exactly as the last generation left them.
  const prismaKey = digest(prismaInputs, []);
  const [prismaSource, prismaBuilt] = previous(prismaStamp);
  let prismaIntact = false;
  if (!clean && prismaSource === prismaKey) {
    try { prismaIntact = prismaBuilt === digest([], [generated]); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  if (prismaIntact) console.log('Reusing the verified Prisma client.');
  else {
    rmSync(prismaStamp, { force: true });
    run(['db:generate']);
    mkdirSync('.local/tsc', { recursive: true });
    writeFileSync(prismaStamp, prismaKey + ':' + digest([], [generated]));
  }
  const key = fingerprint(false);
  run(['build', '-w', '@party/contracts']);
  run(['build', '-w', '@party/server']);
  if (key !== fingerprint(false)) throw new Error('Backend inputs changed during compilation. Run the build again.');
  mkdirSync('.local/tsc', { recursive: true });
  writeFileSync(stamp, key + ':' + fingerprint(true));
}
