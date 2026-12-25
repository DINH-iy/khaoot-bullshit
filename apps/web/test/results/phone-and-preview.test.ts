import { describe, expect, it } from 'vitest';
import { sampleRound, samplePoints } from '../../src/editor/scene/result-preview.js';
import { phonePiles } from '../../src/results/phone-everyone.js';
import { hasRoundResult } from '../../src/results/round-result.js';
import type { Entrant } from '../../src/results/model.js';

const people = (count: number) => Array.from({ length: count }, (_, index) => ({ key: String(index), name: `P${index}` }) as Entrant);

describe('everyone on a phone without a shared screen', () => {
  it('puts who had the same together, and keeps everybody', () => {
    const piles = phonePiles(people(9), entrant => Number(entrant.key) % 3 ? 'Left' : 'Right');
    expect(piles.map(pile => [pile.label, pile.people.length])).toEqual([['Right', 3], ['Left', 6]]);
  });
  it('makes one pile when nearly all are different, and none without anybody', () => {
    expect(phonePiles(people(30), entrant => entrant.key)).toEqual([{ label: '', people: people(30) }]);
    expect(phonePiles(people(3), entrant => entrant.key)).toHaveLength(1);
    expect(phonePiles([], () => '')).toEqual([]);
  });
});

describe('the editor\'s example of a result', () => {
  it('gives the points of the scene itself, and none when it has none', () => {
    expect(samplePoints({ kind: 'collect', scoring: { kind: 'none' } })).toEqual([]);
    expect(samplePoints({ kind: 'collect', scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '10000', places: { kind: 'list', pointsMilli: ['3000', '2000'] } } })).toEqual(['13000', '12000']);
    expect(samplePoints({ kind: 'vote', awardPerVoteMilli: '5000' })).toEqual(['15000', '5000']);
    expect(samplePoints({ kind: 'challenge', maxAwardMilli: '10000' })).toEqual(['10000', '7000', '5000', '3000']);
  });
  it('shows every kind of round in the room\'s own result', () => {
    const options = ['a', 'b', 'c'].map(key => ({ key, label: key })); const inputs = [{ kind: 'choice', options }, { kind: 'order', items: options }, { kind: 'number', min: 0, max: 100 }, { kind: 'text' }, { kind: 'drawing' }, { kind: 'media' }];
    const stages = [...inputs.map(input => ({ kind: 'collect', input, scoring: { kind: 'none' } })), { kind: 'vote', awardPerVoteMilli: '5000' }, { kind: 'challenge', maxAwardMilli: '10000' }, { kind: 'duel', contest: { kind: 'host' } }, ...['rps', 'tictactoe', 'chess', 'creature-duel', 'eight-ball', 'country-duel'].map(game => ({ kind: 'duel', contest: { kind: 'game', game } }))];
    for (const given of stages) { const { state, stage } = sampleRound(given, 'Question', 'Game'); expect(hasRoundResult(state, stage, true), JSON.stringify(given)).toBe(true); }
  });
});
