import { randomInt } from 'node:crypto';
import {
  battleMiss, battleOutcome, COUNTRY_DUEL_ANSWER_MS, nextBattleKind, territoryMap,
  type BattleKind, type BattleValue, type CountryDuelAsked, type TerritoryMapKey,
} from '@party/contracts';
import { illegal, type HeadToHeadRules, type Seat } from './engine.js';
import { questionsFor, type BattleQuestion } from '../game/territory/questions.js';

/**
 * The country duel (page 49, boards 23–24): Territory's battle questions about one country drawn from a map (owner,
 * 23 Dec 2026: one country for the whole duel). Both players answer at once; right beats wrong, the closest number or pin
 * wins the point, a level question gives none. The first to `firstTo` wins. The answer of a question stays on the server
 * until both answered or its time is up (either phone may then claim the timeout); it shows for COUNTRY_DUEL_ANSWER_MS
 * before the next question opens. Nobody answering twice in a row loses (both: a draw); questions running out end it on
 * the score.
 */
interface Asked { id: string; kind: BattleKind; order?: number[] }
interface Duel {
  map: TerritoryMapKey; firstTo: number; seconds: number; country: string;
  asked: Asked | null; number: number; from: number; values: [BattleValue | null, BattleValue | null];
  done: Done[]; misses: [number, number]; ended?: 'out' | undefined;
}
type Done = CountryDuelAsked & { id: string };
/** A country plays only with enough questions of every kind to get to the end (a level one asks another). */
export const DUEL_MIN_QUESTIONS = 8;
const CLAIM_TOLERANCE_MS = 1500;
const NO_SETTINGS = {};

const byId = (country: string, id: string) => questionsFor(country, NO_SETTINGS).find(question => question.id === id) ?? null;
const shuffle = (list: number[]) => { const copy = [...list]; for (let index = copy.length - 1; index > 0; index--) { const other = randomInt(index + 1); [copy[index], copy[other]] = [copy[other]!, copy[index]!]; } return copy; };

/** A country of the map with enough questions, at random. */
export function duelCountry(map: TerritoryMapKey): string {
  const codes = territoryMap(map).codes;
  const playable = codes.filter(code => { const list = questionsFor(code, NO_SETTINGS); return list.length >= DUEL_MIN_QUESTIONS && list.some(question => question.kind === 'number'); });
  const pool = playable.length ? playable : codes;
  return pool[randomInt(pool.length)]!;
}

/** The next question (choice, number, pin… as in a battle), never one asked before in this duel. */
function nextQuestion(country: string, done: readonly Done[], used: readonly string[]): Asked | null {
  const pool = questionsFor(country, NO_SETTINGS).filter(question => !used.includes(question.id));
  const wanted = nextBattleKind(done.map(entry => ({ kind: entry.question.kind, outcome: entry.winner === null ? 'level' as const : entry.winner === 0 ? 'attacker' as const : 'defender' as const })));
  for (const kind of [wanted, ...(['number', 'choice', 'pin'] as BattleKind[]).filter(entry => entry !== wanted)]) {
    const list = pool.filter(question => question.kind === kind); if (!list.length) continue;
    const question = list[randomInt(list.length)]!;
    return { id: question.id, kind: question.kind, ...(question.choices ? { order: shuffle(question.choices.map((_, index) => index)) } : {}) };
  }
  return null;
}

const answerOf = (question: BattleQuestion, asked: Asked) => question.kind === 'choice' ? { choice: asked.order ? asked.order.indexOf(0) : 0 }
  : question.kind === 'number' ? { number: question.number ?? 0 } : { at: question.at! };
const shown = (question: BattleQuestion, asked: Asked) => ({ kind: question.kind, text: question.texts,
  ...(question.choices ? { choices: (asked.order ?? question.choices.map((_, index) => index)).map(index => question.choices![index]!) } : {}), ...(question.unit ? { unit: question.unit } : {}) });
const usedIds = (data: Duel) => [...data.done.map(entry => entry.id), ...(data.asked ? [data.asked.id] : [])];
const withoutId = ({ id: _id, ...entry }: Done): CountryDuelAsked => entry;
const winsOf = (data: Duel): [number, number] => [data.done.filter(entry => entry.winner === 0).length, data.done.filter(entry => entry.winner === 1).length];

function fits(value: BattleValue, question: BattleQuestion, asked: Asked) {
  if (question.kind === 'choice') return 'choice' in value && value.choice < (asked.order?.length ?? question.choices?.length ?? 0);
  return question.kind === 'number' ? 'number' in value : 'at' in value;
}

