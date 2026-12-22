import { describe, expect, it } from 'vitest';
import type { MinigameStage } from '../../src/game/definition.js';
import { changePlaces, hostPlaces, joinPlays, lateLock, openPlace, placeStage, swapNow } from '../../src/minigames/where-in-the-world/places.js';

const spot = (lat: number, lon: number, name: string) => ({ kind: 'spot' as const, at: { lat, lon }, name });
const places = [spot(35, 135, 'Kyoto, Japan'), spot(-33, -71, 'Valparaíso, Chile'), spot(41, 44, 'Tbilisi, Georgia')].map(answer => ({ answer }));
const scene = (settings: Record<string, unknown>, scoring?: MinigameStage['scoring']) => ({
  id: 'where', kind: 'minigame', game: 'where-in-the-world', title: 'Where?', durationMs: 30_000,
  settings: { answer: places[0]!.answer, places, ...settings }, ...(scoring ? { scoring } : {}) }) as unknown as MinigameStage;

describe('where in the world: a total split over the places', () => {
  it('gives each place its even share of the points and of the speed bonus, in whole points', () => {
    const stage = scene({ split: true }, { kind: 'halve', distance: 1500, pointsMilli: '1000000', quickMilli: '200000' });
    const run = placeStage(stage, { index: 1, count: 3 });
    expect(run.scoring).toEqual({ kind: 'halve', distance: 1500, pointsMilli: '333000', quickMilli: '66000' });
    expect((run.settings as { answer: { name: string } }).answer.name).toBe('Valparaíso, Chile');
  });

  it('splits the standard points when the scene has no scoring of its own', () => {
    expect(placeStage(scene({ split: true }), { index: 0, count: 4 }).scoring).toMatchObject({ kind: 'halve', pointsMilli: '250000' });
  });

  it('keeps the full points for each place without the split, and with one place', () => {
    const scoring = { kind: 'within' as const, distance: 300, pointsMilli: '900000' };
    expect(placeStage(scene({}, scoring), { index: 0, count: 3 }).scoring).toEqual(scoring);
    expect(placeStage(scene({ split: true }, scoring), { index: 0, count: 1 }).scoring).toEqual(scoring);
  });
});

// A scene drawn from a pack beforehand (its places came from the pack, so each may be swapped for another).
const packed = () => scene({ draw: { pack: 'world-cities', count: 3, level: 'medium' }, places: places.map(place => ({ ...place, from: 'pack' })) });
const name = (stage: MinigameStage) => (stage.settings as { answer: { name: string } }).answer.name;

