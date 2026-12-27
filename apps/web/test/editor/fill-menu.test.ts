import { describe, expect, it } from 'vitest';
import { placeholderTokens } from '@party/contracts';
import { FILL_TABS, fillRows, findRows, listName, type FillRow, type FillValues } from '../../src/editor/controls/fill-menu/rows.js';
import { translate } from '../../src/i18n/texts.js';

const fields = [{ name: 'fruits', values: ['apple', 'banana', 'cherry'] }, { name: 'dares', values: ['sing'] }];
const values: FillValues = { place: 2, teamPlace: 2, from: '1', to: '10', words: ['a', 'b', 'c'], counts: {} };
const rows = fillRows(fields);
const tokens = (now = values) => rows.map(row => row.token(now));
const nameIn = (language: 'en' | 'nl') => (row: FillRow) => 'list' in row.label ? listName(row.label.list.name) : translate('placeholders', row.label.key, undefined, language);
const found = (typed: string, language: 'en' | 'nl' = 'en') => findRows(rows, typed, nameIn(language)).map(hit => hit.row.id);

describe('the menu Filled in by the room', () => {
  // Everything the two menus before it (page 75) could put in.
  const BEFORE = ['{player}', '{player2}', '{team}', '{team2}', '{captain}', '{leader}', '{last}', '{place:2}', '{leaderTeam}', '{lastTeam}', '{teamPlace:2}', '{winner}', '{loser}',
    '{round}', '{roundName}', '{players}', '{me}', '{myTeam}', '{dice}', '{number:1-10}', '{pick:a|b|c}',
    '{player:A}', '{everyone:A}', '{players | startsWith:A | list}', '{players | team:Red | pick:2 | list}', '{players | contains:an | count}', '{players | points>=10 | list}', '{teams | place<=3 | list}',
    '{players | won:last}', '{players | lost:Karaoke | list}', '{fruits}', '{dares}'];
  it('still puts in everything that could be put in before, and each list of the game', () => {
    expect(BEFORE.filter(token => !tokens().includes(token))).toEqual([]);
    expect(tokens({ ...values, counts: { fruits: 2 } })).toContain('{fruits | pick:2 | list}');
  });
  it('writes only placeholders the room knows, and has rows on every tab', () => {
    for (const token of tokens({ ...values, place: 99, from: '-5', to: '250000', counts: { fruits: 3 } })) expect(placeholderTokens(token!, fields.map(field => field.name)), token!).toEqual([token]);
    expect(FILL_TABS.filter(tab => !rows.some(row => row.tab === tab))).toEqual([]);
  });
  it('cannot put in half a number or a single word, and keeps signs of a placeholder out of the words', () => {
    const put = (id: string, patch: Partial<FillValues>) => rows.find(row => row.id === id)!.token({ ...values, ...patch });
    expect(put('number', { from: '' })).toBeNull(); expect(put('number', { from: '-' })).toBeNull();
    expect(put('pick', { words: ['sing', ' '] })).toBeNull(); expect(put('pick', { words: ['si|ng', '', '{dance}'] })).toBe('{pick:sing|dance}');
  });
  it('finds a row by its words in the editor’s language and by the placeholder’s own name', () => {
    expect(found('first')).toEqual(['leader', 'leaderTeam']); expect(found('leader')).toEqual(['leader', 'leaderTeam']); expect(found('eerste', 'nl')).toEqual(['leader', 'leaderTeam']);
    expect(found('pl').slice(0, 4)).toEqual(['player', 'player2', 'place', 'players']);
    expect(found('zzz')).toEqual([]);
  });
  it('puts the game’s own lists first and the Custom examples last', () => {
    expect(found('d')[0]).toBe('list:dares'); expect(found('pl').some(id => id.includes('|'))).toBe(false); expect(found('everyone')[0]).toBe('{everyone:A}');
  });
});
