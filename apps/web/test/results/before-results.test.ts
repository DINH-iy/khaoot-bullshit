import { HangmanViewSchema, MINIGAME_KEYS, type MinigameKey } from '@party/contracts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { sampleRound } from '../../src/editor/scene/result-preview.js';
import { closedCards, crowd } from '../../src/before-results/layout.js';
import { elapsedOf, phaseOf, type Closing } from '../../src/before-results/moment.js';
import { BeforeResults, beforeScreen, GAME_QUESTIONS, ROUND_SCREENS, waitingPeople } from '../../src/before-results/screen.js';
import { beforeText, questionFor, stampWords } from '../../src/before-results/words.js';
import { HOW_KEYS } from '../../src/minigames/shared/frame/how-steps.js';
import type { Stage } from '../../src/results/model.js';
import { KEYS, sample } from '../../src/results/samples/minigames.js';

const AT = Date.parse('2026-12-25T20:00:00.000Z'); const closing = (more: Partial<Closing> = {}): Closing => ({ at: new Date(AT).toISOString(), by: 'all', ...more });
/** A closed round as the server sends it: without its reveal. */
const closed = (stage: Stage, more: Partial<Closing> = {}): Stage => ({ ...stage, status: 'CLOSED', revealed: false, reveal: null, closing: closing(more) });

describe('the moment between a game and its results', () => {
  it('stamps long enough to read, then asks until the host shows the result', () => {
    expect([0, 2499, 2500, 60_000, 3_600_000].map(ms => phaseOf(closing(), AT + ms))).toEqual(['stamp', 'stamp', 'question', 'question', 'question']);
  });
  it('follows the seconds of the setting: 0 goes straight on, up to 4 only has the stamp', () => {
    expect(phaseOf(closing({ revealMs: 0 }), AT)).toBeNull(); for (const seconds of [1, 2, 3, 4]) expect(phaseOf(closing({ revealMs: seconds * 1000 }), AT + seconds * 1000 - 1)).toBe('stamp');
    expect([2499, 2500].map(ms => phaseOf(closing({ revealMs: 5000 }), AT + ms))).toEqual(['stamp', 'question']);
  });
  it('stands still while it is held, and does not run before its start', () => {
    expect(phaseOf(closing({ heldMs: 400 }), AT + 60_000)).toBe('stamp'); expect(phaseOf(closing({ heldMs: 2600, wait: true }), AT + 60_000)).toBe('question'); expect(elapsedOf(closing(), AT - 500)).toBe(0);
  });
  it('says at once that nobody played', () => expect(phaseOf(closing({ nobody: true }), AT)).toBe('nobody'));
  it('says why it closed', () => {
    expect([stampWords(closing(), false), stampWords(closing({ by: 'time' }), false), stampWords(closing({ by: 'host' }), false), stampWords(closing(), true)]).toEqual([beforeText('stampAll'), beforeText('stampTime'), beforeText('stampHost'), beforeText('stampTime')]);
  });
});

describe('every game and round has its screen', () => {
  it('has a question for every minigame and every map game', () => {
    for (const key of [...MINIGAME_KEYS, ...HOW_KEYS.filter(key => key.startsWith('where-in-the-world.'))]) expect(GAME_QUESTIONS, key).toHaveProperty([key]);
  });
  const draw = (state: ReturnType<typeof sample>['state'], stage: Stage) => renderToStaticMarkup(createElement(BeforeResults, { state, stage, phase: 'question', offset: 0 }));
  const games = (Object.entries(KEYS) as [string, MinigameKey][]).flatMap(([key, game]) => [1, 4, 30].map(count => [game, key, count] as const));
  it.each(games)('draws %s (%s) with %i players, each of them once at most', (game, key, count) => {
    const { state } = sample(key, count, { teams: game === 'relay-drawing' ? 2 : 0 }); const stage = closed(state.view.stage!); const html = draw(state, stage); expect(beforeScreen(stage)).toEqual({ kind: 'game', game });
    expect(html).toContain('<h2'); const times = state.players.map(player => html.split(`data-face="${player.id}"`).length - 1); expect(Math.max(...times)).toBe(1);
    // A big team shows a few faces and how many more there are.
    const missing = times.filter(one => !one).length; const more = [...html.matchAll(/>\+(?:<!-- -->)?(\d+)</g)].reduce((sum, found) => sum + Number(found[1]), 0); expect(missing).toBe(game === 'relay-drawing' ? more : 0);
  });
  it.each(Object.entries(KEYS))('asks a team game (%s) for the teams', key => { const { state } = sample(key, 8, { teams: 2 }); expect(draw(state, closed(state.view.stage!))).toContain('<h2'); });
  it('draws every other round, and knows a poll from a quiz', () => {
    const options = ['a', 'b', 'c'].map(name => ({ key: name, label: name })); const seen = new Set<string>();
    const inputs = [{ kind: 'choice', options }, { kind: 'order', items: options }, { kind: 'number', min: 0, max: 100 }, { kind: 'text' }, { kind: 'drawing' }, { kind: 'media' }];
    for (const given of [...inputs.map(input => ({ kind: 'collect', input, scoring: { kind: 'none' } })), { kind: 'vote', awardPerVoteMilli: '5000' }, { kind: 'challenge', maxAwardMilli: '10000' }, { kind: 'duel', contest: { kind: 'host' } }]) for (const poll of [false, true]) {
      const { state, stage } = sampleRound(given, 'Question', 'Game'); const round = closed(stage, poll ? { poll: true } : {}); if (round.duel) round.duel = { ...round.duel, winnerId: null, contest: { kind: 'host' } };
      if (round.kind === 'vote' && !round.ballot?.length) round.ballot = [{ submissionId: state.players[0]!.id, own: false, content: { kind: 'text', text: 'Because.' } }];
      const screen = beforeScreen(round); expect(screen?.kind, JSON.stringify(given)).toBe('round'); if (screen?.kind === 'round') seen.add(screen.round); expect(draw(state, round)).toContain('<h2');
    }
    expect([...seen].sort()).toEqual(['challenge', 'duel', 'made', 'number', 'order', 'pictures', 'poll', 'quiz', 'votes']); expect(Object.keys(ROUND_SCREENS)).toEqual(expect.arrayContaining([...seen, 'wrote', 'about', 'likely', 'route', 'pictureVotes']));
  });
  it('has none for a duel everybody saw', () => { const { stage } = sampleRound({ kind: 'duel', contest: { kind: 'game', game: 'rps' } }, '', 'Game'); expect(beforeScreen(closed(stage))).toBeNull(); });
});