describe('where in the world: the host changes tonight\'s places', () => {
  it('skips the place being played without changing the places to come', () => {
    const changed = changePlaces(packed(), { index: 0, count: 3 }, 'skip', 0, {});
    expect(changed).toMatchObject({ restart: true, place: { index: 0, count: 3, skipped: true } });
    const next = openPlace(packed(), changed!.place, {})!.place;
    expect(next).toMatchObject({ index: 1, count: 3 });
    expect(name(placeStage(packed(), next))).toBe('Valparaíso, Chile');
  });

  it('removes a place to come: the places after it move up and the count shrinks', () => {
    const changed = changePlaces(packed(), { index: 0, count: 3 }, 'remove', 1, {})!;
    expect(changed.restart).toBe(false);
    expect(changed.place).toMatchObject({ count: 2, plan: { order: [0, 2] } });
    const next = openPlace(packed(), changed.place, {})!.place;
    expect(next).toMatchObject({ index: 1, count: 2 });
    expect(name(placeStage(packed(), next))).toBe('Tbilisi, Georgia');
  });

  it('never removes the place being played, the last one left, or places drawn live', () => {
    expect(changePlaces(packed(), { index: 0, count: 3 }, 'remove', 0, {})).toBeNull();
    expect(changePlaces(packed(), { index: 0, count: 1, plan: { order: [2] } }, 'remove', 0, {})).toBeNull();
    const live = scene({ draw: { pack: 'world-cities', count: 3, live: true } });
    expect(changePlaces(live, { index: 0, count: 3 }, 'remove', 1, {})).toBeNull();
  });

  it('swaps a place to come for another from the pack, kept until that place opens', () => {
    const changed = changePlaces(packed(), { index: 0, count: 3 }, 'swap', 2, {})!;
    expect(changed.restart).toBe(false);
    const fresh = changed.place.plan!.swaps!['2']!;
    expect(fresh.answer.name).not.toBe('Tbilisi, Georgia');
    expect(changed.used).toContain(fresh.packId);
    const second = openPlace(packed(), changed.place, changed.used)!.place;
    const third = openPlace(packed(), second, changed.used)!.place;
    expect(placeStage(packed(), third).settings).toMatchObject({ answer: { name: fresh.answer.name } });
    expect(third.plan?.swaps).toBeUndefined();
  });

  it('swapping the place being played plays the same place again with the new one', () => {
    const changed = changePlaces(packed(), { index: 1, count: 3 }, 'swap', 1, {})!;
    expect(changed.place).toMatchObject({ again: true, skipped: true });
    const again = openPlace(packed(), changed.place, changed.used)!.place;
    expect(again.index).toBe(1);
    expect(name(placeStage(packed(), again))).toBe(changed.place.plan!.swaps!['1']!.answer.name);
    // Before the place has started, the swap is this run's place at once.
    expect(swapNow(packed(), changed.place)).toMatchObject({ index: 1, drawn: changed.place.plan!.swaps!['1'] });
  });

  it('does not swap places picked by hand (there is no pack to draw from)', () => {
    expect(changePlaces(scene({}), { index: 0, count: 3 }, 'swap', 1, {})).toBeNull();
    expect(hostPlaces(scene({}), { index: 0, count: 3 }, true)?.coming.map(place => place.swap)).toEqual([false, false]);
  });

  it('lists this place and the places to come for the host', () => {
    const list = hostPlaces(packed(), { index: 1, count: 3 }, true)!;
    expect(list.current).toMatchObject({ index: 1, name: 'Valparaíso, Chile', swap: true, remove: false });
    expect(list.coming).toMatchObject([{ index: 2, name: 'Tbilisi, Georgia', swap: true, remove: true }]);
  });
});

describe('where in the world: joining halfway and pins sent late', () => {
  const now = new Date('2026-12-22T20:00:30Z');
  it('plays the place when 10 seconds or more were left on joining, otherwise waits', () => {
    const run = { deadlineAt: new Date('2026-12-22T20:00:45Z'), pausedRemainingMs: null };
    expect(joinPlays(new Date('2026-12-22T20:00:35Z'), run)).toBe(true);
    expect(joinPlays(new Date('2026-12-22T20:00:36Z'), run)).toBe(false);
    expect(joinPlays(now, { deadlineAt: null, pausedRemainingMs: null })).toBe(true);
    expect(joinPlays(now, { deadlineAt: null, pausedRemainingMs: 4000 })).toBe(false);
  });

  it('counts a pin locked in before time was up that arrives before the reveal', () => {
    const closed = { status: 'CLOSED', revealedAt: null, closedAt: new Date('2026-12-22T20:00:20Z'), deadlineAt: null };
    const startsAt = '2026-12-22T20:00:00.000Z';
    expect(lateLock('2026-12-22T20:00:12.000Z', closed, startsAt, now)?.toISOString()).toBe('2026-12-22T20:00:12.000Z');
    // Locked in after time was up, before the place started, or claimed for a moment still to come: the usual rules.
    expect(lateLock('2026-12-22T20:00:21.000Z', closed, startsAt, now)).toBeNull();
    expect(lateLock('2026-12-22T19:59:59.000Z', closed, startsAt, now)).toBeNull();
    expect(lateLock('2026-12-22T20:00:12.000Z', { ...closed, revealedAt: new Date('2026-12-22T20:00:25Z') }, startsAt, now)).toBeNull();
    expect(lateLock('2026-12-22T20:00:12.000Z', closed, startsAt, new Date('2026-12-22T20:20:00Z'))).toBeNull();
    // While the place still runs a pin is an ordinary one.
    expect(lateLock('2026-12-22T20:00:12.000Z', { status: 'ACTIVE', revealedAt: null, closedAt: null, deadlineAt: new Date('2026-12-22T20:00:40Z') }, startsAt, now)).toBeNull();
  });
});