/** The question is decided: the point, then the next question (opening after the answer has shown), or the end. */
function decide(data: Duel, now: number): Duel {
  const asked = data.asked!; const question = byId(data.country, asked.id);
  if (!question) return { ...data, asked: null, ended: 'out' };
  const answer = answerOf(question, asked);
  const outcome = battleOutcome(answer, data.values[0], data.values[1]);
  const winner: Seat | null = outcome === 'attacker' ? 0 : outcome === 'defender' ? 1 : null;
  const misses: [number, number] = [data.values[0] ? 0 : data.misses[0] + 1, data.values[1] ? 0 : data.misses[1] + 1];
  const entry: Done = { id: asked.id, number: data.number, question: shown(question, asked), source: question.source, answer,
    values: data.values, misses: [data.values[0] ? battleMiss(answer, data.values[0]) : null, data.values[1] ? battleMiss(answer, data.values[1]) : null], winner };
  const next: Duel = { ...data, done: [...data.done, entry], misses, values: [null, null], asked: null };
  if (countryOutcome(next)) return next;
  const asking = nextQuestion(data.country, next.done, usedIds(data));
  return asking ? { ...next, asked: asking, number: data.number + 1, from: now + COUNTRY_DUEL_ANSWER_MS } : { ...next, ended: 'out' };
}

function countryOutcome(data: Duel) {
  const wins = winsOf(data);
  if (wins[0] >= data.firstTo) return { kind: 'win' as const, seat: 0 as const, reason: 'played' as const };
  if (wins[1] >= data.firstTo) return { kind: 'win' as const, seat: 1 as const, reason: 'played' as const };
  const [away0, away1] = [data.misses[0] >= 2, data.misses[1] >= 2];
  if (away0 && away1) return { kind: 'draw' as const };
  if (away0) return { kind: 'win' as const, seat: 1 as const, reason: 'played' as const };
  if (away1) return { kind: 'win' as const, seat: 0 as const, reason: 'played' as const };
  if (data.ended) return wins[0] > wins[1] ? { kind: 'win' as const, seat: 0 as const, reason: 'played' as const } : wins[1] > wins[0] ? { kind: 'win' as const, seat: 1 as const, reason: 'played' as const } : { kind: 'draw' as const };
  return null;
}

export const countryDuel: HeadToHeadRules<'country-duel', Duel> = {
  start(settings) {
    const country = duelCountry(settings.map); const now = Date.now();
    const asked = nextQuestion(country, [], []);
    return { map: settings.map, firstTo: settings.firstTo, seconds: settings.seconds, country, asked, number: asked ? 1 : 0, from: now, values: [null, null], done: [], misses: [0, 0], ...(asked ? {} : { ended: 'out' as const }) };
  },
  turn: data => countryOutcome(data) ? null : 'both',
  apply(data, seat, move) {
    illegal(!countryOutcome(data) && data.asked, 'The duel is over');
    const now = Date.now();
    if ('timeout' in move) {
      illegal(move.question === data.number, 'That question is over');
      illegal(now >= data.from + data.seconds * 1000 - CLAIM_TOLERANCE_MS, 'There is still time for this question');
      return decide(data, now);
    }
    illegal(now >= data.from, 'The next question has not opened yet');
    illegal(data.values[seat] === null, 'You already answered');
    const question = byId(data.country, data.asked.id);
    illegal(question && fits(move.value, question, data.asked), 'That answer does not fit the question');
    const values: [BattleValue | null, BattleValue | null] = [...data.values]; values[seat] = move.value;
    const next = { ...data, values };
    return values[0] && values[1] ? decide(next, now) : next;
  },
  outcome: data => countryOutcome(data),
  board(data, viewer) {
    const now = Date.now(); const question = data.asked ? byId(data.country, data.asked.id) : null;
    const latest = data.done.at(-1);
    return { game: 'country-duel', map: data.map, country: data.country, firstTo: data.firstTo, wins: winsOf(data), number: data.number,
      question: question && data.asked && !countryOutcome(data) ? shown(question, data.asked) : null, seconds: data.seconds,
      opensInMs: Math.max(0, data.from - now), leftMs: Math.max(0, Math.min(data.seconds * 1000, data.from + data.seconds * 1000 - now)),
      answered: [data.values[0] !== null, data.values[1] !== null], yourValue: viewer === null ? null : data.values[viewer],
      last: latest ? withoutId(latest) : null };
  },
  replay: data => ({ game: 'country-duel', country: data.country, questions: data.done.map(withoutId) }),
};
