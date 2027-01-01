import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { compressFolder } from '../../tooling/compress-assets.js';

test('served copies always match their file, even when a kept copy is damaged or out of date', async () => {
  const root = await mkdtemp(join(tmpdir(), 'party-compress-'));
  const dist = join(root, 'dist'); const cache = join(root, 'cache');
  const page = join(dist, 'index.html'); const script = join(dist, 'assets', 'app.js');
  const served = async (file: string) => ({
    br: brotliDecompressSync(await readFile(`${file}.br`)).toString(), gz: gunzipSync(await readFile(`${file}.gz`)).toString(),
  });
  try {
    await mkdir(join(dist, 'assets'), { recursive: true });
    await writeFile(page, '<p>hello</p>'.repeat(200));
    await writeFile(script, 'console.log(1);'.repeat(200));
    await writeFile(join(dist, 'tiny.js'), 'x');
    await compressFolder(dist, cache);
    expect(await served(script)).toEqual({ br: 'console.log(1);'.repeat(200), gz: 'console.log(1);'.repeat(200) });
    await expect(readFile(join(dist, 'tiny.js.br'))).rejects.toThrow(); // too small to be worth packing

    // A new build: the page is unchanged but its kept copies got damaged; the script changed.
    await rm(dist, { recursive: true });
    await mkdir(join(dist, 'assets'), { recursive: true });
    await writeFile(page, '<p>hello</p>'.repeat(200));
    await writeFile(script, 'console.log(2);'.repeat(200));
    for (const name of await readdir(cache)) await writeFile(join(cache, name), 'not a compressed file');
    await compressFolder(dist, cache);
    expect(await served(page)).toEqual({ br: '<p>hello</p>'.repeat(200), gz: '<p>hello</p>'.repeat(200) });
    expect(await served(script)).toEqual({ br: 'console.log(2);'.repeat(200), gz: 'console.log(2);'.repeat(200) });
    expect(await readdir(cache)).toHaveLength(4); // the old script's copies are gone
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
