import { describe, expect, it } from 'vitest';
import { territoryMap, type TerritorySettings } from '@party/contracts';
import { MIN_NUMBER_QUESTIONS, questionsFor, readyQuestions } from '../../src/game/territory/questions.js';
import { territoryRules, type TerritoryRoom, type TerritoryRun } from '../../src/game/territory/territory.js';
import type { TeamContext } from '../../src/game/teams/teams.js';

const settings: TerritorySettings = { map: 'europe' };
const context: TeamContext = { lineupId: 'lineup', answers: 'everyone', points: 'members', teamOf: new Map([['r1', 'red'], ['r2', 'red'], ['b1', 'blue'], ['g1', 'green']]),
  members: new Map([['red', ['r1', 'r2']], ['blue', ['b1']], ['green', ['g1']]]), captainOf: new Map([['red', 'r1'], ['blue', 'b1']]) };
const room = (owners: Record<string, string>): TerritoryRoom => ({ owners, rounds: 1, turn: 0, bonuses: [], used: [] });
const pick = (candidates: string[], extra: Partial<TerritoryRun> = {}): TerritoryRun => ({ round: 1, phase: 'pick', mover: 'red', candidates, battles: true, seconds: 20, votes: {}, guesses: {}, timed: true, ...extra });

describe('Battle questions (page 46, board 13)', () => {
  it('every country on the world map has at least three number questions, in every language', () => {
    const all = [...readyQuestions().values()];
    for (const code of territoryMap('world').codes) expect(all.filter(question => question.country === code && question.kind === 'number').length, code).toBeGreaterThanOrEqual(MIN_NUMBER_QUESTIONS);
    for (const question of all) { expect(question.texts.nl, question.id).toBeTruthy(); expect(question.texts.de).toBeTruthy(); expect(question.texts.ro).toBeTruthy(); }
  });
  it('wrong choices are never the right one, and a choice question never names its answer in its text', () => {
    for (const question of readyQuestions().values()) if (question.choices) {
      const right = question.choices[0]!.en;
      expect(question.choices.slice(1).map(choice => choice.en), question.id).not.toContain(right);
      expect(question.texts.en.includes(right), question.id).toBe(false);
    }
  });
  it('switching questions off keeps three numbers on; own questions join in', () => {
    const numbers = questionsFor('CHE', {}).filter(question => question.kind === 'number').map(question => question.id);
    const kept = questionsFor('CHE', { off: numbers, own: [{ id: 'own-abcd', country: 'CHE', kind: 'choice', text: 'Which lake is in Switzerland?', choices: ['Lake Geneva', 'Lake Garda'] }] });
    expect(kept.filter(question => question.kind === 'number')).toHaveLength(MIN_NUMBER_QUESTIONS);
    expect(kept.find(question => question.id === 'own-abcd')?.choices?.[0]?.en).toBe('Lake Geneva');
  });
});

