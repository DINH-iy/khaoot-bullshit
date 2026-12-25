import { describe, expect, it } from 'vitest';
import { rightOf } from '../../src/small-moments/right.js';

type Step = Parameters<typeof rightOf>[0];
type Teams = Parameters<typeof rightOf>[1];

const teams = { teams: { teams: [
  { teamId: 'red', memberIds: ['ada', 'ben'] },
  { teamId: 'blue', memberIds: ['cas'] },
] } } as unknown as Teams;

describe('Who got it right', () => {
  it('lists the players the scene gave points, leaving out those it gave none', () => {
    const step = { side: 'after', name: 'right', index: 0, awards: [{ playerId: 'cas', amountMilli: '10000' }, { playerId: 'ada', amountMilli: '5000' }, { playerId: 'ben', amountMilli: '0' }] } as unknown as Step;
    expect(rightOf(step, { teams: undefined } as unknown as Teams).right.map(award => award.playerId)).toEqual(['cas', 'ada']);
  });

  it('in a team round that gives the teams their points, counts everyone in a team that scored', () => {
    const step = { side: 'after', name: 'right', index: 0, awards: [], teamAwards: [{ teamId: 'blue', amountMilli: '0' }, { teamId: 'red', amountMilli: '10000' }] } as unknown as Step;
    expect(rightOf(step, teams).right).toEqual([{ playerId: 'ada', amountMilli: '10000' }, { playerId: 'ben', amountMilli: '10000' }]);
  });

  it('still says nobody when no team scored', () => {
    const step = { side: 'after', name: 'right', index: 0, awards: [], teamAwards: [{ teamId: 'red', amountMilli: '0' }] } as unknown as Step;
    expect(rightOf(step, teams).right).toEqual([]);
  });
});
