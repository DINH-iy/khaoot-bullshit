import { describe, expect, it } from 'vitest';
import { battleOutcome, COUNTRIES, nextBattleKind, ownedRegions, startCountries, teamAnswer, territoryCandidates, territoryMap, TERRITORY_MAPS } from '../../src/index.js';

describe('Territory maps (page 44 item 7)', () => {
  it('holds only countries that can be an answer, and every one of them can be reached', () => {
    for (const key of TERRITORY_MAPS) {
      const map = territoryMap(key);
      expect(map.codes.length).toBeGreaterThan(10);
      for (const code of map.codes) expect(COUNTRIES.find(country => country.code === code)).toMatchObject({ answer: true, kind: 'country' });
      const seen = new Set([map.codes[0]!]); const queue = [map.codes[0]!];
      while (queue.length) for (const next of map.links[queue.shift()!]!) if (!seen.has(next)) { seen.add(next); queue.push(next); }
      expect(seen.size, key).toBe(map.codes.length);
      // Links go both ways.
      for (const code of map.codes) for (const next of map.links[code]!) expect(map.links[next]).toContain(code);
    }
  });
  it('links land neighbours, and islands to their nearest countries', () => {
    const europe = territoryMap('europe');
    expect(europe.links.CHE).toEqual(expect.arrayContaining(['DEU', 'FRA', 'ITA', 'AUT', 'LIE']));
    expect(europe.links.ISL!.length).toBeGreaterThanOrEqual(2);
    expect(europe.links.GBR!.length).toBeGreaterThanOrEqual(2);
  });
  it('has regions inside the map, the world its continents', () => {
    expect(territoryMap('europe').regions.find(region => region.key === 'benelux')?.codes.sort()).toEqual(['BEL', 'LUX', 'NLD']);
    expect(territoryMap('world').regions.map(region => region.key)).toContain('south-america');
  });
});

describe('Territory rules', () => {
  const map = territoryMap('europe');
  it('offers the countries next to a team’s land, anywhere without land, only free ones without battles', () => {
    const owners = { DEU: 'red', FRA: 'blue' };
    const red = territoryCandidates(map, owners, 'red', true);
    expect(red).toContain('FRA'); expect(red).toContain('POL'); expect(red).not.toContain('DEU'); expect(red).not.toContain('ESP');
    expect(territoryCandidates(map, owners, 'red', false)).not.toContain('FRA');
    expect(territoryCandidates(map, owners, 'green', true)).toHaveLength(map.codes.length);
  });
  it('pays a region once a team owns all of it', () => {
    expect(ownedRegions(map, { BEL: 'red', NLD: 'red' }, 'red')).toEqual([]);
    expect(ownedRegions(map, { BEL: 'red', NLD: 'red', LUX: 'red' }, 'red')).toEqual(['benelux']);
  });
  it('starts each team in its own country, far apart, the same for the same room', () => {
    const start = startCountries(map, ['a', 'b', 'c'], 'room');
    expect(Object.values(start).sort()).toEqual(['a', 'b', 'c']);
    expect(startCountries(map, ['a', 'b', 'c'], 'room')).toEqual(start);
  });
  it('asks choice, number, pin and again; after two level choices always a number', () => {
    expect(nextBattleKind([])).toBe('choice');
    expect(nextBattleKind([{ kind: 'choice', outcome: 'level' }])).toBe('number');
    expect(nextBattleKind([{ kind: 'choice', outcome: 'level' }, { kind: 'number', outcome: 'level' }])).toBe('pin');
    const twice = [{ kind: 'choice', outcome: 'level' }, { kind: 'number', outcome: 'level' }, { kind: 'pin', outcome: 'level' }, { kind: 'choice', outcome: 'level' }] as const;
    expect(nextBattleKind(twice)).toBe('number');
    expect(nextBattleKind([...twice, { kind: 'number', outcome: 'level' }])).toBe('number');
  });
  it('right beats wrong, closest wins, equal or nothing is level', () => {
    expect(battleOutcome({ choice: 1 }, { choice: 1 }, { choice: 2 })).toBe('attacker');
    expect(battleOutcome({ choice: 1 }, { choice: 1 }, { choice: 1 })).toBe('level');
    expect(battleOutcome({ number: 100 }, { number: 80 }, { number: 130 })).toBe('attacker');
    expect(battleOutcome({ number: 100 }, { number: 80 }, { number: 120 })).toBe('level');
    expect(battleOutcome({ at: { lat: 47, lon: 8 } }, { at: { lat: 40, lon: 0 } }, { at: { lat: 47, lon: 9 } })).toBe('defender');
    expect(battleOutcome({ choice: 0 }, null, { choice: 3 })).toBe('defender');
    expect(battleOutcome({ choice: 0 }, null, null)).toBe('level');
  });
  it('a team’s answer without its captain: the most chosen, the middle number', () => {
    expect(teamAnswer([{ choice: 2 }, { choice: 1 }, { choice: 2 }])).toEqual({ choice: 2 });
    expect(teamAnswer([{ number: 10 }, { number: 50 }, { number: 20 }])).toEqual({ number: 20 });
    expect(teamAnswer([])).toBeNull();
  });
});
