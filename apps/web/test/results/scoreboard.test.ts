import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '@party/contracts';
import { ScoresResult } from '../../src/results/rounds/scores.js';
import { resultText } from '../../src/results/words.js';
import { sample } from '../../src/results/samples/minigames.js';

/** A room with these totals: players in order, and two teams of half the room each. */
function room(players: number[], teams: number[]): RoomSnapshot {
  const { state } = sample('tap', players.length, { teams: 0 }); const ids = state.players.map(player => player.id);
  return { ...state, view: { ...state.view, lastAwards: [], standings: ids.map((playerId, index) => ({ playerId, amountMilli: String(players[index]! * 1000) })),
    teamStandings: teams.map((points, index) => ({ teamId: `team-${index}`, name: `Team ${index + 1}`, color: '#E8505B', memberIds: ids.filter((_, at) => at % teams.length === index), celebration: null, amountMilli: String(points * 1000) })) } } as unknown as RoomSnapshot;
}
const draw = (state: RoomSnapshot, show: 'players' | 'teams' | 'both') => renderToStaticMarkup(createElement(ScoresResult, { state, show, heading: 'Stand', id: 'stand' }));
const lanes = (html: string) => [...html.matchAll(/data-fit="lane-value"[^>]*><b[^>]*>([^<]*)<\/b>/g)].map(found => found[1]);

describe('the scoreboard on the shared screen', () => {
  it('shows every score, also while nobody has points', () => {
    expect(lanes(draw(room([0, 0, 0, 0], []), 'players'))).toEqual(['0', '0', '0', '0']);
    expect(lanes(draw(room([0, 0, 0, 0], [0, 0]), 'both'))).toEqual(['0', '0']);
  });
  it('shows the teams with every player under them, most first', () => {
    const html = draw(room([1, 7, 3, 5], [4, 12]), 'both'); expect(lanes(html)).toEqual(['12', '4']);
    expect([...html.matchAll(/line-height:1\.2">([^<]*)<\/b><\/span>/g)].map(found => found[1])).toEqual(['7', '5', '3', '1']);
  });
  it('keeps the players\' points, and does not say nobody has any, while the teams have none', () => {
    const html = draw(room([1, 7, 3, 5], [0, 0]), 'both'); expect(html).toContain('>7</b>'); expect(html).not.toContain(resultText('scoresNone'));
  });
});
