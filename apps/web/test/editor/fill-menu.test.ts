import { describe, expect, it } from 'vitest';
import { CHAIN_COMPARISONS, CHAIN_FILTERS, CHAIN_OUTCOMES, placeholderChain, placeholderTokens } from '@party/contracts';
import { filterKinds, HOW_MANY, newCustom, newFilter, openAt, readCustom, writeCustom, type Custom, type Filter } from '../../src/editor/controls/fill-menu/custom.js';
import { gameScenes, gameTeams } from '../../src/editor/controls/fill-menu/game.js';
import type { Definition } from '../../src/editor/model.js';
import { FILL_TABS, fillRows, findRows, listName, type FillRow, type FillValues } from '../../src/editor/controls/fill-menu/rows.js';
import { translate } from '../../src/i18n/texts.js';

const fields = [{ name: 'fruits', values: ['apple', 'banana', 'cherry'] }, { name: 'dares', values: ['sing'] }];
const names = fields.map(field => field.name);
const values: FillValues = { place: 2, teamPlace: 2, from: '1', to: '10', words: ['a', 'b', 'c'], counts: {} };
const rows = fillRows(fields);
const tokens = (now = values) => rows.map(row => row.token(now));
const nameIn = (language: 'en' | 'nl') => (row: FillRow) => 'list' in row.label ? listName(row.label.list.name) : translate('placeholders', row.label.key, undefined, language);
const found = (typed: string, language: 'en' | 'nl' = 'en') => findRows(rows, typed, nameIn(language)).map(hit => hit.row.id);

