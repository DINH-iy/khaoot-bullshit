import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '@party/contracts';
import data from '../../src/i18n/texts.json' with { type: 'json' };
import { labelFor } from '../../src/results/labels.js';
import { resultOf, type Answer } from '../../src/results/model.js';
import { minigameGap, minigameOff, minigameShort } from '../../src/minigames/shared/result-label.js';
import { minigameTitle } from '../../src/results/titles.js';
import { KEYS, sample } from '../../src/results/samples/minigames.js';

const make = (key: string, count: number, options?: Parameters<typeof sample>[2]) => { const { state, answer } = sample(key, count, options); return resultOf(state, state.view.stage!, answer as Answer); };
const title = (key: string, count: number, options?: Parameters<typeof sample>[2]) => minigameTitle(make(key, count, options), 6);

describe('the title of a result', () => {
  it('names one winner', () => {
    expect(title('reaction', 4)).toBe('Mila was quickest'); expect(title('clap', 4)).toBe('Mila never missed'); expect(title('speed', 4)).toBe('Joris found the way first');
    expect(title('brick', 4)).toBe('Sam cleared it all'); expect(title('dots', 4)).toBe('Mila was spot on'); expect(title('clock', 4)).toBe('Mila was closest'); expect(title('bus', 4)).toBe('Mila drove without a sip');
    expect(title('doors', 4)).toBe('The 10 was behind door 2'); expect(title('undercover', 4)).toBe('You caught Noor!'); expect(title('undercover', 4, { kind: 'fooled' })).toBe('Noor fooled you all!');
  });
  it('says a tie for two and counts from three, small numbers in words', () => {
    expect(title('tap', 2, { kind: 'all' })).toBe('A tie!'); expect(title('tap', 3, { kind: 'all' })).toBe('Three share first place'); expect(title('reaction', 5, { kind: 'all' })).toBe('Five equally quick');
    expect(title('dots', 9, { kind: 'all' })).toBe('Nine of you were spot on'); expect(title('clap', 10, { kind: 'all' })).toBe('10 of you never missed'); expect(title('majority', 4, { kind: 'tie' })).toBe('Two against two!');
  });
  it('has words for nobody', () => {
    expect(title('reaction', 4, { kind: 'none' })).toBe('Too early, all of you!'); expect(title('cut', 4, { kind: 'noplay' })).toBe('Nobody cut'); expect(title('brick', 4, { kind: 'noplay' })).toBe('Nobody played this one'); expect(title('roulette', 4, { kind: 'none' })).toBe('The house wins');
  });
  it('has something to say for every game, with any number of players', () => {
    for (const key of Object.keys(KEYS)) for (const count of [1, 2, 3, 4, 5, 6, 12, 13, 30, 100]) { const text = title(key, count, { teams: key === 'relay' ? 3 : 0 }); expect(text, `${key} ${count}`).toMatch(/\S/); expect(text).not.toMatch(/[{}]|undefined/); }
  });
  it('never says his, her or a possessive after a name, and is there in every language', () => {
    for (const [key, versions] of Object.entries(data.texts as Record<string, Record<string, string>>)) if (key.startsWith('result-screen.')) {
      expect(Object.keys(versions).sort(), key).toEqual(['de', 'en', 'nl', 'ro']); expect(versions['en']).not.toMatch(/\b(his|her)\b|\{\w+\}[’']s/i);
      for (const text of Object.values(versions)) expect([...text.matchAll(/\{\w+\}/g)].map(String).sort(), key).toEqual([...versions['en']!.matchAll(/\{\w+\}/g)].map(String).sort());
    }
  });
});

describe('who stands on a result', () => {
  it('Speed run: keeps who set off but did not reach the flag, furthest first, and leaves out who never moved', () => {
    const { state, answer } = sample('speed', 4); const stage = state.view.stage!; const [won, far, near, still] = state.players.map(player => player.id); const ids = [won, near, far, still];
    const steps = { sides: ids.map(id => ({ teamId: null, playerId: id!, name: '', step: id === still ? 0 : 3, options: null, result: null, captainId: null, voteEndsAt: null, votes: [], voters: [], view: { cell: id === won ? 34 : id === far ? 27 : 0 } })) };
    const played = { ...stage, minigame: { ...stage.minigame!, settings: {}, steps } } as unknown as typeof stage; const only = (entries: Answer['entries']) => ({ ...answer, entries }) as Answer;
    const result = resultOf(state, played, only([{ playerId: won!, teamId: null, value: 5200, place: 1 }])); const label = labelFor(result);
    expect(result.entrants.map(entrant => entrant.key)).toEqual([won, far, near]); expect(result.entrants.slice(1).map(label)).toEqual(['No finish', 'No finish']); expect(result.winners).toHaveLength(1);
    expect(minigameTitle(resultOf(state, played, only([])), 6)).toBe('Nobody found the way');
  });
  it('Hangman: keeps who was still guessing, a player or a team', () => {
    for (const teams of [0, 2]) { const { state, answer } = sample('hangman', 4, { teams }); const stage = state.view.stage!; const [won, busy] = state.players.map(player => player.id); const own = (index: number) => teams ? { teamId: stage.teams!.teams[index]!.teamId, playerId: null } : { teamId: null, playerId: [won, busy][index]! };
      const steps = { sides: [0, 1].map(index => ({ ...own(index), step: 3, view: { mask: '__e_____', found: 1, wrong: 2, lives: 8, solved: index === 0, hanged: false } })) };
      const played = { ...stage, minigame: { ...stage.minigame!, steps } } as unknown as typeof stage; const result = resultOf(state, played, { ...answer as Answer, entries: [{ ...own(0), value: 2, place: 1 }] } as Answer);
      expect(result.entrants).toHaveLength(2); expect(result.entrants[1]).toMatchObject({ place: null, winner: false }); expect(result.entrants[1]!.key).toBe(teams ? own(1).teamId : own(1).playerId); }
  });
  it('says shortly how far off a team was, and how far behind a player is', () => {
    const cut = make('cut', 6, { teams: 2 }); expect(labelFor(cut)({ ...cut.entrants[0]!, entry: { playerId: null, teamId: 'x', value: 150, place: 1 } })).toBe('15% off');
    const clock = { targetMs: 4000 } as never; expect(minigameGap('stop-clock', 4010, 3850, clock)).toBe('0.14 s'); expect(minigameGap('reaction', 249, 280, {} as never)).toBe('31 ms');
    expect(minigameGap('draw-the-graph', 2426, 3113, {} as never)).toBe('6.87%'); expect(minigameGap('match-the-angle', 876, 980, {} as never)).toBe('10.4°'); expect(minigameGap('lucky-doors', 1, 2, {} as never)).toBeNull();
    expect(minigameShort('cut-the-line', 110, {} as never)).toBe('11%'); expect(minigameShort('stop-clock', minigameOff('stop-clock', 3850, clock), clock)).toBe('0.15 s'); expect(minigameOff('match-the-angle', 370, {} as never)).toBe(370);
  });
  it('has everyone once, best first, with the server’s points; nothing for no points', () => {
    for (const key of Object.keys(KEYS)) for (const count of [1, 4, 30]) { if (key === 'relay') continue; const { entrants } = make(key, count); expect(entrants).toHaveLength(count); expect(new Set(entrants.map(entrant => entrant.key)).size).toBe(count); expect(entrants.every(entrant => entrant.milli !== '0')).toBe(true); }
    expect(make('tap', 4).entrants.map(entrant => [entrant.name, entrant.milli])).toEqual([['Mila', '10000'], ['Joris', '6000'], ['Sam', '3000'], ['Noor', null]]);
  });
  it('keeps two players with one name apart', () => {
    const { state, answer } = sample('tap', 4); state.players[1]!.displayName = 'Mila'; const { entrants } = resultOf(state, state.view.stage!, answer as Answer); expect(entrants.filter(entrant => entrant.name === 'Mila')).toHaveLength(2);
  });
  it('orders who did not clear the bricks by how far they got, without a crown', () => {
    const { entrants, winners } = make('brick', 4); expect(entrants.map(entrant => entrant.name)).toEqual(['Sam', 'Mila', 'Noor', 'Joris']); expect(winners.map(entrant => entrant.name)).toEqual(['Sam']); expect(entrants.map(labelFor(make('brick', 4)))).toEqual(['41.20 s', '3 left', '8 left', '14 left']);
  });
  it('gives the lanes to the teams when their results are combined', () => { const result = make('tap', 6, { teams: 2 }); expect(result.combined).toBe(true); expect(result.entrants.map(entrant => entrant.team?.members.length)).toEqual([3, 3]); });
  it('keeps a former player on the screen', () => { const { state, answer } = sample('tap', 4); const gone = { ...state, players: state.players.slice(1) } as RoomSnapshot; expect(resultOf(gone, gone.view.stage!, answer as Answer).entrants).toHaveLength(4); });
});
