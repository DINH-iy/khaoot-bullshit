import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, brotliDecompress, constants, gunzip, gzip } from 'node:zlib';
import type { Plugin } from 'vite';

/**
 * Writes a Brotli (.br) and a gzip (.gz) copy next to every text file of the build, once, when it is made: the server
 * sends the copy the browser asks for (@fastify/static `preCompressed`), so a Raspberry Pi never compresses per
 * request. Measured: the map's files go from 2.1 MB to about 560 kB, 3–4× faster on every connection.
 *
 * Brotli at its best setting is most of the bundle's time (about 10 s of one core for 12 MB on a laptop, several times
 * that on a Pi), yet most files come out byte for byte the same from one release to the next. The copies are kept in
 * `.local/compress` under the hash of the file they were made from, checked by unpacking them again before use, and
 * only those of the latest build are kept.
 */
const COMPRESSIBLE = /\.(js|mjs|css|json|html|svg|txt|webmanifest)$/;
const SMALLEST = 1024; // smaller files are sent as they are
const SETTINGS = 'br11-gz9-v1'; // change when the compression settings change, so old copies are not reused
const brotli = promisify(brotliCompress); const unbrotli = promisify(brotliDecompress);
const gzipped = promisify(gzip); const gunzipped = promisify(gunzip);

async function filesIn(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory() ? filesIn(join(folder, entry.name)) : [join(folder, entry.name)]))).flat();
}

async function cached(path: string, body: Buffer, unpack: (data: Buffer) => Promise<Buffer>): Promise<Buffer | undefined> {
  try {
    const copy = await readFile(path);
    return (await unpack(copy)).equals(body) ? copy : undefined;
  } catch { return undefined; } // missing or damaged: make it again
}

async function keep(path: string, data: Buffer): Promise<void> {
  const temporary = `${path}.${process.pid}.tmp`; // a build cut short never leaves half a copy under the real name
  await writeFile(temporary, data); await rename(temporary, path);
}

/** Packs the text files of `outDir`, reusing and then pruning the copies kept in `cacheDir`. */
export async function compressFolder(outDir: string, cacheDir: string): Promise<void> {
  await mkdir(cacheDir, { recursive: true });
  const files = (await filesIn(outDir)).filter(file => COMPRESSIBLE.test(file));
  const copies = new Map<string, Promise<[Buffer, Buffer]>>(); // by hash: files alike are packed once
  await Promise.all(files.map(async file => {
    const body = await readFile(file); if (body.length < SMALLEST) return;
    const key = createHash('sha256').update(SETTINGS).update(body).digest('hex');
    let packed = copies.get(key);
    if (!packed) copies.set(key, packed = Promise.all([
      cached(join(cacheDir, `${key}.br`), body, unbrotli).then(copy => copy ?? brotli(body, {
        params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: body.length },
      }).then(async made => { await keep(join(cacheDir, `${key}.br`), made); return made; })),
      cached(join(cacheDir, `${key}.gz`), body, gunzipped).then(copy => copy ?? gzipped(body, { level: 9 })
        .then(async made => { await keep(join(cacheDir, `${key}.gz`), made); return made; })),
    ]));
    const [br, gz] = await packed;
    await Promise.all([writeFile(`${file}.br`, br), writeFile(`${file}.gz`, gz)]);
  }));
  const used = new Set([...copies.keys()].flatMap(key => [`${key}.br`, `${key}.gz`]));
  // Only the latest build's copies stay, so the folder never grows past one build's worth.
  await Promise.all((await readdir(cacheDir)).filter(name => !used.has(name)).map(name => rm(join(cacheDir, name), { force: true })));
}

export function compressAssets(): Plugin {
  let outDir = 'dist'; let cacheDir = '.local/compress';
  return {
    name: 'party-compress-assets',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir.startsWith('/') ? config.build.outDir : join(config.root, config.build.outDir);
      cacheDir = join(config.root, '../../.local/compress');
    },
    closeBundle: () => compressFolder(outDir, cacheDir),
  };
}
