import { describe, expect, it } from 'vitest';
import { cardAt, cardLengths, VIDEO_CARD_MAX_MS } from '../../src/room/showcase/card-clock.js';
import { voteWinners, type ShowEntry } from '../../src/room/showcase/entries.js';

const timed = (seconds: number) => ({ mode: seconds, revealedAt: new Date(0).toISOString(), index: 0 });

describe('a timed show with videos (page 41)', () => {
  it('keeps a video on until it has played, at most a minute, never shorter than the other cards', () => {
    expect(cardLengths(timed(5), [undefined, 12_000, 2_000, 600_000])).toEqual([5000, 12_800, 5000, VIDEO_CARD_MAX_MS]);
  });
  it('puts every screen on the same card at the same moment, then on the result', () => {
    const lengths = cardLengths(timed(5), [undefined, 12_000, undefined]);
    expect([0, 4999, 5000, 17_799, 17_800, 22_799, 22_800, 99_000].map(elapsed => cardAt(lengths, elapsed))).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it('steps by the host, so a card\'s length does not matter', () => {
    expect(cardLengths({ mode: 'manual', revealedAt: new Date(0).toISOString(), index: 0 }, [undefined, 12_000])).toEqual([0, 12_800]);
  });
});

describe("the vote's winner", () => {
  const entry = (key: string, votes: number) => ({ key, votes }) as ShowEntry;
  it('is every answer with the most votes, and nobody without votes', () => {
    expect(voteWinners([entry('a', 2), entry('b', 5), entry('c', 5)]).map(row => row.key)).toEqual(['b', 'c']);
    expect(voteWinners([entry('a', 0), entry('b', 0)])).toEqual([]);
  });
});
