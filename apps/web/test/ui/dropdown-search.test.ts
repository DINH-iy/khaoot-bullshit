import { describe, expect, it } from 'vitest';
import { rankMatch } from '../../src/ui/dropdown-search.js';

// Page 55: search in a dropdown finds names in every language, without accents, the best match first.
describe('dropdown search', () => {
  const germany = ['Germany', 'Duitsland', 'Deutschland', 'Germania'];
  const order = (names: string[][], query: string) => names
    .map(list => ({ name: list[0], hit: rankMatch(list, query) }))
    .filter(entry => entry.hit).sort((a, b) => a.hit!.weight - b.hit!.weight).map(entry => entry.name);

  it('finds a country by its name in another language and says which name matched', () => {
    expect(rankMatch(germany, 'duits')).toMatchObject({ name: 1, at: 0 });
    expect(rankMatch(germany, 'germ')).toMatchObject({ name: 0, at: 0, length: 4 });
  });
  it('ignores accents and case', () => {
    expect(rankMatch(['Åland Islands', 'Åland'], 'aland')).toMatchObject({ name: 0, at: 0 });
    expect(rankMatch(['Curaçao'], 'CURACAO')).not.toBeNull();
  });
  it('puts the start of the name first, then the start of a word, then anywhere', () => {
    const lists = [['Sweden'], ['Netherlands'], ['Caribbean Netherlands'], ['Inner Mongolia']];
    expect(order(lists, 'ned')).toEqual([]);
    expect(order(lists, 'neth')).toEqual(['Netherlands', 'Caribbean Netherlands']);
    expect(order([['Swaziland'], ['Land of Fire'], ['Poland']], 'land')).toEqual(['Land of Fire', 'Swaziland', 'Poland']);
  });
  it('finds the middle of a word only from three letters on', () => {
    expect(rankMatch(['Poland'], 'la')).toBeNull();
    expect(rankMatch(['Poland'], 'lan')).toMatchObject({ at: 2 });
  });
  it('prefers the shown name over another name that matches as well', () => {
    expect(rankMatch(['Nederland', 'Netherlands'], 'ne')).toMatchObject({ name: 0 });
  });
  it('finds nothing for nonsense or an empty search', () => {
    expect(rankMatch(germany, 'xqzv')).toBeNull();
    expect(rankMatch(germany, '   ')).toBeNull();
  });
});
