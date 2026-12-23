import { describe, expect, it } from 'vitest';
import { formatMinigameResult, geoDistanceKm, geoRevealTime, GeoSettingsSchema, halvedPoints, measurePin, MINIGAMES, minigameScoring, nearestEdge, outlineContains, pointsAtStake, type GeoAnswer, type GeoOutline, type MinigameSettings } from '@party/contracts';
import { judgeResult, startMinigame } from '../../src/minigames/shared/rules.js';
import { minigameOutcome, type MinigameRules } from '../../src/minigames/shared/outcome.js';
import { closenessPoints } from '../../src/minigames/shared/closeness.js';
import { changeGeoReveal, readGeoReveal } from '../../src/minigames/where-in-the-world/reveal.js';
import { GameError } from '../../src/game/errors.js';
import type { TeamContext } from '../../src/game/teams/teams.js';

const now = new Date('2026-12-22T10:00:00.000Z');
const later = new Date(now.getTime() + 5000);
const ids = ['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004'] as const;
const queenstown = { lat: -45.0312, lon: 168.6626 };
const christchurch = { lat: -43.5321, lon: 172.6362 };
// A square city around (52.37, 4.9), about 14 km across; and a square on the date line (Fiji-like).
const square = (lat: number, lon: number, half: number): GeoOutline => ({ type: 'Polygon', coordinates: [[[lon - half, lat - half], [lon + half, lat - half], [lon + half, lat + half], [lon - half, lat + half], [lon - half, lat - half]]] });
const city: GeoAnswer = { kind: 'city', at: { lat: 52.37, lon: 4.9 }, name: 'Amsterdam', outline: square(52.37, 4.9, 0.06) };
const settings = (answer: GeoAnswer = { kind: 'spot', at: queenstown, name: 'Queenstown' }, extra: Partial<MinigameSettings<'where-in-the-world'>> = {}) => ({ answer, ...extra });
const rules = (extra: Partial<MinigameRules> = {}): MinigameRules => ({ game: 'where-in-the-world', settings: settings(), placementMilli: ['10000'], teamResult: 'best', tiebreak: 'shared',
  scoring: { kind: 'halve', distance: 1500, pointsMilli: '1000000' }, ...extra });
const pinRow = (playerId: string | null, value: number, teamId: string | null = null) => ({ playerId, teamId, value: { kind: 'minigame', value } });
const judge = (pin: unknown, given = settings(), at = later) => judgeResult('where-in-the-world', given, startMinigame('where-in-the-world', given, now), { value: 0, pin } as never, at);
const refused = (run: () => unknown) => { try { run(); } catch (error) { return error instanceof GameError && error.code === 'INVALID_SUBMISSION'; } return false; };

