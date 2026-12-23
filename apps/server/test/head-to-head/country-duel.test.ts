import { afterEach, describe, expect, it, vi } from 'vitest';
import { COUNTRY_DUEL_ANSWER_MS, HeadToHeadViewSchema, territoryMap } from '@party/contracts';
import { matchOutcome, matchView, playMove, startMatch, type MatchState } from '../../src/head-to-head/match.js';
import { DUEL_MIN_QUESTIONS, duelCountry } from '../../src/head-to-head/country-duel.js';
import { questionsFor, readyQuestions } from '../../src/game/territory/questions.js';

type Data = { country: string; asked: { id: string; kind: string; order?: number[] } | null; number: number };
const data = (match: MatchState) => match.data as Data;
/** The right answer of the question being played, as the phones see the choices. */
function right(match: MatchState) {
  const asked = data(match).asked!; const question = readyQuestions().get(asked.id)!;
  return question.kind === 'choice' ? { choice: asked.order!.indexOf(0) } : question.kind === 'number' ? { number: question.number! } : { at: question.at! };
}
function wrong(match: MatchState) {
  const value = right(match);
  return 'choice' in value ? { choice: (value.choice + 1) % data(match).asked!.order!.length } : 'number' in value ? { number: value.number * 3 + 1000 } : { at: { lat: -value.at.lat, lon: value.at.lon > 0 ? value.at.lon - 120 : value.at.lon + 120 } };
}
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
afterEach(() => vi.useRealTimers());

describe('The country duel (page 49, boards 23–24)', () => {
  it('draws one country of the map with enough questions', () => {
    for (let index = 0; index < 20; index++) {
      const code = duelCountry('europe');
      expect(territoryMap('europe').codes).toContain(code);
      expect(questionsFor(code, {}).length).toBeGreaterThanOrEqual(DUEL_MIN_QUESTIONS);
    }
  });
  it('the board never carries the answer before the question is decided', () => {
    const match = startMatch('country-duel', { map: 'europe' })!;
    const view = matchView(match, 0);
    expect(HeadToHeadViewSchema.parse(view)).toBeTruthy();
    expect(JSON.stringify(view.board)).not.toMatch(/"answer"/);
    expect(view.board).toMatchObject({ game: 'country-duel', firstTo: 3, wins: [0, 0], number: 1, last: null });
  });
  it('right beats wrong; the point shows, then the next question opens after the answer; the first to 3 wins', () => {
    vi.useFakeTimers();
    let match = startMatch('country-duel', { map: 'europe', firstTo: 3 })!;
    for (let point = 1; point <= 3; point++) {
      match = playMove(match, 0, { game: 'country-duel', value: right(match) });
      expect(() => playMove(match, 0, { game: 'country-duel', value: right(match) })).toThrow();
      match = playMove(match, 1, { game: 'country-duel', value: wrong(match) });
      const board = matchView(match, 1).board;
      if (board.game !== 'country-duel') throw new Error('board');
      expect(board.wins).toEqual([point, 0]);
      expect(board.last).toMatchObject({ number: point, winner: 0 });
      if (point < 3) {
        expect(board.opensInMs).toBeGreaterThan(0);
        expect(() => playMove(match, 0, { game: 'country-duel', value: right(match) })).toThrow();
        later(COUNTRY_DUEL_ANSWER_MS);
      }
    }
    expect(matchOutcome(match)).toEqual({ kind: 'win', seat: 0, reason: 'played' });
  });
  it('a timeout is claimed only once the time is up; nobody answering twice in a row loses', () => {
    vi.useFakeTimers();
    let match = startMatch('country-duel', { map: 'europe', seconds: 10 })!;
    expect(() => playMove(match, 1, { game: 'country-duel', timeout: true, question: 1 })).toThrow();
    match = playMove(match, 0, { game: 'country-duel', value: right(match) });
    later(10_000);
    match = playMove(match, 1, { game: 'country-duel', timeout: true, question: 1 });
    later(COUNTRY_DUEL_ANSWER_MS);
    match = playMove(match, 0, { game: 'country-duel', value: wrong(match) });
    later(10_000);
    match = playMove(match, 0, { game: 'country-duel', timeout: true, question: 2 });
    expect(matchOutcome(match)).toEqual({ kind: 'win', seat: 0, reason: 'played' });
  });
});
