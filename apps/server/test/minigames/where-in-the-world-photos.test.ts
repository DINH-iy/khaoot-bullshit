import type { GeoRoomPhoto } from '@party/contracts';
import { describe, expect, it } from 'vitest';
import type { MinigameStage } from '../../src/game/definition.js';
import { openPlace, placeStage, runPhoto } from '../../src/minigames/where-in-the-world/places.js';
import { lobbyPhotos, pinned, withPhoto, without } from '../../src/minigames/where-in-the-world/room-photos.js';
import { readRoomState } from '../../src/rooms/reclaim.js';

const mila = '11111111-1111-4111-8111-111111111111'; const joris = '22222222-2222-4222-8222-222222222222';
const photo = (id: number, playerId: string, at: { lat: number; lon: number } | null, name: string | null = null): GeoRoomPhoto => ({
  id: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`, playerId, at, name, country: null, addedAt: '2026-12-22T20:00:00.000Z' });
const scene = (settings: Record<string, unknown>) => ({ id: 'where', kind: 'minigame', game: 'where-in-the-world', title: 'Where?', durationMs: 30_000,
  settings: { answer: { kind: 'spot', at: { lat: 0, lon: 0 }, name: 'Stand-in' }, ...settings } }) as unknown as MinigameStage;
const answerOf = (stage: MinigameStage) => (stage.settings as { answer: { at: { lat: number }; name?: string } }).answer;

describe('where in the world: players’ photos from the lobby', () => {
  it('keeps each player to their number of photos and the room to its limit', () => {
    let photos = [photo(1, mila, null)];
    photos = withPhoto(photos, photo(2, mila, null), 2);
    expect(() => withPhoto(photos, photo(3, mila, null), 2)).toThrow('INVALID_STATE');
    expect(withPhoto(photos, photo(3, joris, null), 2)).toHaveLength(3);
    const full = Array.from({ length: 120 }, (_, index) => photo(index + 10, `${'3'.repeat(8)}-3333-4333-8333-${String(index).padStart(12, '0')}`, null));
    expect(() => withPhoto(full, photo(9, mila, null), 5)).toThrow('STORAGE_FULL');
  });

  it('lets only the owner pin or remove a photo', () => {
    const photos = [photo(1, mila, null)];
    expect(() => pinned(photos, photos[0]!.id, joris, { lat: 1, lon: 1 }, null, null)).toThrow('FORBIDDEN');
    expect(() => without(photos, photos[0]!.id, joris)).toThrow('FORBIDDEN');
    expect(pinned(photos, photos[0]!.id, mila, { lat: 43.2, lon: 16.6 }, 'Hvar, Croatia', 'HR')[0]).toMatchObject({ at: { lat: 43.2 }, name: 'Hvar, Croatia' });
    expect(without(photos, photos[0]!.id, mila)).toEqual([]);
  });

  it('tells a phone only whether its own photos have a place, never where', () => {
    const view = lobbyPhotos([photo(1, mila, { lat: 38.7, lon: -9.1 }, 'Lisbon, Portugal'), photo(2, mila, null), photo(3, joris, { lat: 48.8, lon: 2.3 })], mila, 3, 'room');
    expect(view).toEqual({ max: 3, total: 2, own: [{ id: photo(1, mila, null).id, located: true, url: `/api/rooms/room/assets/${photo(1, mila, null).id}` }, { id: photo(2, mila, null).id, located: false, url: `/api/rooms/room/assets/${photo(2, mila, null).id}` }] });
    expect(JSON.stringify(view)).not.toMatch(/Lisbon|38\.7/);
  });

  it('plays the photos with a place, after the scene’s own places, each with its owner', () => {
    const state = { geoPhotos: [photo(1, mila, { lat: 38.7, lon: -9.1 }, 'Lisbon, Portugal'), photo(2, joris, null), photo(3, joris, { lat: 48.8, lon: 2.3 }, 'Paris, France')] };
    const own = scene({ players: {}, places: [{ answer: { kind: 'spot', at: { lat: 35, lon: 135 }, name: 'Kyoto, Japan' } }] });
    const first = openPlace(own, null, state)!.place;
    expect(first.count).toBe(3);
    expect(runPhoto(own, first)).toBeNull();
    const second = openPlace(own, first, state)!.place;
    expect(runPhoto(own, second)).toEqual({ id: photo(1, mila, null).id, playerId: mila });
    expect(answerOf(placeStage(own, second)).name).toBe('Lisbon, Portugal');
    expect(placeStage(own, second).media).toEqual({ id: photo(1, mila, null).id, kind: 'image' });
    // A photo added after the scene began waits for the next game: the list was taken when it started.
    const later = { geoPhotos: [...state.geoPhotos, photo(4, mila, { lat: 1, lon: 1 })] };
    expect(openPlace(own, second, later)!.place).toMatchObject({ index: 2, count: 3 });
  });

  it('plays only the photos when the scene has no places of its own, the photo always as its clue', () => {
    const only = scene({ players: { owner: 'now' }, clue: 'name' });
    const first = openPlace(only, null, { geoPhotos: [photo(1, mila, { lat: 38.7, lon: -9.1 }, 'Lisbon, Portugal')] })!.place;
    expect(first.count).toBe(1);
    expect(runPhoto(only, first)?.playerId).toBe(mila);
    expect(placeStage(only, first).media?.id).toBe(photo(1, mila, null).id);
    // Without any photo it falls back on the scene's own answer.
    expect(answerOf(placeStage(only, openPlace(only, null, {})!.place)).name).toBe('Stand-in');
  });

  it('keeps the photos and the places used in the room state', () => {
    const state = readRoomState({ geoUsed: ['cities:1'], geoPhotos: [photo(1, mila, null)] });
    expect(state).toMatchObject({ geoUsed: ['cities:1'], geoPhotos: [{ playerId: mila }] });
  });
});
