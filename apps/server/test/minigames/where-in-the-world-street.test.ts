import { describe, expect, it } from 'vitest';
import type { MinigameStage } from '../../src/game/definition.js';
import { changePlaces, hostPlaces, openPlace, placeStage } from '../../src/minigames/where-in-the-world/places.js';

const credit = { source: 'mapillary' as const, by: '@lisboa_walks', licence: 'CC BY-SA' };
const picture = (n: number) => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}` });
const place = (name: string, lat: number, n: number) => ({ answer: { kind: 'spot' as const, at: { lat, lon: 0 }, name }, from: 'pack' as const, packId: `c:${n}`, picture: picture(n), street: { id: String(1000 + n), pano: true, credit } });
const scene = (settings: Record<string, unknown>) => ({ id: 'where', kind: 'minigame', game: 'where-in-the-world', title: 'Where?', durationMs: 30_000,
  settings: { answer: place('Lisbon', 38, 1).answer, places: [place('Lisbon', 38, 1), place('Porto', 41, 2)], clue: 'street', draw: { pack: 'world-cities', count: 2, level: 'medium' },
    spares: [place('Hanoi', 21, 9)], ...settings } }) as unknown as MinigameStage;
const shown = (stage: MinigameStage) => (stage.settings as { shown?: unknown }).shown;

describe('street view: what a run of the scene shows', () => {
  it('gives the place its street and still, and keeps the spares out of the run', () => {
    const run = placeStage(scene({}), { index: 1, count: 2 });
    expect(shown(run)).toEqual({ street: { id: '1002', pano: true }, credit });
    expect(run.media).toEqual({ id: picture(2).id, kind: 'image' });
    expect(run.settings).not.toHaveProperty('spares');
    expect(JSON.stringify(run.settings)).not.toContain('Hanoi');
  });

  it('shows only the credit of a Surprise me photo, and no street without the street clue', () => {
    const surprise = scene({ clue: undefined, surprise: { mapillary: true }, places: [{ ...place('Lisbon', 38, 1), street: undefined, credit }] });
    expect(shown(placeStage(surprise, { index: 0, count: 1 }))).toEqual({ credit });
  });

  it('swaps a place for a spare found in the editor, with its street, never drawing one without', () => {
    const changed = changePlaces(scene({}), { index: 0, count: 2 }, 'swap', 1, {})!;
    expect(changed.place.plan?.swaps?.['1']).toMatchObject({ packId: 'c:9', street: { id: '1009' } });
    const next = openPlace(scene({}), changed.place, {})!.place;
    expect(shown(placeStage(scene({}), next))).toMatchObject({ street: { id: '1009' } });
    // The only spare is taken: no second swap.
    expect(changePlaces(scene({}), { ...changed.place }, 'swap', 1, { geoUsed: ['c:9'] })).toBeNull();
    expect(hostPlaces(scene({ spares: [] }), { index: 0, count: 2 }, true)?.current.swap).toBe(false);
  });

  it('gives everyone the still photo when the host says so, and the place goes on', () => {
    const changed = changePlaces(scene({}), { index: 0, count: 2 }, 'still', 0, {})!;
    expect(changed).toMatchObject({ restart: false, place: { still: true } });
    expect(shown(placeStage(scene({}), changed.place))).toEqual({ credit });
    expect(hostPlaces(scene({}), { index: 0, count: 2 }, true)?.street).toBe(true);
    expect(hostPlaces(scene({}), changed.place, true)?.street).toBeUndefined();
    expect(changePlaces(scene({ clue: 'photo' }), { index: 0, count: 2 }, 'still', 0, {})).toBeNull();
  });
});