describe('where in the world: distances over the globe', () => {
  it('measures great-circle distances in km', () => {
    expect(geoDistanceKm(queenstown, queenstown)).toBe(0);
    // Amsterdam to New York is about 5,860 km over the globe.
    expect(geoDistanceKm({ lat: 52.3676, lon: 4.9041 }, { lat: 40.7128, lon: -74.006 })).toBeGreaterThan(5830);
    expect(geoDistanceKm({ lat: 52.3676, lon: 4.9041 }, { lat: 40.7128, lon: -74.006 })).toBeLessThan(5890);
    // Across the date line it goes the short way round; opposite points are half the globe apart.
    expect(geoDistanceKm({ lat: 0, lon: 179.5 }, { lat: 0, lon: -179.5 })).toBeCloseTo(111.2, 0);
    expect(geoDistanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 180 })).toBeCloseTo(20_015.1, 0);
  });

  it('tells inside from outside, holes and the date line included', () => {
    expect(outlineContains(square(52.37, 4.9, 0.06), { lat: 52.37, lon: 4.9 })).toBe(true);
    expect(outlineContains(square(52.37, 4.9, 0.06), { lat: 52.5, lon: 4.9 })).toBe(false);
    const ring = (outline: GeoOutline) => (outline.coordinates as [number, number][][])[0]!;
    const donut: GeoOutline = { type: 'Polygon', coordinates: [ring(square(10, 10, 2)), ring(square(10, 10, 0.5))] };
    expect(outlineContains(donut, { lat: 10, lon: 10 })).toBe(false); // in the hole
    expect(outlineContains(donut, { lat: 11.5, lon: 10 })).toBe(true);
    const dateLine: GeoOutline = { type: 'Polygon', coordinates: [[[179, -17], [-179, -17], [-179, -16], [179, -16], [179, -17]]] };
    expect(outlineContains(dateLine, { lat: -16.5, lon: 179.8 })).toBe(true);
    expect(outlineContains(dateLine, { lat: -16.5, lon: -179.6 })).toBe(true);
    expect(outlineContains(dateLine, { lat: -16.5, lon: 178 })).toBe(false);
  });

  it('measures an outside pin to the nearest edge, not to a corner or the middle', () => {
    // A pin due north of the square's top edge: the nearest point is on the edge straight below it.
    const near = nearestEdge(square(52.37, 4.9, 0.06), { lat: 52.53, lon: 4.9 });
    expect(near.at.lon).toBeCloseTo(4.9, 3);
    expect(near.km).toBeCloseTo(geoDistanceKm({ lat: 52.53, lon: 4.9 }, { lat: 52.43, lon: 4.9 }), 0);
  });
});

describe('where in the world: judging a pin', () => {
  it('stores the distance to a spot in tenths of a km, with the pin', () => {
    const result = judge(christchurch);
    expect(result.pin).toEqual(christchurch);
    expect(result.value).toBe(Math.round(geoDistanceKm(christchurch, queenstown) * 10));
  });

  it('counts a pin inside an area as spot on, and outside to the edge', () => {
    expect(judge({ lat: 52.38, lon: 4.92 }, settings(city)).value).toBe(0);
    const outside = judge({ lat: 52.53, lon: 4.9 }, settings(city)).value;
    expect(outside / 10).toBeCloseTo(measurePin(city, { lat: 52.53, lon: 4.9 }).km, 0);
    expect(outside / 10).toBeLessThan(geoDistanceKm({ lat: 52.53, lon: 4.9 }, city.at));
    // With “inside counts as spot on” off, every pin is measured to the area's label point.
    expect(judge({ lat: 52.38, lon: 4.92 }, settings(city, { inside: false })).value).toBe(Math.round(geoDistanceKm({ lat: 52.38, lon: 4.92 }, city.at) * 10));
  });

  it('refuses a missing pin, an impossible pin and a pin before the start', () => {
    expect(refused(() => judge(undefined))).toBe(true);
    expect(refused(() => judge({ lat: 91, lon: 0 }))).toBe(true);
    expect(refused(() => judge({ lat: 0, lon: 0 }, settings(), now))).toBe(true);
  });

  it('keeps answers valid and outlines bounded', () => {
    expect(GeoSettingsSchema.safeParse(MINIGAMES['where-in-the-world'].defaults).success).toBe(true);
    const open = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1]]] };
    expect(GeoSettingsSchema.safeParse({ answer: { kind: 'city', at: { lat: 0, lon: 0 }, name: 'X', outline: open } }).success).toBe(false);
    const huge = { type: 'Polygon', coordinates: [Array.from({ length: 4001 }, (_, index) => index === 4000 ? [0, 0] : [index / 4000, index % 2])] };
    expect(GeoSettingsSchema.safeParse({ answer: { kind: 'city', at: { lat: 0, lon: 0 }, name: 'X', outline: huge } }).success).toBe(false);
    expect(formatMinigameResult('where-in-the-world', 6470, settings())).toBe('647 km off');
    expect(formatMinigameResult('where-in-the-world', 0, settings())).toBe('Spot on');
  });
});

