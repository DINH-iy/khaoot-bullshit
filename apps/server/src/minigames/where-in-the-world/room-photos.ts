import { GEO_PHOTOS_PER_PLAYER, GeoRoomPhotoSchema, GeoSettingsSchema, MAX_ROOM_PHOTOS, type GeoPoint, type GeoRoomPhoto } from '@party/contracts';
import { z } from 'zod';
import type { GameDefinition } from '../../game/definition.js';
import { RoomError } from '../../rooms/security.js';

/**
 * Photos players add in the lobby (page 42; owner, 22 Dec 2026: in the lobby). A game takes them when one of its map
 * scenes asks for players' photos (`settings.players`). The room keeps each photo's place in its state, never sent to a
 * phone before the reveal; the photo itself is a room file without any metadata.
 */
export function photosScene(definition: GameDefinition): { max: number; owner: 'after' | 'now' | 'never' } | null {
  for (const node of definition.nodes) for (const stage of node.stages) {
    if (stage.kind !== 'minigame' || stage.game !== 'where-in-the-world') continue;
    const settings = GeoSettingsSchema.safeParse(stage.settings);
    if (settings.success && settings.data.players) return { max: settings.data.players.max ?? GEO_PHOTOS_PER_PLAYER.standard, owner: settings.data.players.owner ?? 'after' };
  }
  return null;
}

export const roomPhotos = (state: unknown): GeoRoomPhoto[] => z.array(GeoRoomPhotoSchema).catch([]).parse((state as { geoPhotos?: unknown } | null)?.geoPhotos);

/** The room's photos with one more; refused past the player's or the room's limit. */
export function withPhoto(photos: GeoRoomPhoto[], photo: GeoRoomPhoto, max: number): GeoRoomPhoto[] {
  if (photos.filter(item => item.playerId === photo.playerId).length >= max) throw new RoomError('INVALID_STATE');
  if (photos.length >= MAX_ROOM_PHOTOS) throw new RoomError('STORAGE_FULL');
  return [...photos, photo];
}
/** A player's own photo, found; anyone else's is not theirs to change. */
function own(photos: GeoRoomPhoto[], id: string, playerId: string): GeoRoomPhoto {
  const photo = photos.find(item => item.id === id);
  if (!photo || photo.playerId !== playerId) throw new RoomError('FORBIDDEN');
  return photo;
}
/** A pin dropped for a photo without a location (or a better one), with the place's name when the player picked one. */
export function pinned(photos: GeoRoomPhoto[], id: string, playerId: string, at: GeoPoint, name: string | null, country: string | null): GeoRoomPhoto[] {
  own(photos, id, playerId);
  return photos.map(item => item.id === id ? { ...item, at, name, country } : item);
}
export function without(photos: GeoRoomPhoto[], id: string, playerId: string | null): GeoRoomPhoto[] {
  if (playerId) own(photos, id, playerId);
  return photos.filter(item => item.id !== id);
}

/** The lobby's view for one phone: how many it may add, its own (with whether each has a place), and the room's count. */
export function lobbyPhotos(photos: GeoRoomPhoto[], playerId: string | null, max: number, sessionId: string) {
  const mine = playerId ? photos.filter(item => item.playerId === playerId) : [];
  return { max, own: mine.map(item => ({ id: item.id, located: item.at !== null, url: `/api/rooms/${sessionId}/assets/${item.id}` })), total: photos.filter(item => item.at).length };
}
