import { defaultLook, formatKm, isMapGameName, LOOK_COLORS, type GeoAnswer, type GeoCredit, type RoomSnapshot } from '@party/contracts';
import { translate } from '../../i18n/texts.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** A player's pin: their own colour and initial (the avatar's colour), and their name for the tags and the list. */
export function playerPin(state: RoomSnapshot, playerId: string | null) {
  const player = state.players.find(candidate => candidate.id === playerId);
  const look = player?.look ?? defaultLook(playerId ?? 'former');
  const name = player?.displayName ?? 'Former player';
  return { color: LOOK_COLORS[look.color] ?? '#8B74FF', label: [...name][0]?.toLocaleUpperCase() ?? '?', name, look };
}

/** Whole points with thousands separators, as the boards: “+1,000”, “+741”, “0”. */
export const geoPoints = (milli: string | bigint | number | undefined) => {
  const points = Math.round(Number(milli ?? 0) / 1000);
  return points > 0 ? `+${points.toLocaleString('en-US')}` : points.toLocaleString('en-US');
};

/** A result's distance in words: “647 km”, under 10 km one decimal. The value is in tenths of a km. */
export const geoKm = (tenths: number) => translate('where-in-the-world', 'km', { km: formatKm(tenths / 10) });

/** The line under the clue: how to see the picture, or that anywhere inside the area counts. */
export function clueLine(stage: Stage): string | null {
  const settings = stage.minigame?.settings ?? {};
  const kind = settings['answerKind'] as GeoAnswer['kind'] | undefined;
  // When inside does not count as spot on, the distance is still to the area's edge: no “anywhere inside” line.
  if (settings['inside'] === false) return stage.media?.kind === 'image' ? translate('where-in-the-world', 'cluePicture') : null;
  if (kind === 'city') return translate('where-in-the-world', 'insideCity');
  if (kind === 'region') return translate('where-in-the-world', 'insideRegion');
  if (kind === 'country') return translate('where-in-the-world', 'insideCountry');
  return stage.media?.kind === 'image' ? translate('where-in-the-world', 'cluePicture') : null;
}

/** The question while guessing: “Where is Kyoto, Japan?” when the place's name is the clue (in the viewer's language). */
export function geoQuestion(stage: Stage, language: string, state?: RoomSnapshot): string {
  // A player's own photo (page 42): its owner is told; the others hear whose it is when the scene says so.
  if (stage.minigame?.geoOwn) return translate('where-in-the-world', 'photoYours');
  if (stage.minigame?.geoBy && state) return translate('where-in-the-world', 'photoWhere', { name: playerPin(state, stage.minigame.geoBy).name });
  const clue = stage.minigame?.geoClue;
  // The game's name is no question.
  if (!clue) return isMapGameName(stage.prompt) ? translate('while-playing', 'street') : stage.prompt;
  return translate('where-in-the-world', 'whereIs', { name: clue.names?.[language as 'en'] ?? clue.name });
}
/** A street a screen can show: Mapillary's (with its token) or a Google street's pictures (owner, 24 Dec 2026). */
export type ShownStreet = { kind: 'mapillary'; id: string; pano: boolean } | { kind: 'google'; heading: number };
/** The street (or found photo's credit) of the place on show, and the token a Mapillary viewer needs (page 45). */
export function streetOf(stage: Stage): { street: ShownStreet | null; credit: GeoCredit | null; token: string | null } {
  const shown = (stage.minigame?.settings as { shown?: { street?: { id: string; pano: boolean } | { google: true; heading: number }; credit?: GeoCredit } } | undefined)?.shown;
  const token = stage.minigame?.geoStreetToken ?? null; const raw = shown?.street;
  const street: ShownStreet | null = !raw ? null : 'google' in raw ? { kind: 'google', heading: raw.heading } : token ? { kind: 'mapillary', id: raw.id, pano: raw.pano } : null;
  return { street, credit: shown?.credit ?? null, token };
}
/** “Place 2 of 8” when a scene plays several places. */
export const geoPlaceLine = (stage: Stage): string | null => {
  const place = stage.minigame?.geoPlace;
  return place && place.count > 1 ? translate('where-in-the-world', 'placeNofM', { n: place.index + 1, count: place.count }) : null;
};
