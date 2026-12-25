import { describe, expect, it } from 'vitest';
import { ARCADE_GEO_PLAYS, HEAD_TO_HEAD_KEYS, MINIGAME_KEYS, SOLO_MINIGAMES, TAP_PLAYS, TEAM_MINIGAMES, arcadeSettings, geoNoBorders, type SessionView } from '@party/contracts';
import { arcadeDefinition, arcadeRoundFits, territoryDefinition } from '../../src/arcade/definition.js';
import { aloneNames, territoryDue } from '../../src/arcade/rounds.js';
import { roundResults } from '../../src/arcade/results.js';
import { assertExecutable } from '../../src/game/definition.js';

const ids = { a: '00000000-0000-4000-8000-00000000000a', b: '00000000-0000-4000-8000-00000000000b', c: '00000000-0000-4000-8000-00000000000c', red: '00000000-0000-4000-8000-0000000000e1', blue: '00000000-0000-4000-8000-0000000000e2' };
const seats = [{ memberId: 'm-a', playerId: ids.a, personId: 'p-a' }, { memberId: 'm-b', playerId: ids.b, personId: null }, { memberId: 'm-c', playerId: ids.c, personId: null }];
const viewWith = (stage: Record<string, unknown>) => ({ stage }) as unknown as SessionView;

