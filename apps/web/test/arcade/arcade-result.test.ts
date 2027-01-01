import type { RoomSnapshot } from '@party/contracts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ArcadeResult, arcadeResultShown } from '../../src/arcade/arcade-result.js';
import { sample } from '../../src/results/samples/minigames.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const LOBBY = '1b0b0000-0000-4000-8000-000000000001';
/** A sample round as one arcade phone gets it (the first player's, the leader's), revealed. */
function phone(key: string, count = 4, teams = 0, change: (stage: Stage, ids: string[]) => void = () => {}, game?: string): RoomSnapshot {
  const { state } = sample(key, count, { teams }); const stage = structuredClone(state.view.stage!); change(stage, state.players.map(player => player.id));
  return { ...state, role: 'player', selfPlayerId: state.players[0]!.id, arcade: { lobbyId: LOBBY, leader: true, ...(game ? { game } : {}) }, view: { ...state.view, stage, serverTime: new Date().toISOString() } } as RoomSnapshot;
}
const draw = (state: RoomSnapshot) => renderToStaticMarkup(createElement(ArcadeResult, { state, disabled: false, className: '' }));
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;/g, '\'').replace(/\s+/g, ' ');

describe('when an arcade phone shows the result page with everyone', () => {
  it('a one-number game at once; a game with its own reveal, a team round and a duel only after that reveal had its time', () => {
    expect(arcadeResultShown(phone('reaction'))).toBe(true);
    for (const state of [phone('hangman'), phone('undercover'), phone('graph'), phone('bus'), phone('tap', 4, 2), phone('relay', 4, 2)]) {
      expect(arcadeResultShown(state)).toBe(false);
      expect(arcadeResultShown(state, true)).toBe(true);
    }
    // Not for the host's or the shared screen's view, nor before the reveal, nor in Territory (its end screen is its own).
    expect(arcadeResultShown({ ...phone('hangman'), role: 'display' }, true)).toBe(false);
    expect(arcadeResultShown(phone('hangman', 4, 0, stage => { stage.revealed = false; }), true)).toBe(false);
    expect(arcadeResultShown(phone('tap', 4, 2, () => {}, 'territory'), true)).toBe(false);
  });
});

describe('the arcade result page lists what everyone did', () => {
  it('Hangman: each player’s letters, and whether they solved it', () => {
    const state = phone('hangman', 4, 0, stage => { for (const [index, side] of stage.minigame!.steps!.sides.entries()) side.own = { pattern: 'treasure', guessed: index === 3 ? ['x', 'z', 'q'] : ['t', 'r', 'e', 'a', 's', 'u'] }; });
    const html = text(draw(state));
    expect(html).toContain('Solved, 3 wrong · tried T R E A S U');
    expect(html).toContain('Hanged · tried X Z Q');
  });

  it('Undercover: each player’s role and word, their last vote and when they went out', () => {
    const state = phone('undercover', 4, 0, (stage, ids) => {
      const answer = stage.reveal!.answer as { undercover: { votes?: { playerId: string; votedId: string }[] } };
      answer.undercover.votes = [{ playerId: ids[0]!, votedId: ids[3]! }, { playerId: ids[3]!, votedId: ids[0]! }];
      stage.minigame!.undercover = { view: { order: ids, out: [{ playerId: ids[3]!, role: 'undercover', round: 2 }], round: 2, phase: 'done', speakerId: null, turnEndsAt: null, voters: [], voteEndsAt: null, last: null, guesserId: null, guessEndsAt: null, winner: 'civilians', tooFew: false } };
    });
    const html = text(draw(state));
    expect(html).toContain('Civilian · “Coffee” · voted Noor');
    expect(html).toContain('Undercover · “Tea” · voted Mila · out in round 2');
  });

  it('Draw the Graph: each player’s line as a small picture next to how far off it was', () => {
    const html = draw(phone('graph'));
    expect(html.match(/class="ar-thumb ar-graph"/g)).toHaveLength(4);
    expect(html).toContain('aria-label="Joris&#x27;s line"');
  });

  it('a round in teams: every team with its members, its result and the points each got', () => {
    const html = text(draw(phone('tap', 4, 2)));
    expect(html).toContain('Your team came 1st');
    expect(html).toMatch(/Jets \(you\) 163 taps Mila \d+, Sam \d+/);
    expect(html).toMatch(/Sharks 141 taps Joris \d+, Noor \d+/);
  });

  it('a duel: both players with the winner, and everyone else’s pick, right or wrong', () => {
    const state = phone('reaction', 4, 0, (stage, ids) => {
      Object.assign(stage, { kind: 'duel', minigame: null, reveal: { answer: null, awards: [{ playerId: ids[1]!, amountMilli: '10000' }, { playerId: ids[2]!, amountMilli: '1000' }], teamAwards: [] },
        duel: { duelistIds: [ids[1]!, ids[3]!], pick: 'random', bets: [], backers: [{ playerId: ids[1]!, ids: [ids[2]!] }, { playerId: ids[3]!, ids: [ids[0]!] }], placesMilli: [], betMilli: '1000', winnerId: ids[1]!, contest: { kind: 'game', game: 'rps', view: null } } });
    });
    expect(arcadeResultShown(state)).toBe(false); expect(arcadeResultShown(state, true)).toBe(true);
    const markup = draw(state); const html = text(markup);
    expect(html).toMatch(/1 .*Joris Won .*\+10 .*2 .*Noor Lost/);
    expect(html).toMatch(/Who picked whom Sam Picked Joris \+1 .*Mila \(you\) Picked Noor \+0/);
    expect(markup.match(/aria-label="Right"/g)).toHaveLength(1); expect(markup.match(/aria-label="Wrong"/g)).toHaveLength(1);
  });
});
