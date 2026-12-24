import { describe, expect, it } from 'vitest';
import { EventCueSettingsSchema, type RoomSnapshot } from '@party/contracts';
import { afterRevealSound, holdKey, holdSeconds, MAX_HOLD_SECONDS, revealCue, revealHoldAt, type RevealTrack, scoreboardKey, scoresCue, UNKNOWN_HOLD_SECONDS, finaleCue } from '../../src/room-extras/score-hold.js';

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

// The owner (21 Dec 2026): a reveal waits for its sound, as a scoreboard does, so a drumroll does not play over the answer.
describe('a sound before the reveal', () => {
  const at = (revealed: boolean, fields: Record<string, unknown> = {}) => ({
    role: 'display', displayConnected: true, settings: { eventCues: { reveal: 'drumroll' } },
    view: { status: 'RUNNING', music: null, stage: { id: 'run-1', kind: 'collect', status: 'CLOSED', revealed, reveal: revealed ? { answer: { kind: 'text' } } : null } }, ...fields,
  }) as unknown as RoomSnapshot;
  const track = (): RevealTrack => ({ before: null, decided: null, until: 0 });

  it("follows the scene's own choice, then the game's, then the room's reveal sound", () => {
    expect(revealCue(room({ reveal: 'drumroll' }, { reveal: 'off' }))).toBe('off');
    expect(revealCue(room({ reveal: 'drumroll' }, { reveal: 'default' }))).toBe('drumroll');
    expect(revealCue({ settings: { revealSound: 'percussion' }, view: { music: null } } as unknown as RoomSnapshot)).toBe('percussion');
    expect(revealCue({ settings: {}, view: { music: null } } as unknown as RoomSnapshot)).toBe('default');
  });
  it('keeps showing the round as it was until the drumroll has built up, then the reveal', () => {
    const seen = track(); const before = at(false); const after = at(true);
    expect(revealHoldAt(seen, before, 0)).toMatchObject({ shown: before, held: false });
    expect(revealHoldAt(seen, after, 100)).toMatchObject({ shown: before, held: true, wait: 1550 });
    expect(revealHoldAt(seen, after, 1000)).toMatchObject({ shown: before, held: true });
    expect(revealHoldAt(seen, after, 1700)).toMatchObject({ shown: after, held: false });
  });
  it('shows a reveal at once when the screen opened on it, the sound is silent, or sounds are off', () => {
    expect(revealHoldAt(track(), at(true), 0).held).toBe(false);
    for (const settings of [{ eventCues: { reveal: 'off' } }, { eventCues: { reveal: 'drumroll' }, eventSounds: false }, {}]) {
      const seen = track(); revealHoldAt(seen, at(false, { settings }), 0);
      expect(revealHoldAt(seen, at(true, { settings }), 10).held).toBe(false);
    }
  });
  it("does not hold the host's own screen when the shared screen is elsewhere, but does when the host's screen is the room's", () => {
    const host = (displayConnected: boolean) => { const seen = track(); revealHoldAt(seen, at(false, { role: 'host', displayConnected }), 0); return revealHoldAt(seen, at(true, { role: 'host', displayConnected }), 10).held; };
    expect(host(true)).toBe(false);
    expect(host(false)).toBe(true);
  });
  it('lets go as soon as the host moves on to the next scene', () => {
    const seen = track(); revealHoldAt(seen, at(false), 0); revealHoldAt(seen, at(true), 10);
    const next = { ...at(false), view: { ...at(false).view, stage: { ...at(false).view.stage!, id: 'run-2' } } } as RoomSnapshot;
    expect(revealHoldAt(seen, next, 20)).toMatchObject({ shown: next, held: false });
  });
  it("starts the result cards' timer after the sound on every screen, so the first card is not cut short", () => {
    const cards = at(true); (cards.view.stage as { resultCards?: unknown }).resultCards = { mode: 5, revealedAt: '2026-12-21T20:00:00.000Z', index: 0 };
    expect(afterRevealSound(cards).view.stage?.resultCards?.revealedAt).toBe('2026-12-21T20:00:01.550Z');
    const waiting = at(false); expect(afterRevealSound(waiting)).toBe(waiting);
  });
  it("starts a map round's reveal after the sound, but plays a step the host presses later at once", () => {
    const revealedAt = '2026-12-24T20:00:00.000Z';
    const map = (geoReveal: object) => { const state = at(true); Object.assign(state.view.stage!, { geoReveal, reveal: { answer: { kind: 'minigame' }, at: revealedAt } }); return afterRevealSound(state).view.stage?.geoReveal; };
    expect(map({ step: 1, since: revealedAt })).toEqual({ step: 1, since: '2026-12-24T20:00:01.550Z' });
    const pressed = { step: 1, since: '2026-12-24T20:00:09.000Z', through: true };
    expect(map(pressed)).toEqual(pressed);
  });
});
