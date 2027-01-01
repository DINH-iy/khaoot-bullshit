import type { RoomSnapshot } from '@party/contracts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { REVEAL_HOLD_MS } from '../../src/arcade/arcade-answers.js';
import { ArcadeResult, arcadeResultShown } from '../../src/arcade/arcade-result.js';
import { sample } from '../../src/results/samples/minigames.js';

/** A sample round as one arcade phone sees it once revealed: the first player's, without a shared screen. */
function arcadeRound(key: string, teams = 0): RoomSnapshot {
  const { state } = sample(key, 4, { teams });
  return { ...state, role: 'player', selfPlayerId: state.players[0]!.id, screenConnected: false, displayConnected: false,
    arcade: { lobbyId: '00000000-0000-4000-8000-0000000000aa', leader: true } } as RoomSnapshot;
}
const rows = (state: RoomSnapshot) => [...renderToStaticMarkup(createElement(ArcadeResult, { state, disabled: false, className: '' })).matchAll(/<li[^>]*>(.*?)<\/li>/g)]
  .map(([, row]) => row!.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());

describe("the arcade's result page with everyone's answer", () => {
  it('follows a game with a reveal of its own only once that reveal has had its time', () => {
    for (const key of ['dots', 'coin', 'roulette', 'doors', 'majority']) {
      const state = arcadeRound(key);
      expect(REVEAL_HOLD_MS[state.view.stage!.minigame!.game]).toBeGreaterThan(0);
      expect(arcadeResultShown(state)).toBe(false);
      expect(arcadeResultShown(state, true)).toBe(true);
    }
    // A one-number game goes there at once; a team round not yet, the host's screen never.
    expect(arcadeResultShown(arcadeRound('tap'))).toBe(true);
    // A team round goes there too, once its own team result has had its time (arcade-result.test.ts).
    expect(arcadeResultShown(arcadeRound('tap', 2))).toBe(false);
    expect(arcadeResultShown({ ...arcadeRound('coin'), role: 'display' } as RoomSnapshot, true)).toBe(false);
  });

  it("shows what each player answered, placed by what the server decided or by the points", () => {
    // The coin: tails won (players 1 and 3, 10 points each); the others share the place after them.
    const coin = rows(arcadeRound('coin'));
    expect(coin).toHaveLength(4);
    expect(coin.filter(row => /Tails/.test(row))).toHaveLength(2);
    expect(coin.filter(row => /Heads/.test(row))).toHaveLength(2);
    expect(coin.filter(row => row.startsWith('1 '))).toHaveLength(2);
    expect(coin.filter(row => row.startsWith('3 '))).toHaveLength(2);
    // The doors: each door's points place the players, most first.
    expect(rows(arcadeRound('doors')).map(row => row.match(/^(\d) .*?(Door \d)/)?.slice(1))).toEqual([['1', 'Door 2'], ['2', 'Door 1'], ['3', 'Door 4'], ['3', 'Door 4']]);
    // The wheel: everyone's bets, and a loss without a plus.
    const wheel = rows(arcadeRound('roulette'));
    expect(wheel[0]).toMatch(/14 5.*\+175/);
    expect(wheel.find(row => /Black 40/.test(row))).toMatch(/−43/);
    // The dots: each guess with how far off it was.
    expect(rows(arcadeRound('dots'))[0]).toMatch(/Guessed 41 · 0 off/);
    expect(rows(arcadeRound('majority')).filter(row => /Left/.test(row))).toHaveLength(3);
  });
});
