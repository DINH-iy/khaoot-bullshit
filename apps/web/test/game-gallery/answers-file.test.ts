import { describe, expect, it } from 'vitest';
import type { PlayedAnswers } from '@party/contracts';
import { answerRows, answersFileName, answersWorkbook } from '../../src/game-gallery/answers-file.js';
import { answersFromRows } from '../../src/room-extras/before-answers-file.js';

const played: PlayedAnswers = { title: 'New Year: quiz', endedAt: '2026-12-31T23:10:00.000Z', questions: ['Who is\nthe funniest?', 'Best excuse', 'Best excuse'],
  rows: [{ name: 'Sam', answers: ['Zoë', '=1+1', null] }, { name: 'Zoë', answers: [null, 'Tom & <Jerry>\u0001', 'Bus'] }] };

describe('the answers of a played game as a file', () => {
  it('has a row per player and a column per question, which a later game reads back as answers given before it', () => {
    const rows = answerRows(played);
    expect(rows[0]).toEqual(['Name', 'Who is the funniest?', 'Best excuse', 'Best excuse (2)']);
    // The names are found by their own column, also with a question that has “who” in it.
    expect(answersFromRows(rows).entries.map(entry => [entry.name, entry.question, entry.text])).toEqual([
      ['Sam', 'Who is the funniest?', 'Zoë'], ['Sam', 'Best excuse', '=1+1'], ['Zoë', 'Best excuse', 'Tom & <Jerry>\u0001'], ['Zoë', 'Best excuse (2)', 'Bus']]);
  });

  it('writes what players typed as text: never a formula, and nothing that breaks the file', async () => {
    const text = await answersWorkbook(played).text();
    expect(text).toContain('<c r="C2" t="inlineStr"><is><t xml:space="preserve">=1+1</t></is></c>');
    expect(text).toContain('Tom &amp; &lt;Jerry&gt;</t>');
    expect(text).not.toContain('<f>');
    const wide = await answersWorkbook({ ...played, questions: Array.from({ length: 27 }, (_, at) => `Q${at}`), rows: [{ name: 'Sam', answers: Array.from({ length: 27 }, () => 'x') }] }).text();
    expect(wide).toContain('<c r="AB2"');
  });

  it('is named after the game and the day it was played', () => expect(answersFileName(played)).toBe('New Year quiz 2026-12-31.xlsx'));
});
