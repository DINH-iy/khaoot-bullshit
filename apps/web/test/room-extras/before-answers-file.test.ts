import { describe, expect, it } from 'vitest';
import { answersFromRows, parseCsv } from '../../src/room-extras/before-answers-file.js';

describe('answers from before the game', () => {
  it('reads a CSV with quotes, line breaks in a cell, and a semicolon or comma between fields', () => {
    expect(parseCsv('﻿Name,Talent\r\nSam,"Juggling, badly"\r\nZoë,"Says ""hi""\nloudly"\r\n')).toEqual([['Name', 'Talent'], ['Sam', 'Juggling, badly'], ['Zoë', 'Says "hi"\nloudly']]);
    expect(parseCsv('Naam;Talent\nSam;Fluiten')).toEqual([['Naam', 'Talent'], ['Sam', 'Fluiten']]);
  });

  it('takes the name column and one card per filled answer, leaving out timestamps, e-mail and rows without a name', () => {
    const read = answersFromRows([
      ['Timestamp', 'Email address', 'Your name', 'Most embarrassing moment', 'Secret talent'],
      ['2026/12/01 10:00', 'sam@example.com', 'Sam', 'Fell asleep', 'Juggling'],
      ['2026/12/01 10:05', 'zoe@example.com', 'Zoë', 'Waved back', ''],
      ['2026/12/01 10:07', '', '', 'Anonymous story', ''],
      ['', '', '', '', ''],
    ]);
    expect(read.entries).toEqual([
      { name: 'Sam', question: 'Most embarrassing moment', text: 'Fell asleep' }, { name: 'Sam', question: 'Secret talent', text: 'Juggling' },
      { name: 'Zoë', question: 'Most embarrassing moment', text: 'Waved back' }]);
    expect(read).toMatchObject({ people: 2, questions: ['Most embarrassing moment', 'Secret talent'], withoutName: 1, shortened: 0, leftOut: 0 });
  });

  it('uses the first column for names when no header says so, and shortens long answers', () => {
    const read = answersFromRows([['Who', 'Q'], ['Bo', 'x'.repeat(600)]]);
    expect(read.entries[0]!.text).toHaveLength(500);
    expect(read.shortened).toBe(1);
    expect(answersFromRows([['Person', 'Q'], ['Bo', 'yes']]).entries).toEqual([{ name: 'Bo', question: 'Q', text: 'yes' }]);
  });
});