describe('arcade rounds', () => {
  it('makes a playable one-scene game of every minigame: alone where possible, in teams unless it is always played alone', () => {
    for (const game of MINIGAME_KEYS) {
      expect(arcadeRoundFits(game, null)).toBe(!TEAM_MINIGAMES.includes(game));
      expect(arcadeRoundFits(game, { count: 2, formation: 'random' })).toBe(!SOLO_MINIGAMES.includes(game));
      if (arcadeRoundFits(game, null)) expect(() => assertExecutable(arcadeDefinition(game, null))).not.toThrow();
      for (const formation of ['random', 'players'] as const) expect(() => assertExecutable(arcadeDefinition(game, { count: 2, formation }))).not.toThrow();
    }
  });

  it("plays with the leader's settings for a game, and refuses settings that do not fit it", () => {
    const stopClock = arcadeSettings('stop-clock', { seconds: 45, values: { targetMs: 7000 } });
    expect(stopClock).toEqual({ seconds: 45, values: { targetMs: 7000, visibleMs: 3000 } });
    expect(arcadeDefinition('stop-clock', null, undefined, true, stopClock).nodes[0]?.stages[0]).toMatchObject({ durationMs: 45_000, settings: { targetMs: 7000, visibleMs: 3000 } });
    const pool = arcadeSettings('eight-ball', { values: { felt: 'blue', shotSeconds: 15 } });
    expect(() => assertExecutable(arcadeDefinition('eight-ball', null, undefined, true, pool))).not.toThrow();
    expect(arcadeDefinition('eight-ball', null, undefined, true, pool).nodes[0]?.stages[0]).toMatchObject({ contest: { kind: 'game', game: 'eight-ball', settings: { felt: 'blue', shotSeconds: 15 } } });
    // Out of range, a duel with a round time, or an unknown setting: no round.
    expect(arcadeSettings('stop-clock', { values: { targetMs: 3000, visibleMs: 5000 } })).toBeNull();
    expect(arcadeSettings('rps', { seconds: 30 })).toBeNull();
    expect(arcadeSettings('tap-race', { values: { speed: 2 } })).toBeNull();
    // The chart and a speed-run course are never set from the arcade's settings.
    expect(arcadeSettings('draw-the-graph', { values: { graph: { visible: [1, 2] } } })?.values).not.toHaveProperty('graph');
    // Every game plays with its standard settings.
    for (const game of [...MINIGAME_KEYS, ...HEAD_TO_HEAD_KEYS]) expect(arcadeSettings(game)).not.toBeNull();
  });

  it('explains the game the first time and skips that when the round is played again', () => {
    for (const game of MINIGAME_KEYS) {
      const teams = arcadeRoundFits(game, null) ? null : { count: 2, formation: 'random' as const };
      expect(arcadeDefinition(game, teams).nodes[0]?.stages[0]?.explain).toEqual({});
      const again = arcadeDefinition(game, teams, undefined, false);
      expect(() => assertExecutable(again)).not.toThrow();
      expect(again.nodes[0]?.stages[0]?.explain).toBeUndefined();
    }
  });

  it('starts each head-to-head game with a random pair', () => {
    for (const game of HEAD_TO_HEAD_KEYS) {
      expect(arcadeRoundFits(game, null)).toBe(true);
      expect(arcadeRoundFits(game, { count: 2, formation: 'random' })).toBe(false);
      const definition = arcadeDefinition(game, null);
      expect(() => assertExecutable(definition)).not.toThrow();
      expect(definition.nodes[0]?.stages[0]).toMatchObject({ kind: 'duel', pick: 'random', contest: { kind: 'game', game } });
      // How it works before the betting, the first time only.
      expect(definition.nodes[0]?.stages[0]).toHaveProperty('ready', true);
      expect(arcadeDefinition(game, null, undefined, false).nodes[0]?.stages[0]).not.toHaveProperty('ready');
    }
  });

  it('explains Territory once, before its first turn, and not when it is played again', () => {
    const teams = { count: 2, formation: 'random' as const };
    expect(territoryDefinition({}, teams, null).territory).toHaveProperty('ready', true);
    expect(territoryDefinition({}, teams, null, false).territory).not.toHaveProperty('ready');
  });

  it('records the winner and the correct spectator votes, with no personal best for a duel', () => {
    const view = viewWith({ duel: { duelistIds: [ids.a, ids.b], winnerId: ids.b },
      reveal: { awards: [{ playerId: ids.b, amountMilli: '10000' }, { playerId: ids.c, amountMilli: '1000' }] } });
    expect(roundResults(view, 'eight-ball', seats)).toEqual([
      { memberId: 'm-a', personId: 'p-a', place: 2, pointsMilli: 0n, value: null, bestKey: null },
      { memberId: 'm-b', personId: null, place: 1, pointsMilli: 10000n, value: null, bestKey: null },
      { memberId: 'm-c', personId: null, place: null, pointsMilli: 1000n, value: null, bestKey: null },
    ]);
  });

  it('records nothing for a round whose results were never shown', () => {
    expect(roundResults(viewWith({ reveal: null, teams: null }), 'tap-race', seats)).toEqual([]);
  });

  it('takes each player’s own place and points alone, with a comparable best only for ranked results', () => {
    const view = viewWith({ teams: null, reveal: { teamAwards: [], awards: [{ playerId: ids.a, amountMilli: '10000' }, { playerId: ids.b, amountMilli: '6000' }],
      answer: { kind: 'minigame', game: 'tap-race', doorsMilli: null, entries: [{ playerId: ids.a, teamId: null, value: 70, place: 1 }, { playerId: ids.b, teamId: null, value: 50, place: 2 }] } } });
    expect(roundResults(view, 'tap-race', seats)).toEqual([
      { memberId: 'm-a', personId: 'p-a', place: 1, pointsMilli: 10000n, value: 70, bestKey: -70 },
      { memberId: 'm-b', personId: null, place: 2, pointsMilli: 6000n, value: 50, bestKey: -50 },
      // Did not play: a round played, nothing more.
      { memberId: 'm-c', personId: null, place: null, pointsMilli: 0n, value: null, bestKey: null }]);
  });

  it('gives team members their team’s place and keeps team rounds out of the best results', () => {
    const view = viewWith({ teams: { forming: false, teams: [{ teamId: ids.red, memberIds: [ids.a, ids.b] }, { teamId: ids.blue, memberIds: [ids.c] }] },
      reveal: { teamAwards: [], awards: [{ playerId: ids.a, amountMilli: '10000' }, { playerId: ids.b, amountMilli: '10000' }],
        answer: { kind: 'minigame', game: 'reaction', doorsMilli: null, entries: [
          { playerId: null, teamId: ids.blue, value: 300, place: 2 }, { playerId: null, teamId: ids.red, value: 250, place: 1 },
          { playerId: ids.a, teamId: ids.red, value: 250, place: null }, { playerId: ids.c, teamId: ids.blue, value: 300, place: null }] } } });
    expect(roundResults(view, 'reaction', seats)).toEqual([
      { memberId: 'm-a', personId: 'p-a', place: 1, pointsMilli: 10000n, value: 250, bestKey: null },
      { memberId: 'm-b', personId: null, place: 1, pointsMilli: 10000n, value: null, bestKey: null },
      { memberId: 'm-c', personId: null, place: 2, pointsMilli: 0n, value: 300, bestKey: null }]);
  });

  describe('map games (page 49)', () => {
    it('always draws the places live on the server, so the leader playing along never knows them', () => {
      for (const play of ARCADE_GEO_PLAYS) {
        const values = play === 'pin' ? {} : play === 'count' ? { count: { ask: 'people' } } : { play };
        const round = arcadeSettings('where-in-the-world', { values })!;
        expect(round.values['draw']).toMatchObject({ live: true });
        expect(round.values['clue']).toBe('name');
        expect(() => assertExecutable(arcadeDefinition('where-in-the-world', null, undefined, true, round))).not.toThrow();
      }
    });

    it('leaves out places picked by hand, players\' photos, spare places and own numbers the leader sends along', () => {
      const answer = { kind: 'spot', at: { lat: 48.8566, lon: 2.3522 }, name: 'Paris' };
      const round = arcadeSettings('where-in-the-world', { values: { answer, places: [{ answer }], players: { add: true }, spares: [{ answer }], clue: 'photo', street: { who: 'everyone' },
        count: { ask: 'own' }, draw: { pack: 'capitals', count: 99, live: false, area: 'europe', level: 'hard' } } })!;
      const json = JSON.stringify(round.values);
      expect(json).not.toContain('Paris');
      expect(round.values).not.toHaveProperty('places'); expect(round.values).not.toHaveProperty('players'); expect(round.values).not.toHaveProperty('spares'); expect(round.values).not.toHaveProperty('street');
      expect(round.values['draw']).toEqual({ pack: 'capitals', area: 'europe', level: 'hard', count: 10, live: true });
      expect(round.values['count']).toEqual({ ask: 'people' });
    });

    it('only draws from packs that fit the game, with its standard number of places', () => {
      expect(arcadeSettings('where-in-the-world', { values: { play: 'flag', draw: { pack: 'world-cities' } } })!.values['draw']).toMatchObject({ pack: 'countries', count: 5 });
      expect(arcadeSettings('where-in-the-world', { values: { play: 'paint' } })!.values['draw']).toMatchObject({ pack: 'areas', count: 3 });
      expect(arcadeSettings('where-in-the-world')!.values['draw']).toEqual({ pack: 'world-cities', level: 'medium', count: 5, live: true });
    });

    it('shows the answer as soon as everyone is in or time is up, with no host to reveal it', () => {
      expect(arcadeDefinition('where-in-the-world', null).autoRevealSeconds).toBe(0);
      expect(arcadeDefinition('reaction', null).autoRevealSeconds).toBeUndefined();
    });

    it('counts every place of a map round: the room\'s totals, ranked, and no best result to compare', () => {
      const view = { stage: { reveal: { answer: { kind: 'minigame', game: 'where-in-the-world', entries: [] }, awards: [{ playerId: ids.a, amountMilli: '900000' }], teamAwards: [] },
        minigame: { geoPlace: { index: 4, count: 5 } }, teams: null },
        standings: [{ playerId: ids.a, amountMilli: '4120000' }, { playerId: ids.b, amountMilli: '4310000' }, { playerId: ids.c, amountMilli: '4120000' }], teamStandings: [] } as unknown as SessionView;
      expect(roundResults(view, 'where-in-the-world', seats)).toEqual([
        { memberId: 'm-a', personId: 'p-a', place: 2, pointsMilli: 4_120_000n, value: null, bestKey: null },
        { memberId: 'm-b', personId: null, place: 1, pointsMilli: 4_310_000n, value: null, bestKey: null },
        { memberId: 'm-c', personId: null, place: 2, pointsMilli: 4_120_000n, value: null, bestKey: null },
      ]);
    });
  });
});