describe('Territory moves and battles (page 44 item 7, page 48 boards 15–19)', () => {
  it('a free country is the mover’s at once; right guesses of the other teams pay +50', () => {
    const run = pick(['AUT', 'CHE'], { guesses: { b1: 'AUT', g1: 'CHE' } });
    const out = territoryRules.take(settings, { run, room: room({ DEU: 'red' }), awards: [], timerMs: 20_000 }, 'AUT', 'stage', context);
    expect(out.room.owners.AUT).toBe('red');
    expect(out.run).toMatchObject({ phase: 'result', taken: 'free', target: 'AUT' });
    expect(out.run.timed).toBeUndefined(); expect(out.timerMs).toBeNull();
    expect(out.awards.map(award => award.playerId)).toEqual(['b1']);
    expect(out.awards[0]!.amountMilli).toBe(50_000n);
  });
  it('the last country of a region pays its bonus once', () => {
    const run = pick(['LUX']);
    const out = territoryRules.take(settings, { run, room: room({ BEL: 'red', NLD: 'red' }), awards: [], timerMs: null }, 'LUX', 'stage', context);
    expect(out.run.bonus).toEqual([{ teamId: 'red', region: 'benelux' }]);
    expect(out.awards.reduce((sum, award) => sum + award.amountMilli, 0n)).toBe(600_000n); // 300 to each of red's two players
    expect(out.room.bonuses).toEqual(['red:benelux']);
  });
  it('another team’s country starts a battle with a choice question about it', () => {
    const out = territoryRules.take(settings, { run: pick(['CHE']), room: room({ DEU: 'red', CHE: 'blue' }), awards: [], timerMs: null }, 'CHE', 'stage', context);
    expect(out.run.phase).toBe('battle');
    expect(out.run.battle).toMatchObject({ attacker: 'red', defender: 'blue', number: 1 });
    expect(out.run.battle!.asked.kind).toBe('choice');
    expect(out.room.used).toEqual([out.run.battle!.asked.id]);
    expect(out.timerMs).toBe(20_000);
  });
  it('at time up the captain’s tap counts, else the team’s most tapped country; nothing tapped is no move', () => {
    const base = { room: room({ DEU: 'red' }), awards: [], timerMs: null };
    expect(territoryRules.closePick(settings, { ...base, run: pick(['AUT', 'CHE'], { votes: { r1: 'CHE', r2: 'AUT' } }) }, context, 'stage').run.target).toBe('CHE');
    expect(territoryRules.closePick({ ...settings, picks: 'vote' }, { ...base, run: pick(['AUT', 'CHE'], { votes: { r2: 'AUT' } }) }, context, 'stage').run.target).toBe('AUT');
    expect(territoryRules.closePick(settings, { ...base, run: pick(['AUT']) }, context, 'stage').run.taken).toBe('none');
  });
  it('the better answer wins the country; the winner guesses pay', () => {
    const started = territoryRules.take(settings, { run: pick(['CHE']), room: room({ DEU: 'red', CHE: 'blue' }), awards: [], timerMs: null }, 'CHE', 'stage', context);
    const question = questionsFor('CHE', settings).find(entry => entry.id === started.run.battle!.asked.id)!;
    const right = started.run.battle!.asked.order!.indexOf(0); const wrong = (right + 1) % question.choices!.length;
    const run: TerritoryRun = { ...started.run, battle: { ...started.run.battle!, locked: { red: { choice: right }, blue: { choice: wrong } }, winnerGuesses: { g1: 'red' } } };
    const out = territoryRules.closeQuestion(settings, { ...started, run }, context, 'stage');
    expect(out.run.battle).toMatchObject({ outcome: 'attacker', winner: 'red' });
    expect(out.room.owners.CHE).toBe('red');
    expect(out.awards.some(award => award.playerId === 'g1')).toBe(true);
  });
  it('a level question waits for the next one; a team that gives nothing twice loses, and the owner keeps it', () => {
    const started = territoryRules.take(settings, { run: pick(['CHE']), room: room({ DEU: 'red', CHE: 'blue' }), awards: [], timerMs: null }, 'CHE', 'stage', context);
    const level = territoryRules.closeQuestion(settings, started, context, 'stage');
    expect(level.run.battle).toMatchObject({ outcome: 'level' }); expect(level.run.battle!.winner).toBeUndefined();
    const second = territoryRules.anotherQuestion(settings, level, 'stage', context);
    expect(second.run.battle!.number).toBe(2); expect(second.run.battle!.asked.kind).toBe('number');
    const out = territoryRules.closeQuestion(settings, second, context, 'stage');
    expect(out.run.battle!.winner).toBe('blue'); expect(out.room.owners.CHE).toBe('blue');
  });
});

describe('Taking turns (page 49, board 19) and the tie question (owner, 23 Dec 2026)', () => {
  const turns: TerritorySettings = { map: 'europe', picks: 'turns' };
  it('every move another player of the team picks, in the order they joined', () => {
    expect(territoryRules.pickersFor(context, {})).toEqual({ red: 'r1', blue: 'b1', green: 'g1' });
    expect(territoryRules.pickersFor(context, { red: 1 }).red).toBe('r2');
    expect(territoryRules.pickersFor(context, { red: 2 }).red).toBe('r1');
  });
  it('the picker decides for the team, not its captain; a team vote has nobody deciding', () => {
    const run = pick(['AUT'], { pickers: { red: 'r2', blue: 'b1' } });
    expect(territoryRules.deciderOf(turns, run, context, 'red')).toBe('r2');
    expect(territoryRules.deciderOf(settings, run, context, 'red')).toBe('r1');
    expect(territoryRules.deciderOf({ map: 'europe', picks: 'vote' }, run, context, 'red')).toBeNull();
    // At time up the picker's tap counts over the others' taps.
    const out = territoryRules.closePick(turns, { run: { ...run, votes: { r1: 'AUT', r2: 'CHE' }, candidates: ['AUT', 'CHE'] }, room: room({ DEU: 'red' }), awards: [], timerMs: null }, context, 'stage');
    expect(out.run.target).toBe('CHE');
  });
  it('only a number answer counts in the tie question; the closest team wins it, no answer never does', () => {
    const country = 'CHE'; const id = questionsFor(country, {}).find(question => question.kind === 'number')!.id;
    const right = questionsFor(country, {}).find(question => question.id === id)!.number!;
    const run = pick([], { phase: 'tiebreak', tiebreak: { teams: ['red', 'blue', 'green'], country, asked: { id, kind: 'number' }, picks: {}, locked: {} } });
    const base = { run, room: room({}), awards: [], timerMs: null };
    expect(() => territoryRules.tiebreakAnswer(settings, base, context, 'b1', 'blue', { value: { choice: 0 } })).toThrow();
    let out = territoryRules.tiebreakAnswer(settings, base, context, 'b1', 'blue', { value: { number: right * 2 }, lock: true });
    out = territoryRules.tiebreakAnswer(settings, out, context, 'r2', 'red', { value: { number: right * 1.1 } });
    const decided = territoryRules.closeTiebreak(settings, out, context);
    expect(decided.run.phase).toBe('result');
    expect(decided.run.tiebreak!.winner).toBe('red');
    expect(decided.room.tiebreak).toBe('red');
    expect(decided.run.tiebreak!.answers!.find(answer => answer.teamId === 'green')!.value).toBeNull();
  });
});
