import type { MinigameKey, RoomSnapshot } from '@party/contracts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { sampleRound } from '../../src/editor/scene/result-preview.js';
import type { Stage } from '../../src/results/model.js';
import { KEYS, sample } from '../../src/results/samples/minigames.js';
import { duelPeople } from '../../src/while-playing/duel-frame.js';
import { playsOnBoard } from '../../src/while-playing/eligible.js';
import { answerTiles, besidePicture, BUSY, choiceTiles, seats, teamPills, topRow, TOP_WIDTH, underMusic, type Place } from '../../src/while-playing/layout.js';
import { PlayScreen } from '../../src/while-playing/screen.js';
import { answeredOf, playingPeople } from '../../src/while-playing/status.js';
import { playText } from '../../src/while-playing/words.js';

const NOW = new Date().toISOString();
/** A round as the server sends it while it is played: without its reveal. */
const open = (stage: Stage, more: Record<string, unknown> = {}): Stage => ({ ...stage, status: 'ACTIVE', revealed: false, reveal: null, submittedCount: 0, eligibleCount: 4, pausedRemainingMs: null, timerMs: 30_000, ...more,
  ...(stage.minigame ? { minigame: { ...stage.minigame, startsAt: NOW, ...(stage.minigame.game === 'undercover' ? {} : {}) } } : {}) } as Stage);
const draw = (state: RoomSnapshot, stage: Stage, more: Partial<Parameters<typeof PlayScreen>[0]> = {}) => renderToStaticMarkup(createElement(PlayScreen, { state, stage, offset: 0, remaining: 14_000, ...more }));
const game = (key: string, count: number, teams = 0) => { const { state } = sample(key, count, { teams }); const stage = open(state.view.stage!); const ids = state.players.map(player => player.id);
  if (stage.minigame!.game === 'undercover') stage.minigame!.undercover = { view: { order: ids, out: [], round: 1, phase: 'clues', speakerId: ids[0]!, turnEndsAt: null, voters: [], voteEndsAt: null, last: null, guesserId: null, guessEndsAt: null, winner: null, tooFew: false } } as never;
  if (stage.minigame!.steps) stage.minigame!.steps = { sides: ids.map(playerId => ({ playerId, teamId: null, step: 0, options: ['a'], view: stage.minigame!.game === 'hangman' ? { mask: '________', found: 0, wrong: 0 } : { cards: [] } })) } as never;
  return { state, stage, ids }; };
const faces = (html: string, id: string) => html.split(`data-face="${id}"`).length - 1; const ticks = (html: string) => html.split('class="be-tick"').length - 1;
const choice = (count = 4) => { const { state, stage } = sampleRound({ kind: 'collect', input: { kind: 'choice', options: Array.from({ length: count }, (_, index) => ({ key: `k${index}`, label: `Answer ${index}` })) }, scoring: { kind: 'none' } }, 'The question?', 'Game'); return { state, stage: open(stage), ids: state.players.map(player => player.id) }; };

describe('who stands at the top', () => {
  const people = (count: number, done: number) => Array.from({ length: count }, (_, index) => ({ key: String(index), done: index < done }));
  it('is everybody up to sixteen, then the count with who is still busy', () => {
    expect(seats(people(16, 3))).toMatchObject({ shown: { length: 16 }, count: null });
    const many = seats(people(30, 18)); expect(many.count).toEqual({ done: 18, total: 30 }); expect(many.shown).toHaveLength(BUSY); expect(many.shown.every(person => !person.done)).toBe(true);
    expect(seats(people(30, 28)).shown).toHaveLength(2); expect(seats(people(30, 30)).shown).toHaveLength(0);
  });
  it('fits in its room, whatever the number of players or teams', () => {
    for (let count = 1; count <= 16; count++) expect(topRow(count).width).toBeLessThanOrEqual(TOP_WIDTH + .01); expect(topRow(4)).toEqual({ face: 58, step: 70, width: 268 });
    expect(teamPills([{ name: 'Jets', members: 2 }, { name: 'Sharks', members: 2 }])).toEqual({ scale: 1, faces: true }); expect(teamPills(Array.from({ length: 8 }, () => ({ name: 'A long team name', members: 4 })))).toMatchObject({ faces: false });
  });
});

