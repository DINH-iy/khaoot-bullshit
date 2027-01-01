import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error: a plain script, run by node after vite build
import { publishDist } from '../../tooling/publish-dist.mjs';

const dirs: string[] = [];
afterEach(async () => { await Promise.all(dirs.splice(0).map(dir => rm(dir, { recursive: true, force: true }))); });
async function web() { const dir = await mkdtemp(join(tmpdir(), 'publish-dist-')); dirs.push(dir); return dir; }
async function build(dir: string, page: string, assets: string[]) {
  await mkdir(join(dir, 'dist-next', 'assets'), { recursive: true });
  await writeFile(join(dir, 'dist-next', 'index.html'), page);
  for (const name of assets) await writeFile(join(dir, 'dist-next', 'assets', name), name);
}
const live = async (dir: string) => ({ page: await readFile(join(dir, 'dist', 'index.html'), 'utf8'), assets: (await readdir(join(dir, 'dist', 'assets'))).sort() });

describe('the web build going live', () => {
  it('replaces the live files only with a finished build, keeping the release before it for open pages', async () => {
    const dir = await web();
    await build(dir, 'one', ['a-1.js', 'shared.css']);
    await publishDist(dir);
    expect(await live(dir)).toEqual({ page: 'one', assets: ['a-1.js', 'shared.css'] });

    await build(dir, 'two', ['a-2.js', 'shared.css']);
    await publishDist(dir);
    // The first release's own part stays for a page opened before; the folders beside it are gone.
    expect(await live(dir)).toEqual({ page: 'two', assets: ['a-1.js', 'a-2.js', 'shared.css'] });
    expect((await readdir(dir)).sort()).toEqual(['dist']);

    await build(dir, 'three', ['a-3.js', 'shared.css']);
    await publishDist(dir);
    // Only the release just before: what it carried over is not carried again.
    expect(await live(dir)).toEqual({ page: 'three', assets: ['a-2.js', 'a-3.js', 'shared.css'] });
  });

  it('leaves the live files alone when there is no finished build', async () => {
    const dir = await web();
    await build(dir, 'one', ['a-1.js']);
    await publishDist(dir);
    await mkdir(join(dir, 'dist-next', 'assets'), { recursive: true });
    await writeFile(join(dir, 'dist-next', 'assets', 'half.js'), 'half');
    await expect(publishDist(dir)).rejects.toThrow(/No finished build/);
    expect(await live(dir)).toEqual({ page: 'one', assets: ['a-1.js'] });
  });
});
