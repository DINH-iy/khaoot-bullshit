import { describe, expect, it } from 'vitest';
import { leadersNow, newLeader, SceneAfterSchema } from '../src/index.js';

const rows = (...amounts: number[]) => amounts.map((amount, index) => ({ id: 'abcdef'[index]!, amountMilli: String(amount) }));
const given = (amounts: Record<string, number>) => new Map(Object.entries(amounts).map(([id, amount]) => [id, String(amount)]));

describe('who is in front', () => {
  it('is everybody with the most points, and nobody before there are any', () => {
    expect(leadersNow(rows(3000, 1000))).toEqual(['a']);
    expect(leadersNow(rows(3000, 3000, 1000))).toEqual(['a', 'b']);
    expect(leadersNow(rows(0, 0))).toEqual([]); expect(leadersNow(rows(-1000, -2000))).toEqual([]); expect(leadersNow([])).toEqual([]);
  });
  it('is new when someone was not in front before the scene', () => {
    expect(newLeader(rows(1000, 0), given({ a: 1000 }))).toBe(true); // the first points of the game
    expect(newLeader(rows(3000, 4000), given({ b: 2000 }))).toBe(true); // overtaken
    expect(newLeader(rows(3000, 3000), given({ b: 1000 }))).toBe(true); // caught up
    expect(newLeader(rows(4000, 3000), given({ a: 1000 }))).toBe(true); // out of a shared lead
    expect(newLeader(rows(1000, 3000), given({ a: -4000 }))).toBe(true); // the leader lost points
  });
  it('is not new when the same ones still lead', () => {
    expect(newLeader(rows(5000, 3000), given({ a: 1000, b: 2000 }))).toBe(false);
    expect(newLeader(rows(4000, 4000), given({ a: 1000, b: 1000 }))).toBe(false);
    expect(newLeader(rows(4000, 3000), given({}))).toBe(false);
    expect(newLeader(rows(0, 0), given({}))).toBe(false);
  });
  it('counts points beyond what a number holds exactly', () => {
    expect(newLeader([{ id: 'a', amountMilli: '9007199254740993' }, { id: 'b', amountMilli: '9007199254740992' }], new Map([['a', '2']]))).toBe(true);
  });
});
it('a leader step is always, or only when somebody new leads', () => {
  expect(SceneAfterSchema.parse({ leader: true })).toEqual({ leader: true });
  expect(SceneAfterSchema.parse({ leader: { when: 'new' } })).toEqual({ leader: { when: 'new' } });
  expect(SceneAfterSchema.safeParse({ leader: { when: 'always' } }).success).toBe(false);
  expect(SceneAfterSchema.safeParse({ points: { when: 'new' } }).success).toBe(false);
});