describe('the answers', () => {
  const overlap = (a: Place, b: Place) => a.x < b.x + b.width - .01 && b.x < a.x + a.width - .01 && a.y < b.y + b.height - .01 && b.y < a.y + a.height - .01;
  it('stand on the board without touching, from two to twelve', () => {
    for (let count = 2; count <= 12; count++) for (const { places } of [choiceTiles(count), besidePicture(count), underMusic(count)]) {
      expect(places).toHaveLength(count); for (const place of places) { expect(place.x).toBeGreaterThanOrEqual(63); expect(place.x + place.width).toBeLessThanOrEqual(1377); expect(place.y + place.height).toBeLessThanOrEqual(753); }
      places.forEach((place, index) => places.slice(index + 1).forEach(other => expect(overlap(place, other), `${count}`).toBe(false)));
    }
  });
  it('are where the board has them', () => { expect(choiceTiles(4).places.map(({ x, y }) => [x, y])).toEqual([[64, 310], [731, 310], [64, 542], [731, 542]]); expect(answerTiles(6, { x: 64, y: 252, width: 1312, height: 498 }, { columns: 3, mark: 36, label: 50 }).places[5]!.y).toBe(512); });
});

describe('every round has its screen while it is played', () => {
  const games = (Object.entries(KEYS) as [string, MinigameKey][]).flatMap(([key, name]) => [1, 4, 30].map(count => [name, key, count] as const));
  it.each(games)('draws %s (%s) with %i players, everybody once', (name, key, count) => {
    const { state, stage, ids } = game(key, count, name === 'relay-drawing' ? 2 : 0); expect(playsOnBoard(stage, 0)).toBe(true); const html = draw(state, stage); const times = ids.map(id => faces(html, id));
    const more = [...html.matchAll(/>\+(?:<!-- -->)?(\d+)</g)].reduce((sum, found) => sum + Number(found[1]), 0); expect(times.filter(one => !one).length).toBe(more); expect(Math.max(...times)).toBeLessThanOrEqual(name === 'undercover' ? 2 : 1);
  });
  it.each(Object.keys(KEYS).filter(key => key !== 'undercover'))('draws %s in teams', key => { const { state, stage } = game(key, 9, 3); for (const name of ['Jets', 'Sharks', 'Owls']) expect(draw(state, stage)).toContain(name); });
  it('draws a room with nobody in it', () => { for (const key of Object.keys(KEYS)) { const { state, stage } = game(key, 1); expect(() => draw({ ...state, players: [] }, stage), key).not.toThrow(); } const quiz = choice(); expect(draw({ ...quiz.state, players: [] }, quiz.stage)).toContain('Answer 3'); });
  it('leaves a slide the maker laid out, and media they moved, as they are', () => {
    const { stage } = choice(); expect(playsOnBoard(stage, 0)).toBe(true); const at = { x: 10, y: 10, width: 40 };
    expect(playsOnBoard({ ...stage, promptPlacement: at } as Stage, 0)).toBe(false); expect(playsOnBoard({ ...stage, timerPlacement: at } as Stage, 0)).toBe(false); expect(playsOnBoard({ ...stage, textBoxes: [{}] } as unknown as Stage, 0)).toBe(false);
    const media = { media: { id: 'm', kind: 'image', url: '/m' } }; expect(playsOnBoard({ ...stage, ...media, mediaLayout: { position: 'below', size: 'standard' } } as Stage, 0)).toBe(true); expect(playsOnBoard({ ...stage, ...media, mediaLayout: { position: 'left', size: 'standard' } } as Stage, 0)).toBe(false);
  });
});

describe('busy and done', () => {
  it('ticks who answered, and a team only once everybody in it did', () => {
    const { state, stage, ids } = choice(); const some = { ...stage, answeredIds: ids.slice(0, 2) } as Stage; expect(answeredOf(some)).toEqual(new Set(ids.slice(0, 2))); expect(ticks(draw(state, some))).toBe(2);
    const team = game('angle', 4, 2); const half = { ...team.stage, answeredIds: [team.ids[0]!, team.ids[2]!, team.ids[1]!] } as Stage; expect(playingPeople(team.state, half).map(who => who.done)).toEqual([true, false]);
  });
  it('keeps the order people joined in, whoever answers first', () => { const { state, stage, ids } = choice(); expect(playingPeople(state, { ...stage, answeredIds: ids.toReversed() } as Stage).map(who => who.entrant.key)).toEqual(ids); });
  it('shows no time where knowing it is the game, and a big dot for the last seconds', () => {
    for (const key of ['reaction', 'clock']) { const { state, stage } = game(key, 4); expect(draw(state, stage)).not.toContain('role="timer"'); }
    const { state, stage } = choice(); expect(draw(state, stage)).not.toContain('play-last'); expect(draw(state, stage, { remaining: 4200 })).toMatch(/play-last[^>]*>5</);
  });
  it('says one moment while the host holds the room', () => { const { state, stage } = choice(); expect(draw({ ...state, view: { ...state.view, status: 'PAUSED' } }, stage)).toContain(playText('moment')); });
});