describe('where in the world: points', () => {
  it('halves the points every N km, the same for the same distance', () => {
    const halve = { kind: 'halve', distance: 1500, pointsMilli: '1000000' } as const;
    // Values are tenths of a km: spot on, 358 km (Eva on the board, +848; Mila's 647 km is 741.8, so 742), 1,500 km (half), 3,000 km (a quarter).
    expect([0, 3580, 15_000, 30_000].map(off => closenessPoints('where-in-the-world', halve, off))).toEqual([1_000_000n, 848_000n, 500_000n, 250_000n]);
    expect(closenessPoints('where-in-the-world', halve, 186_350)).toBe(0n); // the far side of the globe rounds down to nothing
    expect(closenessPoints('where-in-the-world', halve, null)).toBe(0n); // no pin, no points
    // Halving works for any target game too.
    expect(closenessPoints('cut-the-line', { kind: 'halve', distance: 5, pointsMilli: '10000' }, 50)).toBe(5000n);
    expect(halvedPoints(1000, 451, 500)).toBe(535); // Noor, 451 km outside Brazil
  });

  it('scores by closeness even without its own scoring, at the standard distance for the answer', () => {
    expect(minigameScoring('where-in-the-world', undefined, settings())).toEqual({ kind: 'halve', distance: 1500, pointsMilli: '1000000' });
    expect(minigameScoring('where-in-the-world', undefined, settings(city))?.distance).toBe(10);
    expect(pointsAtStake({ kind: 'minigame', game: 'where-in-the-world', settings: settings() })).toMatchObject({ milli: '1000000', upTo: true });
  });

  it('ranks by distance and gives no points to a player without a pin', () => {
    const outcome = minigameOutcome(rules(), [pinRow(ids[0], 6470), pinRow(ids[1], 3580), pinRow(ids[2], 0)], null, 'stage');
    expect(outcome.entries.map(entry => [entry.playerId, entry.place])).toEqual([[ids[2], 1], [ids[1], 2], [ids[0], 3]]);
    expect(Object.fromEntries(outcome.awards.map(award => [award.playerId, award.amountMilli]))).toEqual({ [ids[2]]: 1_000_000n, [ids[1]]: 848_000n, [ids[0]]: 742_000n });
    expect(outcome.awards.some(award => award.playerId === ids[3])).toBe(false);
  });

  it('gives a team the points of its closest pin', () => {
    const team = '20000000-0000-4000-8000-000000000001';
    const context = { members: new Map([[team, [ids[0], ids[1]]]]), teamOf: new Map([[ids[0], team], [ids[1], team]]), answers: 'everyone' } as unknown as TeamContext;
    const outcome = minigameOutcome(rules(), [pinRow(ids[0], 6470, team), pinRow(ids[1], 3580, team)], context, 'stage');
    // However the room routes team points, every share is the closest pin's points.
    expect(new Set(outcome.awards.map(award => award.amountMilli))).toEqual(new Set([848_000n]));
  });
});

describe('where in the world: the reveal steps', () => {
  it('starts at step 1 and plays each step to the start of the next', () => {
    const revealedAt = new Date('2026-12-22T10:00:00.000Z');
    const first = readGeoReveal({}, revealedAt);
    expect(first).toEqual({ step: 1, since: revealedAt.toISOString() });
    expect(geoRevealTime(first, revealedAt.getTime() + 60_000)).toBe(4.2); // holds where step 2 begins
    const second = changeGeoReveal('2', revealedAt);
    expect(geoRevealTime(second, revealedAt.getTime() + 1000)).toBeCloseTo(5.2);
    expect(geoRevealTime(second, revealedAt.getTime() + 60_000)).toBe(7.4);
    expect(geoRevealTime(changeGeoReveal('3', revealedAt), revealedAt.getTime() + 60_000)).toBe(11.5);
    // Replay plays straight through all three.
    expect(geoRevealTime(changeGeoReveal('replay', revealedAt), revealedAt.getTime() + 60_000)).toBe(11.5);
  });
});

