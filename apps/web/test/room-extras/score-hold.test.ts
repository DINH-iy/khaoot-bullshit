import { describe, expect, it } from 'vitest';
import { EventCueSettingsSchema, type RoomSnapshot } from '@party/contracts';
import { holdKey, holdSeconds, MAX_HOLD_SECONDS, scoreboardKey, scoresCue, UNKNOWN_HOLD_SECONDS, finaleCue } from '../../src/room-extras/score-hold.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const stage = (fields: Partial<Stage>) => ({ id: 'run-1', kind: 'collect', status: 'ACTIVE', ...fields }) as Stage;
const room = (game: object | undefined, scene: object | undefined) =>
  ({ settings: { eventCues: game }, view: { music: scene ? { scene: { cues: scene } } : null } }) as unknown as RoomSnapshot;

// The owner (15 Dec 2026): a drumroll before a scoreboard, chosen for the whole game or only for one scoreboard.
describe('a sound before the scoreboard', () => {
  it('is silent unless chosen, and old games without it still load', () => {
    expect(holdSeconds(undefined)).toBe(0);
    expect(holdSeconds('default')).toBe(0);
    expect(holdSeconds('off')).toBe(0);
    expect(EventCueSettingsSchema.parse({ open: 'drumroll', reveal: 'off' })).toEqual({ open: 'drumroll', reveal: 'off' });
    expect(EventCueSettingsSchema.parse({ scores: 'drumroll' })).toEqual({ scores: 'drumroll' });
  });
  it('lets the rows in when the sound has built up: a drumroll on its crash, a trimmed sound after its length', () => {
    expect(holdSeconds('drumroll')).toBe(1.55);
    expect(holdSeconds({ kind: 'media', id: '5a1f0c1e-0000-4000-8000-000000000001', label: 'Roll', length: 2.5 })).toBe(2.5);
    expect(holdSeconds({ kind: 'media', id: '5a1f0c1e-0000-4000-8000-000000000001', label: 'Long', length: 12 })).toBe(MAX_HOLD_SECONDS);
    // A whole file or one from a folder: every screen waits the same, as none knows its length.
    expect(holdSeconds({ kind: 'media', id: '5a1f0c1e-0000-4000-8000-000000000001', label: 'Whole' })).toBe(UNKNOWN_HOLD_SECONDS);
    expect(holdSeconds({ kind: 'folder', folder: 'Drumrolls' })).toBe(UNKNOWN_HOLD_SECONDS);
  });
  it('comes with a Scoreboard scene and the Scoreboard step after a reveal, not with other scenes or steps', () => {
    expect(scoreboardKey(stage({ kind: 'scoreboard' }))).toBe('scene:run-1');
    expect(scoreboardKey(stage({ kind: 'scoreboard', status: 'CLOSED' }))).toBeNull();
    expect(scoreboardKey(stage({ step: { side: 'after', name: 'scores' } }))).toBe('step:run-1');
    expect(scoreboardKey(stage({ step: { side: 'before', name: 'scores' } }))).toBeNull();
    expect(scoreboardKey(stage({ step: { side: 'after', name: 'leader' } }))).toBeNull();
    expect(scoreboardKey(stage({}))).toBeNull();
  });
  it("follows the scene's own choice over the game's, so one scoreboard can have it and the others not", () => {
    expect(scoresCue(room({ scores: 'drumroll' }, undefined))).toBe('drumroll');
    expect(scoresCue(room({ scores: 'drumroll' }, { scores: 'off' }))).toBe('off');
    expect(scoresCue(room(undefined, { scores: 'drumroll' }))).toBe('drumroll');
    expect(scoresCue(room({ scores: 'fanfare' }, { scores: 'default' }))).toBe('fanfare');
  });
});

// The owner (15 Dec 2026): a sound of the author's own before the end screen, which waits for it (the Winner sound plays as it shows).
describe('a sound before the end screen', () => {
  const ended = (game: object | undefined, scene?: object) => ({ ...room(game, scene), view: { ...room(game, scene).view, status: 'FINISHED', stage: null } }) as unknown as RoomSnapshot;
  it('holds the end screen once the game has finished, and nothing else at that point', () => {
    expect(holdKey(ended({ winner: 'drumroll' }))).toBe('finale');
    expect(holdKey({ ...room(undefined, undefined), view: { status: 'RUNNING', stage: stage({ kind: 'scoreboard' }) } } as unknown as RoomSnapshot)).toBe('scene:run-1');
  });
  it("waits only when one is chosen (a Winner sound alone shows the podium at once), the last scene's own first", () => {
    expect(holdSeconds(finaleCue(ended(undefined)))).toBe(0);
    expect(holdSeconds(finaleCue(ended({ winner: 'fanfare' })))).toBe(0);
    const roll = { kind: 'media', id: '5a1f0c1e-0000-4000-8000-000000000001', label: 'Roll', length: 2.5 } as const;
    expect(holdSeconds(finaleCue(ended({ finale: roll })))).toBe(2.5);
    expect(finaleCue(ended({ finale: roll }, { finale: 'drumroll' }))).toBe('drumroll');
    expect(finaleCue(ended({ finale: roll }, { finale: 'default' }))).toEqual(roll);
  });
});
