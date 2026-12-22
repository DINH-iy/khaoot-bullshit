import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COUNTRIES, countryAtPoint, countryInfo, countryLines, countryName, countryNeighbours, decodeCountries, DASHED_COUNTRIES, type CountryShapesFile } from '../../src/index.js';

// The map the app ships (page 48): our own shapes and the rules in data/country-rules.json.
const file = JSON.parse(readFileSync(new URL('../../data/countries.topo.json', import.meta.url), 'utf8')) as CountryShapesFile;
const rules = JSON.parse(readFileSync(new URL('../../data/country-rules.json', import.meta.url), 'utf8')) as { checked: string; partOf: Record<string, { country: string; check: { lat: number; lon: number } }> };
const hi = decodeCountries(file.hi);
const lo = decodeCountries(file.lo);
const at = (lat: number, lon: number, shapes = hi) => countryAtPoint(shapes, { lat, lon });

describe('our country shapes', () => {
  it('has one entry in the country list for every shape, in both sets', () => {
    const codes = new Set(COUNTRIES.map(country => country.code));
    expect(hi.map(shape => shape.code).sort()).toEqual([...codes].sort());
    expect(lo.map(shape => shape.code).sort()).toEqual([...codes].sort());
    expect(file.checked).toBe(rules.checked);
  });

  it('puts the places the Dutch government counts as part of a country in that country', () => {
    for (const { country, check } of Object.values(rules.partOf)) expect(at(check.lat, check.lon)).toBe(country);
    // And no separate shape for them.
    for (const name of ['Northern Cyprus', 'Somaliland', 'Abkhazia', 'South Ossetia', 'Crimea']) expect(COUNTRIES.some(country => country.names.en === name)).toBe(false);
  });

  it('finds the country under a pin, on islands and across the date line', () => {
    expect(at(52.37, 4.9)).toBe('NLD'); // Amsterdam
    expect(at(37.6, 14.0)).toBe('ITA'); // Sicily
    expect(at(19.6, -155.5)).toBe('USA'); // Hawaii's Big Island
    expect(at(-16.6, 179.4)).toBe('FJI'); // Vanua Levu, Fiji, just west of the date line
    expect(at(-17.8, 178.0)).toBe('FJI'); // Viti Levu
    expect(at(65.0, 177.0)).toBe('RUS'); // Chukotka, east of 180 on most maps
    expect(at(67, -175)).toBe('RUS'); // Chukotka across the date line
    expect(at(-82, 0)).toBe('ATA'); // near the South Pole
    expect(at(30, -40)).toBeNull(); // the Atlantic
    expect(at(24.5, -13)).toBe('ESH'); // Western Sahara, its own area
    expect(at(23.7, 121)).toBe('TWN');
    expect(at(42.6, 20.9)).toBe('KOS');
  });

  it('works on the lighter shapes too, away from the coast', () => {
    expect(at(52.1, 5.1, lo)).toBe('NLD');
    expect(at(48.8, 2.35, lo)).toBe('FRA');
    expect(at(-25, 134, lo)).toBe('AUS');
  });

  it('works out neighbours from the shapes', () => {
    const neighbours = countryNeighbours(file.hi);
    expect(neighbours.get('PRT')).toEqual(['ESP']);
    expect(neighbours.get('DEU')).toEqual(['AUT', 'BEL', 'CHE', 'CZE', 'DNK', 'FRA', 'LUX', 'NLD', 'POL']);
    expect(neighbours.get('NLD')).toEqual(['BEL', 'DEU']);
    expect(neighbours.get('ISL') ?? []).toEqual([]);
    expect(countryInfo('ESP')!.neighbours).toEqual(neighbours.get('ESP'));
  });

  it('draws dashed borders only around the areas that are never an answer', () => {
    const lines = countryLines(file.hi, DASHED_COUNTRIES);
    expect(lines.dashed.length).toBeGreaterThan(0);
    expect(lines.borders.length).toBeGreaterThan(100);
    expect(lines.coasts.length).toBeGreaterThan(100);
    expect([...DASHED_COUNTRIES].sort()).toEqual(['ESH', 'PSX']);
  });
});

describe('the country list', () => {
  it('never offers Taiwan, Western Sahara or the Palestinian Territories as an answer, but still names them', () => {
    for (const code of ['TWN', 'ESH', 'PSX']) expect(countryInfo(code)!.answer).toBe(false);
    expect(countryName('PSX', 'nl')).toBe('Palestijnse Gebieden');
    expect(countryName('ESH', 'de')).toBe('Westsahara');
    expect(countryInfo('KOS')).toMatchObject({ kind: 'country', answer: true });
    expect(countryInfo('ATA')).toMatchObject({ kind: 'none', answer: false });
  });

  it('names every country in every game language', () => {
    for (const country of COUNTRIES) for (const language of ['en', 'nl', 'de', 'ro'] as const) expect(country.names[language], `${country.code} ${language}`).toBeTruthy();
    expect(countryName('DEU', 'ro')).toBe('Germania');
    expect(countryName('XXX')).toBe('XXX');
  });

  it('says what a territory belongs to', () => {
    expect(countryInfo('GRL')).toMatchObject({ kind: 'territory', of: 'DNK' });
    expect(countryInfo('ABW')).toMatchObject({ kind: 'territory', of: 'NLD' });
  });
});