describe('Where in the world?: close enough and faster scores more (page 46)', () => {
  const perKm = MINIGAMES['where-in-the-world'].closeness!.perUnit;
  it('gives the full points up to “close enough”, then halves from there as before', () => {
    const scoring = { kind: 'halve' as const, distance: 100, pointsMilli: '1000000' as const, full: 25 };
    expect([0, 25, 100].map(km => closenessPoints('where-in-the-world', scoring, km * perKm))).toEqual([1_000_000n, 1_000_000n, 500_000n]);
    expect(closenessPoints('where-in-the-world', { ...scoring, full: undefined }, 25 * perKm)).toBe(841_000n);
  });
  it('adds up to the extra for a pin sent at once, shrinking evenly to none when time is up', async () => {
    const { quickBonus } = await import('../../src/minigames/shared/closeness.js');
    const scoring = { kind: 'halve' as const, distance: 100, pointsMilli: '1000000' as const, quickMilli: '200000' as const };
    const at = (ms: number) => new Date(now.getTime() + ms);
    expect([0, 15_000, 30_000, 40_000].map(ms => quickBonus(scoring, now.toISOString(), 30_000, at(ms)))).toEqual([200_000n, 100_000n, 0n, 0n]);
    expect(quickBonus({ ...scoring, quickMilli: undefined }, now.toISOString(), 30_000, now)).toBe(0n);
    expect(quickBonus(scoring, undefined, 30_000, now)).toBe(0n);
  });
});

describe('Where in the world?: fog of war, taps cost points (page 43)', () => {
  const fog = settings(undefined, { map: { see: 'fog', tapCost: true } });
  const tapped = (taps: number, given = fog) => judgeResult('where-in-the-world', given, startMinigame('where-in-the-world', given, now), { value: 0, pin: queenstown, taps } as never, later);
  const row = (playerId: string, value: number, taps?: number) => ({ playerId, teamId: null, value: { kind: 'minigame', value, ...(taps === undefined ? {} : { taps }) } });

  it('keeps the taps only when they cost points, and never more than 999', () => {
    expect(tapped(7).taps).toBe(7);
    expect(tapped(5000).taps).toBe(999);
    expect(tapped(7, settings(undefined, { map: { see: 'fog' } })).taps).toBeUndefined();
    expect(tapped(7, settings(undefined, { map: { see: 'full', tapCost: true } })).taps).toBeUndefined();
  });

  it('takes 20 points off for every tap after the third, never below nothing', () => {
    const outcome = minigameOutcome(rules({ settings: fog }), [row(ids[0], 0, 3), row(ids[1], 0, 8), row(ids[2], 186_350, 50)], null, 'stage');
    expect(Object.fromEntries(outcome.awards.map(award => [award.playerId, award.amountMilli]))).toEqual({ [ids[0]]: 1_000_000n, [ids[1]]: 900_000n });
    // The far pin scores nothing after its taps: no award at all, as for any result worth nothing.
    expect(outcome.awards.some(award => award.playerId === ids[2])).toBe(false);
    // Without Taps cost points the same taps cost nothing.
    const free = minigameOutcome(rules({ settings: settings(undefined, { map: { see: 'fog' } }) }), [row(ids[1], 0, 8)], null, 'stage');
    expect(free.awards[0]?.amountMilli).toBe(1_000_000n);
  });

  it('charges a team the average tap cost of its members, not nothing', () => {
    const team = '20000000-0000-4000-8000-000000000001';
    const context = { members: new Map([[team, [ids[0], ids[1]]]]), teamOf: new Map([[ids[0], team], [ids[1], team]]), answers: 'everyone' } as unknown as TeamContext;
    // 3 taps are free, 13 cost 200: the team pays 100 off its best pin.
    const outcome = minigameOutcome(rules({ settings: fog }), [row(ids[0], 0, 3), row(ids[1], 0, 13)], context, 'stage');
    expect(new Set(outcome.awards.map(award => award.amountMilli))).toEqual(new Set([900_000n]));
  });
});
