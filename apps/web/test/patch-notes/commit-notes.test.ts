import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { readCommitNotes } from '../../tooling/patch-notes.js';

test('only publishes explicit patch notes and removes same-day duplicates', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'party-commit-notes-'));
  try {
    const git = (...args: string[]) => execFileSync('git', ['-c', 'commit.gpgsign=false', ...args], { cwd: repo, encoding: 'utf8' }).trim();
    git('init', '-q');
    git('config', 'user.name', 'Notes Test');
    git('config', 'user.email', 'notes-test@example.invalid');
    git('commit', '--allow-empty', '-qm', 'Save!', '--date=2026-11-25T12:00:00+01:00');
    expect(await readCommitNotes(repo)).toEqual([]);

    git('commit', '--allow-empty', '-qm', 'Save', '-m', 'Patch-note: Hosts can replay the countdown preview.', '--date=2026-11-26T12:00:00+01:00');
    git('commit', '--allow-empty', '-qm', 'Internal media changes', '-m', 'Private details', '-m',
      'Patch-note: Hosts can replay the countdown preview.\nPatch-note: Pick a saved graph\n  from the Graph Library.', '--date=2026-11-26T13:00:00+01:00');
    git('commit', '--allow-empty', '-qm', 'Fix an internal diagnostic', '--date=2026-11-27T12:00:00+01:00');

    expect(await readCommitNotes(repo)).toEqual([
      { date: '2026-11-26', changes: ['Hosts can replay the countdown preview.', 'Pick a saved graph from the Graph Library.'] },
    ]);
  } finally {
    await rm(repo, { recursive: true, force: true });
  }
});
