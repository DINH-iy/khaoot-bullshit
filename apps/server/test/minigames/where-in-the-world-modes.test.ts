import { describe, expect, it } from 'vitest';
import { COMPASS_ARROW_AWAY, geoBearing, type GeoOutline, type GeoSettings, type MinigameScoring } from '@party/contracts';
import { judgePlay, playPoints, ranksByPoints, roundCountry } from '../../src/minigames/where-in-the-world/modes.js';
import { playView } from '../../src/minigames/where-in-the-world/play-view.js';
import { GameError } from '../../src/game/errors.js';

// The other map games on the server (page 44): every answer is read again from what the phone sent.
const started = Date.parse('2026-12-23T10:00:00.000Z');
const run = '20000000-0000-4000-8000-000000000001';
const berlin = { lat: 52.52, lon: 13.405 };
const base = (extra: Partial<GeoSettings>): GeoSettings => ({ answer: { kind: 'spot', at: berlin, name: 'Berlin' }, ...extra });
const full: MinigameScoring = { kind: 'halve', distance: 1500, pointsMilli: '1000000' } as MinigameScoring;
const refused = (fn: () => unknown, code = 'INVALID_SUBMISSION') => { try { fn(); } catch (error) { return error instanceof GameError && error.code === code; } return false; };

describe('whose flag / whose shape', () => {
  const flag = base({ play: 'flag', secret: { code: 'DEU' } });
  it('scores right, a neighbour and further off from the border steps', () => {
    expect(judgePlay(flag, { country: 'DEU' }, started + 5000, started)).toEqual({ value: 0, geo: { country: 'DEU', steps: 0 } });
    expect(playPoints(flag, full, judgePlay(flag, { country: 'DEU' }, started + 1, started))).toBe(1_000_000n);
    expect(playPoints(flag, full, judgePlay(flag, { country: 'NLD' }, started + 1, started))).toBe(700_000n);
    expect(playPoints(flag, full, judgePlay(flag, { country: 'AUS' }, started + 1, started))).toBe(0n);
    expect(playPoints(flag, full, judgePlay(flag, {}, started + 1, started))).toBe(0n);
  });
  it('follows the round\'s neighbour rule', () => {
    const strict = { ...flag, rules: { near: 0 } };
    expect(playPoints(strict, full, judgePlay(strict, { country: 'NLD' }, started + 1, started))).toBe(0n);
  });
  it('refuses an answer that is not a country code, and a round without its country', () => {
    expect(refused(() => judgePlay(flag, { country: 'Germany' }, started + 1, started))).toBe(true);
    expect(refused(() => judgePlay(base({ play: 'flag' }), { country: 'DEU' }, started + 1, started), 'INVALID_STATE')).toBe(true);
  });
  it('finds the round\'s country from the pack place or the answer\'s point', () => {
    expect(roundCountry({ packId: 'ccFRA' }, base({}).answer)).toBe('FRA');
    expect(roundCountry(undefined, base({}).answer)).toBe('DEU');
  });
});

describe('neighbours', () => {
  const settings = base({ play: 'neighbours', secret: { code: 'DEU', playMs: 30_000 } });
  it('counts each neighbour once, wrong taps apart, in the order tapped', () => {
    const result = judgePlay(settings, { picks: [{ code: 'NLD', ms: 1000 }, { code: 'NLD', ms: 1500 }, { code: 'ESP', ms: 2000 }, { code: 'POL', ms: 3000 }] }, started + 4000, started);
    expect(result.geo).toMatchObject({ right: 2, wrong: 1, total: 9 });
    expect(result.value).toBe(7);
    expect(playPoints(settings, full, result)).toBe(200_000n);
  });
  it('counts a tap on the asked country itself as a wrong tap', () => {
    expect(judgePlay(settings, { picks: [{ code: 'DEU', ms: 1000 }, { code: 'POL', ms: 2000 }] }, started + 3000, started).geo).toMatchObject({ right: 1, wrong: 1 });
  });
  it('stops counting when wrong taps have used up the time', () => {
    const wrongs = Array.from({ length: 5 }, (_, index) => ({ code: ['ESP', 'ITA', 'PRT', 'GBR', 'IRL'][index]!, ms: 1000 + index }));
    const result = judgePlay({ ...settings, rules: { wrongMs: 10_000 } }, { picks: [...wrongs, { code: 'POL', ms: 2000 }] }, started + 3000, started);
    expect(result.geo.right).toBe(0);
  });
  it('refuses taps out of order or later than the phone could have sent them', () => {
    expect(refused(() => judgePlay(settings, { picks: [{ code: 'NLD', ms: 3000 }, { code: 'POL', ms: 1000 }] }, started + 4000, started))).toBe(true);
    expect(refused(() => judgePlay(settings, { picks: [{ code: 'NLD', ms: 60_000 }] }, started + 4000, started))).toBe(true);
  });
});