describe('nothing is given away', () => {
  it('greys who did not answer, but says nothing about who is halfway a game of steps', () => {
    const { state } = sample('clock', 4); const stage = { ...closed(state.view.stage!, { by: 'time' }), answeredIds: [state.players[1]!.id] }; expect(waitingPeople(state, stage).map(person => person.out)).toEqual([true, false, true, true]);
    const bus = sample('bus', 4).state; expect(waitingPeople(bus, { ...closed(bus.view.stage!, { by: 'time' }), answeredIds: [] }).some(person => person.out)).toBe(false);
  });
  it('keeps the players in the order they joined, whatever the scores are', () => {
    const { state } = sample('clock', 5); const stage = closed(state.view.stage!); const before = waitingPeople(state, stage).map(person => person.entrant.key); expect(before).toEqual(state.players.map(player => player.id));
    expect(waitingPeople(state, stage).every(person => person.entrant.milli === null && !person.entrant.winner)).toBe(true);
  });
  it('shows the length of a word, never a letter of it', () => {
    const { state } = sample('hangman', 2); const stage = closed(state.view.stage!); const mask = HangmanViewSchema.safeParse(stage.minigame?.steps?.sides[0]?.view).data?.mask; const html = renderToStaticMarkup(createElement(BeforeResults, { state, stage, phase: 'question', offset: 0 }));
    expect(html.split('be-letter').length - 1).toBe(mask?.replace(/ /g, '').length ?? 8);
  });
});

describe('everybody fits', () => {
  it('keeps the board\'s size up to six, and then names in rows', () => {
    for (const count of [1, 4, 6]) expect(crowd(count, 1312, 224, { face: 130, gap: 76, name: 26 })).toMatchObject({ face: 130, more: 0 });
    const many = crowd(30, 1312, 290, { face: 136, gap: 70, name: 26 }); expect(many).toMatchObject({ perRow: 15, more: 0 }); expect(many.name).toBeGreaterThanOrEqual(16); expect(many.face).toBeGreaterThan(70);
  });
  it('counts who does not fit instead of losing them', () => {
    for (const count of [60, 100, 250]) { const fit = crowd(count, 600, 220, { face: 130, gap: 76, name: 26 }); expect(fit.shown + fit.more).toBe(count); expect(fit.face).toBeGreaterThanOrEqual(40); }
    for (const count of [7, 12, 30, 45, 100, 200]) { const fit = closedCards(count); expect(fit.shown + fit.more).toBe(count); expect(fit.places).toHaveLength(fit.shown); for (const place of fit.places) { expect(place.x).toBeGreaterThanOrEqual(63); expect(place.x + 121 * fit.scale).toBeLessThanOrEqual(1377); expect(place.y + 180 * fit.scale).toBeLessThanOrEqual(790); } }
  });
  it('asks two teams, more teams, one player and a room in their own words', () => {
    const tap = GAME_QUESTIONS['tap-race']; expect([questionFor(tap, 4, 2), questionFor(tap, 6, 3), questionFor(tap, 1, 0), questionFor(tap, 4, 0)]).toEqual([beforeText('fasterTeams'), beforeText('fastestTeams'), beforeText('tappedOne'), beforeText('tapped')]);
  });
});
