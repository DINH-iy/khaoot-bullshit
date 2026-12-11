// Where the board-check copy keeps things. Everything it writes (sign-in state, game ids, results, pictures, Vite cache)
// goes to .local/design-check/, which git ignores: the sign-in cookies belong to a throwaway database but stay out of git.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';

export const root = resolve(import.meta.dirname, '../../..');
export const redesign = join(root, 'docs/design/redesign');
export const manifests = join(root, 'scripts/design/manifests');
export const work = join(root, '.local/design-check');
mkdirSync(join(work, 'view'), { recursive: true });
/** The check copy's web address (Vite on 5175, its server on 3003). */
export const base = 'http://127.0.0.1:5175';
export const headers = { origin: base, 'x-party-request': '1' };
/** `here + 'state.json'` and friends: files in the work folder. */
export const here = work + '/';
export const statePath = join(work, 'state.json');
/** A game id written by setup or a game builder (main, types, ed), or '' when it was not made yet. */
export const gameId = name => { const file = join(work, `game-${name}.txt`); return existsSync(file) ? readFileSync(file, 'utf8').trim() : ''; };
/** A manifest by path, or by name from the work folder (made by a prep script) or scripts/design/manifests. */
export function manifestPath(name) {
  for (const candidate of [isAbsolute(name) ? name : resolve(name), join(work, name), join(manifests, name)]) if (existsSync(candidate)) return candidate;
  throw new Error(`No manifest ${name} (looked in the current folder, ${work} and ${manifests}).`);
}
