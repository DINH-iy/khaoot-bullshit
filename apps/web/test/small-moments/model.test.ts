import type { RoomSnapshot } from '@party/contracts';
import { describe, expect, it } from 'vitest';
import type { Stage } from '../../src/results/model.js';
import { addedValue, withSettings, withStep } from '../../src/editor/scene/steps/step-model.js';
import { leadOf, scoredOf, sceneKind, whereInGame, type Step } from '../../src/small-moments/model.js';

const player = (id: string) => ({ id, displayName: id.toUpperCase(), avatar: null });
const room = (standings: Record<string, string>, teamStandings: Record<string, string> = {}, ids = ['a', 'b', 'c']) => ({ players: ids.map(player), view: { title: 'Friday', standings: Object.entries(standings).map(([playerId, amountMilli]) => ({ playerId, amountMilli })), teamStandings: Object.entries(teamStandings).map(([teamId, amountMilli]) => ({ teamId, amountMilli })) } }) as unknown as RoomSnapshot;
const stage = (extra: object = {}) => ({ kind: 'collect', prompt: 'Q?', input: { kind: 'choice', options: [] }, ...extra }) as unknown as Stage;
const step = (extra: object) => ({ side: 'after', name: 'points', index: 0, ...extra }) as unknown as Step;
const names = (rows: { person?: { id: string } | null }[]) => rows.map(row => row.person?.id);

describe('what the small moments show', () => {
  it('the points of everybody in the room, 0 too, in the order of the scores', () => {
    const { rows, teams } = scoredOf(room({ a: '5000', b: '9000', gone: '99000' }), stage(), step({ awards: [{ playerId: 'a', amountMilli: '2000' }, { playerId: 'gone', amountMilli: '1000' }] }));
    expect(teams).toBe(false); expect(names(rows.map(row => row.entrant))).toEqual(['b', 'a', 'c']);
    expect(rows.map(row => [row.given, row.total])).toEqual([['0', '9000'], ['2000', '5000'], ['0', '0']]);
  });
  it('who leads: new, still, shared, or nobody', () => {
    const awards = [{ playerId: 'a', amountMilli: '3000' }];
    const fresh = leadOf(room({ a: '7000', b: '5000' }), stage(), step({ awards }));
    expect(fresh).toMatchObject({ fresh: true, total: '7000', teams: false, next: { behind: '2000' } }); expect(names(fresh.leaders)).toEqual(['a']);
    expect(leadOf(room({ a: '9000', b: '5000' }), stage(), step({ awards })).fresh).toBe(false);
    const shared = leadOf(room({ a: '5000', b: '5000' }), stage(), step({ awards })); expect(names(shared.leaders)).toEqual(['a', 'b']); expect(shared.next).toBeNull();
    expect(leadOf(room({}), stage(), step({ awards: [] }))).toMatchObject({ leaders: [], next: null });
    expect(leadOf(room({}, {}, []), stage(), step({}))).toMatchObject({ leaders: [], next: null });
  });
  it('counts questions where the room does, else scenes, and shows no dots when the end is not certain', () => {
    const state = room({}); const asked = { ...state, questionNumber: { number: 4, count: 10 } } as RoomSnapshot;
    expect(whereInGame(asked, step({ scene: { number: 6, count: 14 } }))).toEqual({ text: 'Question 4 of 10', at: { number: 4, count: 10 } });
    expect(whereInGame(state, step({ scene: { number: 6, count: 14 } }))?.text).toBe('Scene 6 of 14');
    expect(whereInGame(state, step({ scene: { number: 6, count: null } }))?.at).toBeNull();
    expect(whereInGame(state, step({}))).toBeNull();
  });
  it('names the kind of scene', () => {
    expect(sceneKind(stage()).name).toBe('Quiz'); expect(sceneKind(stage({ media: { kind: 'audio' } })).name).toBe('Music');
    expect(sceneKind(stage({ input: { kind: 'drawing' } })).name).toBe('Drawing');
  });
});
it('a leader step added in the editor shows when somebody new leads; one a game has stays always', () => {
  const leader = { side: 'after', name: 'leader' } as const; const added = withStep({ kind: 'collect' } as never, leader, addedValue(leader));
  expect(added).toMatchObject({ after: { leader: { when: 'new' } } });
  expect(withSettings(added, leader, { when: undefined })).toMatchObject({ after: { leader: true } });
  expect(addedValue({ side: 'after', name: 'points' })).toBe(true);
});
