import { describe, expect, it } from 'vitest';
import { placeChange } from '../../src/room/place-change.js';

// “2nd · 3,110 points · 290 behind Sam · ↑1” on a phone after a reveal: the place now, the place before this round's points, who is just ahead.
const row = (playerId: string, points: number) => ({ playerId, amountMilli: String(points * 1000) });

describe('a player\'s place after a round', () => {
  const players = ['sam', 'mila', 'joris', 'noor'];
  it('moves up by the places this round\'s points gained, and names the nearest player ahead', () => {
    // Before the round: Sam 3400, Joris 2830, Mila 2260, Noor 0. Mila earns 850 and passes Joris.
    const result = placeChange([row('sam', 3400), row('mila', 3110), row('joris', 2830)], [row('mila', 850)], players, 'mila');
    expect(result).toMatchObject({ place: 2, moved: 1, total: 3_110_000n, ahead: { playerId: 'sam', by: 290_000n } });
  });
  it('moves down when others scored, and the leader has nobody ahead', () => {
    const standings = [row('sam', 20), row('mila', 10), row('joris', 20)];
    expect(placeChange(standings, [row('sam', 10), row('joris', 20)], players, 'mila')).toMatchObject({ place: 3, moved: -2 });
    expect(placeChange(standings, [row('sam', 10), row('joris', 20)], players, 'sam')).toMatchObject({ place: 1, moved: 0, ahead: null }); // shared the lead before, shares it now
  });
  it('shares a place on a tie, counts a player without points, and takes points taken away into account', () => {
    expect(placeChange([row('sam', 10), row('mila', 10)], [row('sam', 10), row('mila', 10)], players, 'noor')).toMatchObject({ place: 3, moved: -2, total: 0n });
    expect(placeChange([row('sam', 10), row('mila', 10)], [row('sam', 10), row('mila', 10)], players, 'mila')).toMatchObject({ place: 1, moved: 0, ahead: null });
    // A round that cost points: Mila had 30 and lost 20.
    expect(placeChange([row('sam', 20), row('mila', 10)], [row('mila', -20)], players, 'mila')).toMatchObject({ place: 2, moved: -1, ahead: { playerId: 'sam', by: 10_000n } });
  });
});