describe('the menu Filled in by the room', () => {
  // Everything the two menus before it (page 75) could put in.
  const BEFORE = ['{player}', '{player2}', '{team}', '{team2}', '{captain}', '{leader}', '{last}', '{place:2}', '{leaderTeam}', '{lastTeam}', '{teamPlace:2}', '{winner}', '{loser}',
    '{round}', '{roundName}', '{players}', '{me}', '{myTeam}', '{dice}', '{number:1-10}', '{pick:a|b|c}', '{fruits}', '{dares}'];
  // The nine examples of the old Lists & filters: Custom makes them.
  const EXAMPLES = ['{player:A}', '{everyone:A}', '{players | startsWith:A | list}', '{players | team:Red | pick:2 | list}', '{players | contains:an | count}', '{players | points>=10 | list}', '{teams | place<=3 | list}', '{players | won:last}', '{players | lost:Karaoke | list}'];
  it('still puts in everything that could be put in before, and each list of the game', () => {
    expect(BEFORE.filter(token => !tokens().includes(token))).toEqual([]);
    expect(tokens({ ...values, counts: { fruits: 2 } })).toContain('{fruits | pick:2 | list}');
    for (const token of EXAMPLES) { const written = writeCustom(readCustom(token, fields)!, fields); expect(placeholderChain(written!, names), token).toEqual(placeholderChain(token, names)); }
  });
  it('writes only placeholders the room knows, and has rows on every tab but Custom', () => {
    for (const token of tokens({ ...values, place: 99, from: '-5', to: '250000', counts: { fruits: 3 } })) expect(placeholderTokens(token!, fields.map(field => field.name)), token!).toEqual([token]);
    expect(FILL_TABS.filter(tab => !rows.some(row => row.tab === tab))).toEqual(['custom']);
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
  it('puts the game’s own lists first', () => {
    expect(found('d')[0]).toBe('list:dares');
  });
});

describe('the Custom tab', () => {
  const FILTERS: Filter[] = [{ kind: 'team', text: 'De Haaien' }, { kind: 'points', op: '>=', value: '10' }, { kind: 'points', op: '=', value: '-2.5' }, { kind: 'place', op: '<=', value: '3' },
    { kind: 'won', game: 'last' }, { kind: 'lost', game: 'reaction duel' }, { kind: 'name', how: 'startsWith', text: 'A' }, { kind: 'name', how: 'endsWith', text: 'é' }, { kind: 'name', how: 'contains', text: 'an' }];
  const back = (custom: Custom) => readCustom(writeCustom(custom, fields)!, fields);
  it('writes and reads back every filter there is, for everyone it fits and however many', () => {
    for (const who of ['players', 'teams', 'fruits']) for (const many of HOW_MANY) for (const filter of [null, ...FILTERS]) {
      if (filter && !filterKinds(who).includes(filter.kind)) continue;
      const custom: Custom = { who, many, filters: filter ? [filter] : [] }; expect(back(custom), writeCustom(custom, fields)!).toEqual(custom);
    }
    // A filter added to the contract needs a place here too.
    const written = FILTERS.map(filter => placeholderChain(writeCustom({ who: 'players', filters: [filter], many: 'all' }, fields)!)!.filters[0]!.kind);
    for (const kind of [...CHAIN_FILTERS, ...CHAIN_COMPARISONS, ...CHAIN_OUTCOMES]) expect(written).toContain(kind);
  });
  it('reads back several filters after each other, and starts with something that can go in', () => {
    const custom: Custom = { who: 'players', filters: [FILTERS[0]!, FILTERS[1]!, FILTERS[8]!], many: '2' };
    expect(writeCustom(custom, fields)).toBe('{players | team:De Haaien | points>=10 | contains:an | pick:2 | list}'); expect(back(custom)).toEqual(custom);
    expect(writeCustom(newCustom(), fields)).toBe('{players | list}');
    for (const kind of filterKinds('players')) expect(writeCustom({ who: 'players', filters: [newFilter(kind, 'Red')], many: '1' }, fields), kind).not.toBeNull();
  });
  it('writes nothing while a letter or number is missing, or when it gets too long for one placeholder', () => {
    const put = (...filters: Filter[]) => writeCustom({ who: 'players', filters, many: 'all' }, fields);
    expect(put({ kind: 'name', how: 'contains', text: ' ' })).toBeNull(); expect(put({ kind: 'points', op: '>=', value: '-' })).toBeNull();
    expect(put(...Array.from({ length: 5 }, (): Filter => ({ kind: 'name', how: 'contains', text: 'x'.repeat(60) })))).toBeNull();
  });
  it('opens a tapped placeholder on its own row, with its numbers and words', () => {
    for (const row of rows) { const token = row.token({ ...values, place: 4, counts: { fruits: 3 } }); if (!token) continue;
      const at = openAt(token, fields); expect([at.tab, at.row, row.scope && at.scope], token).toEqual([row.tab, row.id, row.scope]);
      expect(row.token({ ...values, ...at.values }), token).toBe(token); }
    expect(openAt('{number:10-1}', fields).values).toEqual({ from: '10', to: '1' }); expect(openAt('{name}', fields).row).toBe('player');
  });
  it('opens a chain in Custom, and one it cannot show as only its code', () => {
    expect(openAt('{player:A}', fields)).toEqual({ tab: 'custom', custom: { who: 'players', filters: [{ kind: 'name', how: 'startsWith', text: 'A' }], many: '1' } });
    for (const token of ['{players | points>10 | list}', '{teams | place!=1}', '{players | pick:5 | list}', '{players | pick:2 | count}']) expect(openAt(token, fields), token).toEqual({ tab: 'custom', code: token });
  });
  it('offers the teams and the scenes of the game, by a name the room finds', () => {
    const scene = (key: string, stage: object) => ({ key, stages: [{ key: 'main', ...stage }] });
    const definition = { startNodeKey: 'a', edges: [{ key: 'e', from: 'a', to: 'c' }], nodes: [scene('b', { kind: 'challenge', prompt: 'Who {me}?' }), scene('a', { kind: 'teams', form: { split: { kind: 'count', teams: 3 }, names: ['Jets', 'Sharks', 'A|B'] } }),
      scene('c', { kind: 'collect', prompt: 'Reaction duel' }), scene('d', { kind: 'collect', prompt: 'reaction duel' }), scene('i', { kind: 'info', prompt: 'Hello' })] } as unknown as Definition;
    expect(gameTeams(definition)).toEqual(['Jets', 'Sharks']); expect(gameTeams({ ...definition, nodes: [] })).toEqual(['Red', 'Blue']);
    expect(gameScenes(definition).map(entry => entry.game)).toEqual(['Reaction duel', 'b']);
  });
});