describe('nothing is given away', () => {
  it('adds the taps of a race together, and per team, never per player', () => {
    const solo = game('tap', 4); const taps = [61, 54, 48, 33].map((count, index) => ({ playerId: solo.ids[index]!, count })); const html = draw(solo.state, solo.stage, { taps }); expect(html).toContain('>196<'); for (const { count } of taps) expect(html).not.toContain(`>${count}<`);
    const team = game('tap', 4, 2); const both = draw(team.state, team.stage, { taps }); expect(both).toContain('>109<'); expect(both).toContain('>87<');
  });
  it('does not point at the writer of Who wrote this?, who cannot answer', () => {
    const { state, stage, ids } = choice(); const card = { ...stage, kind: 'whowrote', input: null, answeredIds: ids.slice(1), submittedCount: 3, eligibleCount: 3, whoWrote: { index: 0, total: 1, content: { kind: 'text', text: 'It was me.' }, people: [] } } as unknown as Stage;
    const html = draw(state, card); expect(ticks(html)).toBe(0); expect(ids.map(id => faces(html, id))).toEqual(ids.map(() => 1)); expect(html).toContain(playText('countDone', { count: 3, total: 3 }));
  });
  it('says who has bet in a duel, never on whom', () => {
    const { state, stage, ids } = choice(); const duel = { ...stage, answeredIds: [ids[2]!], duel: { bets: [{ playerId: ids[0]!, count: 7 }] } } as unknown as Stage; const { pair, others } = duelPeople(state, duel, ids.slice(0, 2)); expect(pair.map(who => who.key)).toEqual(ids.slice(0, 2)); expect(others.map(who => [who.entrant.key, who.done])).toEqual(ids.slice(2).map(id => [id, id === ids[2]]));
  });
  // The screen needs nothing the server did not already send, and does not look at what would tell too much.
  it('reads only what every screen already got', () => {
    const read = new Set<string>(); const spy = <T extends object>(of: T, path: string): T => new Proxy(of, { get(target, key) { const value = Reflect.get(target, key) as unknown; if (typeof key === 'string') read.add(`${path}${key}`); return key === 'route' || key === 'duel' || key === 'minigame' ? value && spy(value as object, `${key}.`) : value; } });
    const { state, stage, ids } = choice(3); const options = stage.input?.kind === 'choice' ? stage.input.options : [];
    draw(state, spy(stage, '')); draw(state, spy({ ...stage, kind: 'route', route: { method: 'players', options, counts: options.map(option => ({ optionKey: option.key, count: 3 })) } } as unknown as Stage, ''));
    draw(state, spy({ ...stage, kind: 'duel', input: null, duel: { duelistIds: ids.slice(0, 2), bets: [], backers: [], contest: { kind: 'host' } } } as unknown as Stage, '')); for (const key of Object.keys(KEYS)) { const one = game(key, 4, key === 'relay' ? 2 : 0); draw(one.state, spy(one.stage, '')); }
    for (const secret of ['route.counts', 'duel.bets', 'duel.backers', 'geoReveal', 'closing']) expect([...read], secret).not.toContain(secret);
    expect([...read].filter(key => !key.includes('.')).sort()).toMatchInlineSnapshot(`
      [
        "aboutPlayer",
        "answeredIds",
        "answeredTeamIds",
        "duel",
        "eligibleCount",
        "hideChips",
        "id",
        "input",
        "kind",
        "media",
        "minigame",
        "pausedRemainingMs",
        "prompt",
        "promptStyle",
        "reveal",
        "round",
        "route",
        "scoreChip",
        "sharedTimerStyle",
        "status",
        "submittedCount",
        "teams",
        "timerMs",
        "timerPlacement",
        "youtube",
      ]
    `);
  });
});
