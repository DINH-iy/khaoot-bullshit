import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { Plugin } from 'vite';
import { COMMIT_NOTES_PATH, type PatchNoteDay } from '../src/patch-notes/updates.js';

const git = promisify(execFile);
const repository = fileURLToPath(new URL('../../../', import.meta.url));
export async function readCommitNotes(cwd: string): Promise<PatchNoteDay[]> {
  const { stdout } = await git('git', [
    'log', '--no-merges', '--topo-order', '--format=%as%x00%(trailers:key=Patch-note,valueonly,unfold,separator=%x1f)', '-z', 'HEAD',
  ], { cwd, timeout: 5000, maxBuffer: 16 * 1024 * 1024 });
  const days = new Map<string, Set<string>>();
  const fields = stdout.split('\0');
  for (let index = 0; index + 1 < fields.length; index += 2) {
    const date = fields[index]!;
    const notes = fields[index + 1]!.split('\x1f').map(note => note.trim()).filter(Boolean);
    if (!notes.length) continue;
    const changes = days.get(date) ?? new Set<string>();
    for (const note of notes) changes.add(note);
    days.set(date, changes);
  }
  return [...days].sort(([left], [right]) => right.localeCompare(left)).map(([date, changes]) => ({ date, changes: [...changes] }));
}

export function patchNotes(): Plugin {
  // Read history while the modules compile. Catch immediately even if the build aborts.
  let pending: Promise<PatchNoteDay[] | null> | undefined;
  return {
    name: 'party-patch-notes',
    buildStart() {
      if (!this.meta.watchMode) pending = readCommitNotes(repository).catch(() => null);
    },
    async generateBundle() {
      const notes = await (pending ?? readCommitNotes(repository).catch(() => null));
      if (!notes) this.warn('Could not read the Git history for patch notes. This build includes the curated history only.');
      this.emitFile({ type: 'asset', fileName: COMMIT_NOTES_PATH, source: JSON.stringify(notes ?? []) });
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (request.method !== 'GET' || request.url?.split('?')[0] !== `${server.config.base}${COMMIT_NOTES_PATH}`) return next();
        response.setHeader('Cache-Control', 'no-store');
        try {
          const notes = await readCommitNotes(repository);
          response.setHeader('Content-Type', 'application/json; charset=utf-8');
          response.end(JSON.stringify(notes));
        } catch {
          response.statusCode = 503;
          response.end();
        }
      });
    },
  };
}