describe('Territory as one game in the arcade (page 49, boards 16–22)', () => {
  it('its settings fill in the standard, and leave nothing else in', () => {
    expect(arcadeSettings('territory')).toEqual({ seconds: null, values: { map: 'europe', turns: 10, battles: true, seconds: 20, questions: 'all' } });
    expect(arcadeSettings('territory', { values: { map: 'asia', turns: 4, questions: 'flag' } })!.values).toMatchObject({ map: 'asia', turns: 4, questions: 'flag' });
    expect(arcadeSettings('territory', { values: { turns: 99 } })).toBeNull();
    expect(arcadeSettings('territory', { values: { secret: 'x' } })).toBeNull();
  });
  it('is one turn question per turn, in teams made once that stay, with Territory after each and picking in turn', () => {
    const definition = territoryDefinition({ turns: 4, questions: 'all', map: 'asia' }, { count: 3, formation: 'random' }, null);
    expect(() => assertExecutable(definition)).not.toThrow();
    expect(definition.nodes).toHaveLength(4);
    expect(definition).toMatchObject({ autoRevealSeconds: 0, territory: { map: 'asia', picks: 'turns', battleSeconds: 20 } });
    const stages = definition.nodes.map(node => node.stages[0]!) as unknown as { game: string; settings: { play?: string; draw: { count: number; live: boolean; area?: string } }; play: { lineup: { kind: string } }; after: unknown }[];
    expect(stages.map(stage => stage.settings.play)).toEqual(['flag', undefined, 'shape', 'flag']);
    expect(stages.every(stage => stage.game === 'where-in-the-world' && stage.settings.draw.count === 1 && stage.settings.draw.live && stage.settings.draw.area === 'asia')).toBe(true);
    expect(stages.map(stage => stage.play.lineup.kind)).toEqual(['reform', 'game', 'game', 'game']);
    expect(stages.every(stage => JSON.stringify(stage.after) === JSON.stringify({ territory: { seconds: 20 } }))).toBe(true);
    // Alone: a team of one for every player, named after them.
    const alone = territoryDefinition({}, null, aloneNames(['Mila', 'Sam', 'mila']));
    expect(() => assertExecutable(alone)).not.toThrow();
    expect((alone.nodes[0]!.stages[0] as unknown as { play: { lineup: { form: unknown } } }).play.lineup.form).toMatchObject({ split: { teams: 3 }, formation: 'host', names: ['Mila', 'Sam', 'mila 2'] });
  });
  it('moves on by itself: after a turn question’s answer, and after an outcome; never while a pick runs or at the end', () => {
    const revealed = new Date('2026-12-23T12:00:00Z'); const at = (seconds: number) => new Date(revealed.getTime() + seconds * 1000);
    expect(territoryDue({}, revealed, at(3))).toBe(false);
    expect(territoryDue({}, revealed, at(6))).toBe(true);
    const run = (phase: string) => ({ territory: { phase, at: at(10).toISOString() } });
    expect(territoryDue(run('pick'), revealed, at(60))).toBe(false);
    expect(territoryDue(run('result'), revealed, at(12))).toBe(false);
    expect(territoryDue(run('result'), revealed, at(16))).toBe(true);
    expect(territoryDue(run('end'), revealed, at(60))).toBe(false);
  });
});

describe('No borders in the tap games (an extra challenge)', () => {
  it('hides the borders only in the games played by tapping a country or area', () => {
    for (const play of TAP_PLAYS) expect(geoNoBorders(play, { see: 'coast' })).toBe(true);
    expect(geoNoBorders('flag', undefined)).toBe(false);
    expect(geoNoBorders('flag', { see: 'fog' })).toBe(false);
    // Neighbours has none unless the borders are asked for: with them you simply see the answer.
    expect(geoNoBorders('neighbours', undefined)).toBe(true);
    expect(geoNoBorders('neighbours', { see: 'full' })).toBe(false);
    // The pin games keep their own Coastlines choice (the map style hides the borders there).
    expect(geoNoBorders('pin', { see: 'coast' })).toBe(false);
    expect(geoNoBorders('compass', { see: 'coast' })).toBe(false);
  });

  it('an arcade round keeps the leader’s No borders', () => {
    const round = arcadeSettings('where-in-the-world', { values: { play: 'flag', map: { see: 'coast' } } });
    expect(round!.values).toMatchObject({ play: 'flag', map: { see: 'coast' } });
    expect(geoNoBorders('flag', round!.values['map'] as { see?: string })).toBe(true);
  });
});
