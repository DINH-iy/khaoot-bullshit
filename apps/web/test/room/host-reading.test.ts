import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '@party/contracts';
import { readyList } from '../../src/room/host/round/reading.js';
import { roundTool } from '../../src/room/host/round/which-tool.js';
import { hostPrimaryStep } from '../../src/room/host/primary-step.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const stage = (extra: object = {}) => ({ id: 'run', kind: 'minigame', status: 'ACTIVE', revealed: false, eligibleCount: 3, submittedCount: 0,
  explain: { text: null, auto: true, readyIds: ['a'] }, minigame: { game: 'tap-race', settings: {} }, ...extra }) as unknown as Stage;
const room = (current: Stage, status = 'RUNNING') => ({ tryout: false, view: { status, stage: current }, settings: {},
  players: ['a', 'b', 'c'].map(id => ({ id, displayName: id, connected: true })) }) as unknown as RoomSnapshot;
const texts = { t: (key: string) => key, h: (key: string) => key, poolText: (key: string) => key, playText: (key: string) => key };

describe('the host while the players read How it works', () => {
  it('has the text to read out loud, for a game, a duel and the maker’s own words, also while paused', () => {
    const duel = stage({ kind: 'duel', minigame: null, duel: { duelistIds: null, pick: 'host', bets: [], winnerId: null, contest: { kind: 'game', game: 'chess' } } });
    const own = stage({ kind: 'collect', minigame: null, explain: { text: 'House rules', readyIds: [] } });
    // No pair picker while a duel explains itself: the pair comes after.
    for (const now of [stage(), duel, own]) for (const status of ['RUNNING', 'PAUSED']) expect(roundTool(room(now, status), now)).toMatchObject({ kind: 'read', needsHost: false });
    const picking = { ...duel, explain: null } as unknown as Stage;
    expect(roundTool(room(picking), picking)).toMatchObject({ kind: 'duel', needsHost: true });
  });
  it('waits until the explanation is on screen: not on a title card, while teams are made or a game is drawn', () => {
    for (const before of [{ step: { side: 'before', name: 'title' } }, { teams: { forming: true, teams: [] } }, { minigameDraw: { drawn: null } }]) {
      const now = stage(before); expect(roundTool(room(now), now)).toBeNull();
    }
  });
  it('counts who is ready among the players still in the room', () => {
    const now = stage({ explain: { auto: true, text: null, readyIds: ['a', 'left'] }, eligibleCount: 3 });
    const { count, total, reading } = readyList(room(now), now);
    expect([count, total, reading.map(player => player.id)]).toEqual([1, 3, ['b', 'c']]);
  });
  it('starts now, or keeps the maker’s own words on a scene the host starts', () => {
    const sent: string[] = []; const step = (now: Stage) => hostPrimaryStep(room(now), texts as never, type => { sent.push(type); });
    const game = step(stage()); expect(game).toMatchObject({ kind: 'explain', label: 'Start now' }); game!.run(); expect(sent).toEqual(['stage.explained']);
    expect(step(stage({ explain: { text: 'House rules', readyIds: [] } }))).toMatchObject({ kind: 'explain', label: 'explain.start' });
  });
});
