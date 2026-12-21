import { describe, expect, it } from 'vitest';
import { mergeNotes, readChange, readDays, showDays } from '../../src/patch-notes/notes.js';
import { PATCH_NOTES } from '../../src/patch-notes/updates.js';

describe('patch notes', () => {
  it('takes a written area first, then guesses from the words, and leaves the rest under All', () => {
    expect(readChange('Host: Lobby music starts by itself.')).toEqual({ text: 'Lobby music starts by itself.', area: 'host' });
    expect(readChange('games: Chess has a clock.')).toEqual({ text: 'Chess has a clock.', area: 'games' });
    // A minigame's name says Games, even with “host” in it.
    expect(readChange('Hosts can replay a Hangman round.').area).toBe('games');
    expect(readChange('The Scene editor keeps your selection.').area).toBe('editor');
    expect(readChange('Phones reconnect faster.').area).toBe('players');
    expect(readChange('Set up the server.').area).toBeNull();
    expect(readChange('All: Started the project, with a plan for the shared screen.')).toEqual({ text: 'Started the project, with a plan for the shared screen.', area: null });
  });
  it('tags every bundled note by hand', () => {
    expect(PATCH_NOTES.flatMap(day => day.changes).filter(change => !/^(Editor|Host|Players|Games|All): /.test(change))).toEqual([]);
  });
  it('adds commit notes to their day once, also when only the written area differs', () => {
    const merged = mergeNotes([{ date: '2026-11-26', changes: ['Games: Hangman has lives.'] }],
      [{ date: '2026-11-29', changes: ['Host: Copy an invitation.'] }, { date: '2026-11-26', changes: ['Hangman has lives.', 'Arcade rounds can be replayed.'] }]);
    expect(merged).toEqual([{ date: '2026-11-29', changes: ['Host: Copy an invitation.'] }, { date: '2026-11-26', changes: ['Arcade rounds can be replayed.', 'Games: Hangman has lives.'] }]);
  });
  it('marks days after the last visit as new (none on a first visit) and shows the recent days until asked for more', () => {
    const notes = ['2026-12-06', '2026-12-05', '2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01'].map((date, index) => ({ date, changes: [index % 2 ? 'Host: Hosting.' : 'Editor: Editing.'] }));
    expect(readDays(notes, null).some(day => day.isNew)).toBe(false);
    const days = readDays(notes, '2026-12-04');
    expect(days.filter(day => day.isNew).map(day => day.date)).toEqual(['2026-12-06', '2026-12-05']);
    expect(showDays(days, 'all', '', false)).toMatchObject({ older: true });
    expect(showDays(days, 'all', '', false).days).toHaveLength(4);
    expect(showDays(days, 'host', '', false).days.map(day => day.date)).toEqual(['2026-12-05', '2026-12-03']);
    expect(showDays(days, 'all', 'HOST', true)).toMatchObject({ older: false });
    expect(showDays(days, 'all', 'HOST', true).days).toHaveLength(3);
    expect(showDays(days, 'all', 'karaoke', false).days).toEqual([]);
    // Many new days: they all show before the button.
    expect(showDays(readDays(notes, '2026-11-30'), 'all', '', false)).toMatchObject({ older: false });
  });
});
