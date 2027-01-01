// The web build goes live in one step (npm run build -w @party/web, after vite build): Vite writes the new files to
// dist-next, and only a finished build replaces dist, by two renames. Before, Vite emptied dist and wrote it again while
// the running server served from it: during a Pi update (about a minute) a phone that loaded a page could get missing
// files, and a failed build left dist half written.
//
// The files under assets/ of the release before stay (their names hold their content's hash, so they never clash):
// a page that is already open keeps loading the parts it asks for later. Only the release just before: each release
// lists its own files in .release.json, and what it carried over itself is not carried again.
import { copyFile, link, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIST = '.release.json';
const exists = path => stat(path).then(() => true, () => false);

async function ownFiles(dist) {
  const listed = await readFile(join(dist, LIST), 'utf8').then(text => JSON.parse(text), () => null);
  if (Array.isArray(listed?.assets)) return listed.assets.filter(name => typeof name === 'string' && !name.includes('/') && !name.includes('\\') && !name.startsWith('.'));
  return readdir(join(dist, 'assets')).catch(() => []);
}

export async function publishDist(webDir) {
  const next = join(webDir, 'dist-next'); const live = join(webDir, 'dist'); const old = join(webDir, 'dist-old');
  if (!await exists(join(next, 'index.html'))) throw new Error(`No finished build in ${next}`);
  await rm(old, { recursive: true, force: true });
  const own = await readdir(join(next, 'assets')).catch(() => []);
  if (await exists(live)) {
    await mkdir(join(next, 'assets'), { recursive: true });
    const have = new Set(own);
    for (const name of await ownFiles(live)) {
      if (have.has(name)) continue;
      const from = join(live, 'assets', name); const to = join(next, 'assets', name);
      if (!await exists(from)) continue;
      // A hard link costs no space and no time; a copy where links are not possible.
      await link(from, to).catch(() => copyFile(from, to));
    }
  }
  await writeFile(join(next, LIST), JSON.stringify({ assets: own }));
  if (await exists(live)) await rename(live, old);
  await rename(next, live);
  await rm(old, { recursive: true, force: true });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await publishDist(join(dirname(fileURLToPath(import.meta.url)), '..'));
