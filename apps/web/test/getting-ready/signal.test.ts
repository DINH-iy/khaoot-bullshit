import { describe, expect, it } from 'vitest';
import type { RoomFiles } from '@party/contracts';
import { filesReport, readySignal } from '../../src/getting-ready/signal.js';
import { countReady } from '../../src/getting-ready/host-ready.js';
import { filterPlayers } from '../../src/ui/growing-lists.js';

const loading = (share: number | null) => ({ phase: 'loading', share, since: 0 }) as const;
const at = (step: 0 | 1 | 2, end: 'shown' | 'fading' | 'gone' = 'shown') => ({ step, end });

describe('what a screen shows about its own download', () => {
  it('shows nothing for a game without big files, or when it was over at once', () => {
    expect(readySignal({ phase: 'none' }, at(1), true).kind).toBe('none');
    expect(readySignal(loading(.5), at(0), true).kind).toBe('none');
    expect(readySignal({ phase: 'ready' }, at(0), true).kind).toBe('none');
  });
  it('goes from getting ready to slow, stands still without a connection, and leaves after the end', () => {
    expect(readySignal(loading(null), at(1), true)).toMatchObject({ kind: 'loading', share: null, lost: false });
    expect(readySignal(loading(.6), at(1), false)).toMatchObject({ kind: 'loading', share: .6, lost: true });
    expect(readySignal(loading(.6), at(2), true).kind).toBe('slow');
    expect(readySignal({ phase: 'simple', retry: true }, at(2), true).kind).toBe('simple');
    expect(readySignal({ phase: 'ready' }, at(1, 'fading'), true)).toMatchObject({ kind: 'ready', leaving: true });
    expect(readySignal({ phase: 'ready' }, at(1, 'gone'), true).kind).toBe('none');
  });
  it('tells the room a state and a quarter, so a whole download is at most six messages', () => {
    expect(filesReport({ phase: 'none' }, 1)).toBeNull(); expect(filesReport(loading(.4), 0)).toBeNull();
    const said = new Set(Array.from({ length: 99 }, (_, index) => JSON.stringify(filesReport(loading(index / 100), index > 80 ? 2 : 1))));
    said.add(JSON.stringify(filesReport({ phase: 'ready' }, 2)));
    expect(said.size).toBeLessThanOrEqual(6);
  });
});

describe('the host’s count', () => {
  const look = {} as never; const player = (id: string, connected = true) => ({ id, displayName: id, connected, look });
  const players = [player('ready'), player('simple'), player('busy'), player('away', false), player('old')];
  const files: RoomFiles = { screen: null, players: { ready: { state: 'ready', quarter: 3 }, simple: { state: 'simple', quarter: 3 }, busy: { state: 'slow', quarter: 1 }, away: { state: 'ready', quarter: 3 } } };
  it('a simpler map counts as ready, reconnecting does not, and a phone that says nothing is not counted', () => {
    const { total, ready, waiting } = countReady(players, files);
    expect([total, ready, waiting.map(entry => entry.id)]).toEqual([4, 2, ['busy']]);
    expect(countReady(players, { players: {}, screen: null }).total).toBe(0);
  });
  it('the filter shows who is still at it', () => {
    expect(filterPlayers(players, '', 'loading', new Set(['busy'])).map(entry => entry.id)).toEqual(['busy']);
    expect(filterPlayers(players, '', 'away').map(entry => entry.id)).toEqual(['away']);
  });
});