describe('hot & cold', () => {
  const settings = base({ play: 'hot-cold' });
  it('counts the taps to within the distance; fewer taps pay more', () => {
    const found = judgePlay(settings, { probes: [{ lat: 0, lon: 0 }, { lat: 48.85, lon: 2.35 }, { lat: 52.4, lon: 13.3 }] }, started + 1, started);
    expect(found.geo).toMatchObject({ taps: 3, found: true });
    expect(playPoints(settings, full, found)).toBe(800_000n);
    const lost = judgePlay(settings, { probes: [{ lat: 0, lon: 0 }] }, started + 1, started);
    expect(lost.geo.found).toBe(false);
    expect(playPoints(settings, full, lost)).toBe(0n);
  });
});

describe('paint it', () => {
  const area: GeoOutline = { type: 'Polygon', coordinates: [[[10, 10], [14, 10], [14, 14], [10, 14], [10, 10]]] };
  const settings = base({ play: 'paint', answer: { kind: 'region', at: { lat: 12, lon: 12 }, name: 'A square', outline: area } });
  it('scores the share covered less what was painted outside', () => {
    // Dots of 90 km on a grid over the square (about 440 km across), a little over its edges.
    const grid = Array.from({ length: 25 }, (_, index) => [10.4 + (index % 5) * 0.8, 10.4 + Math.floor(index / 5) * 0.8, 90] as [number, number, number]);
    const covered = judgePlay(settings, { paint: grid }, started + 1, started);
    expect(covered.geo.share!).toBeGreaterThan(900);
    expect(playPoints(settings, full, covered)).toBe(BigInt(Math.round(Math.max(0, covered.geo.share! - covered.geo.outside!))) * 1000n);
    const outside = judgePlay(settings, { paint: [[40, 40, 300]] }, started + 1, started);
    expect(playPoints(settings, full, outside)).toBe(0n);
  });
  it('needs an area as the answer', () => {
    expect(refused(() => judgePlay(base({ play: 'paint' }), { paint: [] }, started + 1, started), 'INVALID_STATE')).toBe(true);
  });
});

describe('where & how many', () => {
  const settings = base({ count: { ask: 'people' }, secret: { number: 1000 } });
  it('adds the number\'s points to the map\'s, worth its share', () => {
    const map = playPoints(base({ count: { ask: 'people' } }), full, { value: 0, geo: {} })!;
    expect(playPoints(settings, full, { value: 0, geo: { number: 1000 } })).toBe(map + 1_000_000n);
    expect(playPoints(settings, full, { value: 0, geo: { number: 2000 } })).toBe(map + 500_000n);
    expect(playPoints({ ...settings, count: { ask: 'people', share: 'third' } }, full, { value: 0, geo: { number: 1000 } })).toBe(map + 500_000n);
  });
  it('ranks by points, except the plain pin and the arrow', () => {
    expect(ranksByPoints(settings)).toBe(true);
    expect(ranksByPoints(base({}))).toBe(false);
    expect(ranksByPoints(base({ play: 'compass' }))).toBe(false);
    expect(ranksByPoints(base({ play: 'flag' }))).toBe(true);
  });
});

describe('what a screen gets while playing: never the answer', () => {
  it('sends the flag by the run\'s address, not the country', () => {
    const view = playView(base({ play: 'flag', secret: { code: 'DEU' } }), run);
    expect(view).toEqual({ geoFlag: `/api/geo/flags/${run}` });
    expect(JSON.stringify(view)).not.toContain('DEU');
  });
  it('starts the arrow of Which way? in a direction by chance, never near the right one', () => {
    const start = { at: { lat: 52.37, lon: 4.9 }, name: 'Amsterdam' }; const at = { lat: 41.9, lon: 12.5 };
    const settings = base({ play: 'compass', start, answer: { kind: 'spot', at, name: 'Rome' } }); const right = geoBearing(start.at, at);
    const arrows = Array.from({ length: 200 }, (_, index) => (playView(settings, `run-${index}`) as { geoArrow: number }).geoArrow);
    for (const arrow of arrows) expect(Math.abs(((arrow - right + 540) % 360) - 180)).toBeGreaterThanOrEqual(COMPASS_ARROW_AWAY);
    expect(new Set(arrows).size).toBeGreaterThan(80);
    expect(playView(settings, 'run-7')).toEqual(playView(settings, 'run-7'));
  });
  it('sends the shape as a picture without coordinates', () => {
    const view = playView(base({ play: 'shape', secret: { code: 'DEU' } }), run) as { geoShape?: string };
    expect(view.geoShape).toMatch(/^M\d+ \d+/);
    expect(view.geoShape).not.toMatch(/\./);
    expect(JSON.stringify(view)).not.toContain('DEU');
  });
  it('sends how the number is asked, never the number', () => {
    const view = playView(base({ count: { ask: 'people' }, secret: { number: 123456, numberSource: 'Wikidata' } }), run);
    expect(JSON.stringify(view)).not.toContain('123456');
    expect(view).toMatchObject({ geoCount: { scale: 'log', step: 10, source: 'Wikidata' } });
  });
  it('sends nothing for hot & cold', () => {
    expect(playView(base({ play: 'hot-cold', secret: { code: 'DEU' } }), run)).toEqual({});
  });
});
