import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { COUNTRIES, GEO_JOIN_PLAY_MS, GOOGLE_STILL_MEDIA_ID, GeoAnswerSchema, GeoRoundSchema, GeoSettingsSchema, MAX_GEO_PLACES, MAX_ROOM_PHOTOS, geoRounds, isCountryPlay, minigameScoring, type GeoAnswer, type GeoPlaceView, type GeoRound, type GeoSettings, type PackDraw } from '@party/contracts';
import type { MinigameStage } from '../../game/definition.js';
import { drawPlaces, packPlace, placeAnswer } from '../../geo/packs.js';
import { roomPhotos } from './room-photos.js';
import { bordersOf, borderWith, placeNumber, roundCountry } from './modes.js';
import { flagExists } from './flags.js';

/**
 * Several places in one scene (pages 43 and 46). Each place is played as its own run of the scene, like the cards of
 * Who wrote this?: the run's presentation says which place it is (`geoPlace`), and locateRunStage hands every reader
 * (judging, scoring, the views) the scene with that place's answer, picture and text. The steps before play before the
 * first place, the steps after after the last.
 *
 * Drawn live (`draw.live`): a room gets its own places from the pack when each place opens, never one the room has had
 * (the room's `geoUsed`); the next one is drawn ahead, so the host sees it and may draw another before starting it.
 * A drawn place's answer lives in the run's presentation, which no view hands out (views pick their fields).
 */
// A spare found in the editor (street view, Surprise me) brings its picture, street and credit along.
const Drawn = z.strictObject({ packId: z.string().max(40), answer: GeoAnswerSchema, picture: z.strictObject({ id: z.uuid() }).optional(),
  street: GeoRoundSchema.shape.street, credit: GeoRoundSchema.shape.credit, with: GeoRoundSchema.shape.with });
// The host's changes to tonight's places (page 48, board 13), carried from place to place: which of the scene's places
// are still played, in order (Remove), and places swapped for another from the pack (by the scene's place number, or
// drawn live by position).
// `photos`: the players' photos the room had when the scene began (page 42), played after the scene's own places.
const Photo = z.strictObject({ id: z.uuid(), playerId: z.uuid(), answer: GeoAnswerSchema });
const Plan = z.strictObject({ order: z.array(z.number().int().min(0).max(199)).max(MAX_GEO_PLACES + MAX_ROOM_PHOTOS).optional(), swaps: z.record(z.string().max(3), Drawn).optional(),
  photos: z.array(Photo).max(MAX_ROOM_PHOTOS).optional() });
export const GeoPlaceRunSchema = z.strictObject({
  index: z.number().int().min(0), count: z.number().int().min(1),
  drawn: Drawn.optional(),
  // The next live place, drawn ahead (the host's “Next place” card); taken when the next place opens.
  next: Drawn.optional(),
  plan: Plan.optional(),
  // Swapped while played: the next run plays this place again, with the new one. Skipped or swapped: nobody scores it.
  again: z.literal(true).optional(), skipped: z.literal(true).optional(),
  // Street view not loading for some (page 48, board 14): the host gave everyone the place's still photo instead.
  still: z.literal(true).optional(),
});
export type GeoPlaceRun = z.infer<typeof GeoPlaceRunSchema>;
export const readGeoPlace = (presentation: unknown): GeoPlaceRun | null => GeoPlaceRunSchema.safeParse((presentation as { geoPlace?: unknown } | null)?.geoPlace).data ?? null;
/** Another place of the scene follows this run. */
export const moreGeoPlaces = (presentation: unknown) => { const place = readGeoPlace(presentation); return place !== null && (place.index + 1 < place.count || place.again === true); };

const settingsOf = (stage: MinigameStage): GeoSettings | null => stage.game === 'where-in-the-world' ? GeoSettingsSchema.safeParse(stage.settings).data ?? null : null;
/** A scene that plays places one after another (or draws them live); an older scene with one answer plays as before. */
export const playsPlaces = (stage: MinigameStage) => { const settings = settingsOf(stage); return Boolean(settings && (settings.places?.length || settings.draw?.live || settings.players)); };

/**
 * The places a scene plays tonight, by number: its own places (a scene of players' photos only has none), then the
 * players' photos taken in when it began. A photo is a spot without a picture of the game's own: views show the room file.
 */
function roundsOf(settings: GeoSettings, run: Pick<GeoPlaceRun, 'plan'> | null | undefined): (GeoRound & { player?: true })[] {
  const own = settings.players && !settings.places?.length ? [] : geoRounds(settings);
  const photos = (run?.plan?.photos ?? []).map(photo => ({ answer: photo.answer, picture: { id: photo.id }, from: 'photo' as const, player: true as const }));
  return own.length || photos.length ? [...own, ...photos] : geoRounds(settings);
}
/** The player's photo a run plays, if it is one (its picture and whose it is). */
export function runPhoto(stage: MinigameStage, run: GeoPlaceRun): { id: string; playerId: string } | null {
  const settings = settingsOf(stage); if (!settings?.players || run.drawn) return null;
  const own = settings.places?.length ? geoRounds(settings).length : 0;
  const photo = run.plan?.photos?.[roundIndex(run, run.index) - own];
  return photo ? { id: photo.id, playerId: photo.playerId } : null;
}

/** The scene as one run plays it: that place's answer (and picture), no list. */
export function placeStage(stage: MinigameStage, run: GeoPlaceRun, live?: GeoLive): MinigameStage {
  const settings = settingsOf(stage); if (!settings) return stage;
  // A place swapped for one from the pack plays as that place: its name is the clue, no picture or riddle of its own.
  const round = settings.draw?.live || run.drawn ? null : roundsOf(settings, run)[roundIndex(run, run.index)];
  const answer: GeoAnswer = run.drawn?.answer ?? round?.answer ?? settings.answer;
  const { places: _places, draw: _draw, spares: _spares, shown: _shown, ...plain } = settings;
  // Street view or a found photo (page 45; page 43 board 05): what this place shows, and the credit its licence asks for.
  const found = run.drawn ?? round;
  // A Google street (owner, 24 Dec 2026) sends only that it is one; its panorama stays the run's secret, and its pictures,
  // the still included, come from /api/geo/street/<run>/<view> (street-pictures.ts), so no still is in the library.
  const google = found?.street && 'google' in found.street ? found.street : null;
  const street = settings.clue === 'street' && found?.street && !run.still
    ? google ? { google: true as const, heading: google.heading } : 'id' in found.street ? { id: found.street.id, pano: found.street.pano } : undefined : undefined;
  // The still of a street is the street's own picture too: its credit stays when the host gave everyone the photo.
  const credit = settings.clue === 'street' && found?.street ? found.street.credit : found?.credit;
  const shown = street || credit ? { ...plain, shown: { ...(street ? { street } : {}), ...(credit ? { credit } : {}) } } : plain;
  const rest = google ? { ...shown, secret: { ...shown.secret, street: { google: google.google, heading: google.heading } } } : shown;
  // A player's photo is always the clue: its name would give the place away. A street's still is its stand-in.
  const still = google ? { id: GOOGLE_STILL_MEDIA_ID } : found?.picture;
  const picture = still && ((round && 'player' in round && round.player) || (settings.clue !== 'name' && settings.clue !== 'text')) ? { media: { id: still.id, kind: 'image' as const } } : {};
  // A riddle as the clue: the place's own line of text is the run's question.
  const text = round?.text && settings.clue === 'text' ? { prompt: round.text } : {};
  const played = withPlay({ ...rest, answer }, round ?? undefined, run.drawn?.packId ?? round?.packId, stage.durationMs, live, run.drawn?.with);
  return { ...stage, ...picture, ...text, ...splitScoring(minigameScoring('where-in-the-world', stage.scoring, played) ?? undefined, settings.split ? run.count : 1), settings: played as MinigameStage['settings'] };
}

/** A scene of one place (no list) as a run plays it: its secret worked out like a place's (the other map games). */
export function singleStage(stage: MinigameStage, live?: GeoLive): MinigameStage {
  const settings = settingsOf(stage); if (!settings || (!settings.play && !settings.count)) return stage;
  return { ...stage, settings: withPlay(settings, undefined, undefined, stage.durationMs, live) as MinigameStage['settings'] };
}

/** The value of a live question (Where & how many: weather, the time, bikes), fetched when the place started and kept. */
export const GeoLiveSchema = z.strictObject({ value: z.number().finite(), source: z.string().max(120) });
export type GeoLive = z.infer<typeof GeoLiveSchema>;
export const readGeoLive = (presentation: unknown): GeoLive | undefined => GeoLiveSchema.safeParse((presentation as { geoLive?: unknown } | null)?.geoLive).data;

/**
 * The other map games (page 44): what the run keeps secret and never sends, worked out for the place played: its
 * country (flag, shape, neighbours, border) and the neighbour across the border, the real number (Where & how many), the play time (Neighbours' wrong taps). Which
 * way?'s city A comes from the place or the scene (it is on the map for everyone).
 */
function withPlay(settings: GeoSettings, round: GeoRound | undefined, packId: string | undefined, durationMs: number | null, live: GeoLive | undefined, partner?: string): GeoSettings {
  if (!settings.play && !settings.count) return settings;
  const code = isCountryPlay(settings.play) ? roundCountry(round ? { ...round, ...(packId ? { packId } : {}) } : packId ? { packId } : undefined, settings.answer) : null;
  const other = settings.play === 'border' && code ? borderWith(code, partner ?? round?.with) : null;
  const number = placeNumber(settings, round, packId, live);
  const start = round?.start ?? settings.start;
  const question = settings.count && round?.number?.question ? { question: round.number.question } : {};
  const secret = { ...settings.secret, ...(code ? { code } : {}), ...(other ? { with: other } : {}), ...(number ? { number: number.value, numberSource: number.source } : {}), ...question, ...(durationMs ? { playMs: durationMs } : {}) };
  return { ...settings, ...(start ? { start } : {}), ...(Object.keys(secret).length ? { secret } : {}) };
}

/** A total split evenly over `count` places: each place's top points (and speed bonus) are the total's share, in whole points. */
function splitScoring(scoring: MinigameStage['scoring'], count: number): Pick<MinigameStage, 'scoring'> | object {
  if (!scoring || count <= 1) return {};
  const share = (milli: string) => String(BigInt(milli) / 1000n / BigInt(count) * 1000n);
  const quick = 'quickMilli' in scoring && scoring.quickMilli !== undefined ? { quickMilli: share(scoring.quickMilli) } : {};
  return { scoring: { ...scoring, pointsMilli: share(scoring.pointsMilli), ...quick } };
}

/** A room's places so far (pack ids), kept in its state. */
export const usedPlaces = (roomState: unknown): string[] => z.array(z.string()).catch([]).parse((roomState as { geoUsed?: unknown } | null)?.geoUsed);

/**
 * Countries a map game cannot play (page 44): Whose flag? without a flag file, Neighbours without a land neighbour,
 * Draw the border without a border long enough to draw.
 * A live draw leaves them out.
 */
const cannotPlay = new Map<string, ReadonlySet<string>>();
function unplayable(play: GeoSettings['play']): ReadonlySet<string> {
  if (play !== 'flag' && play !== 'neighbours' && play !== 'border') return new Set();
  let codes = cannotPlay.get(play);
  if (!codes) { codes = new Set(COUNTRIES.filter(country => play === 'flag' ? !flagExists(country.code) : play === 'border' ? !bordersOf(country.code).length : !country.neighbours.length).map(country => `cc${country.code}`)); cannotPlay.set(play, codes); }
  return codes;
}

function drawOne(draw: PackDraw, used: ReadonlySet<string>, play?: GeoSettings['play']): z.infer<typeof Drawn> | null {
  const skip = unplayable(play);
  // A pack that has run out for this room starts over (better a place again than no round).
  const [place] = drawPlaces(draw.pack, draw.area, draw.level, 1, new Set([...used, ...skip]));
  const again = place ?? drawPlaces(draw.pack, draw.area, draw.level, 1, skip)[0];
  // Draw the border: with any of its neighbours, so the same country can come with another border.
  const partners = again && play === 'border' ? bordersOf(again.id.slice(2)) : [];
  return again ? { packId: again.id, answer: placeAnswer(again), ...(partners.length ? { with: partners[randomInt(partners.length)]! } : {}) } : null;
}

/**
 * The place a new run plays: the first, or the one after `previous`. Live: drawn now (or the one drawn ahead), with
 * the following one drawn ahead too. Returns the run's `geoPlace` and the pack ids the room has now used.
 */
export function openPlace(stage: MinigameStage, previous: GeoPlaceRun | null, roomState: unknown): { place: GeoPlaceRun; used: string[] } | null {
  const settings = settingsOf(stage); if (!settings || !playsPlaces(stage)) return null;
  // Swapped while played: the same place again (with its new place); otherwise the one after.
  const again = previous?.again === true;
  const index = previous ? previous.index + (again ? 0 : 1) : 0;
  const taken = takeSwap(previous?.plan, settings.draw?.live ? String(index) : String(roundIndex(previous, index)));
  const { swap } = taken;
  // The first place takes in the players' photos the room has now (with a place), in the order they were added.
  const photos = !previous && settings.players && !settings.draw?.live ? roomPhotos(roomState).flatMap(photo => photo.at ? [{ id: photo.id, playerId: photo.playerId,
    answer: { kind: 'spot' as const, at: photo.at, ...(photo.name ? { name: photo.name } : {}) } }] : []) : [];
  const plan = photos.length ? { ...taken.plan, photos } : taken.plan;
  const kept = plan ? { plan } : {};
  if (!settings.draw?.live) {
    const count = plan?.order?.length ?? roundsOf(settings, { plan }).length;
    return { place: { index, count, ...(swap ? { drawn: swap } : {}), ...kept }, used: usedPlaces(roomState) };
  }
  const used = new Set(usedPlaces(roomState));
  // The one drawn ahead is the one the host saw (a Draw another marks it used already).
  const drawn = swap ?? (again ? undefined : previous?.next) ?? drawOne(settings.draw, used, settings.play);
  if (drawn) used.add(drawn.packId);
  const count = settings.draw.count;
  const next = index + 1 < count ? (again ? previous?.next : undefined) ?? drawOne(settings.draw, used, settings.play) : null;
  return { place: { index, count, ...(drawn ? { drawn } : {}), ...(next ? { next } : {}), ...kept }, used: [...used] };
}

/** Which of the scene's places is played at a position: the position itself, unless the host removed places tonight. */
const roundIndex = (run: Pick<GeoPlaceRun, 'plan'> | null | undefined, position: number) => run?.plan?.order?.[position] ?? position;
/** A swap waiting for a place, taken out of the plan as the place opens. */
function takeSwap(plan: GeoPlaceRun['plan'], key: string): { swap: z.infer<typeof Drawn> | undefined; plan: GeoPlaceRun['plan'] } {
  const swap = plan?.swaps?.[key]; if (!plan || !swap) return { swap: undefined, plan };
  const { [key]: _taken, ...swaps } = plan.swaps!;
  return { swap, plan: { ...plan, ...(Object.keys(swaps).length ? { swaps } : { swaps: undefined }) } };
}

/** A swap of the place being played before it has started: it becomes this run's place at once (nothing to restart). */
export function swapNow(stage: MinigameStage, run: GeoPlaceRun): GeoPlaceRun {
  const { again: _again, skipped: _skipped, ...kept } = run;
  const { swap, plan } = takeSwap(kept.plan, settingsOf(stage)?.draw?.live ? String(run.index) : String(roundIndex(run, run.index)));
  const { plan: _plan, ...rest } = kept;
  return { ...rest, ...(plan ? { plan } : {}), ...(swap ? { drawn: swap } : {}) };
}

/** The places a scene plays tonight, in order (by the scene's place number), with the host's removals. */
const orderOf = (settings: GeoSettings, run: GeoPlaceRun) => run.plan?.order ?? roundsOf(settings, run).map((_, index) => index);
/** A place can be swapped when there is a pack to draw another from: drawn live, or a place that came from the pack. */
const swappable = (settings: GeoSettings, round: GeoRound | undefined) => lookedUp(settings) ? Boolean(settings.spares?.length && round?.from !== 'photo')
  : Boolean(settings.draw && (settings.draw.live || round?.from === 'pack' || round?.packId));
/** Street view and Surprise me: each place's street or photo was found in the editor, so a swap takes one of its spares. */
const lookedUp = (settings: GeoSettings) => settings.clue === 'street' || Boolean(settings.surprise);
/** The first spare the room has not had tonight (its pack id, or its number among the spares). */
function spareOne(settings: GeoSettings, used: Set<string>): z.infer<typeof Drawn> | null {
  for (const [index, spare] of (settings.spares ?? []).entries()) {
    const packId = spare.packId ?? `spare:${index}`; if (used.has(packId)) continue;
    return { packId, answer: spare.answer, ...(spare.picture ? { picture: spare.picture } : {}), ...(spare.street ? { street: spare.street } : {}), ...(spare.credit ? { credit: spare.credit } : {}) };
  }
  return null;
}

/**
 * The host's Places (page 48, board 13): this place and the places to come, with what Swap and Remove may do. Only the
 * host gets it (its answers are tonight's answers). Drawn live, the only place to come that is known is the one drawn ahead.
 */
export function hostPlaces(stage: MinigameStage, run: GeoPlaceRun, started: boolean): GeoPlacesView | null {
  const settings = settingsOf(stage); if (!settings || !playsPlaces(stage)) return null;
  const view = (index: number, answer: GeoAnswer, swap: boolean, remove: boolean): GeoPlaceView =>
    ({ index, name: answer.name ?? '', ...(answer.names ? { names: answer.names } : {}), at: answer.at, kind: answer.kind, swap, remove });
  if (settings.draw?.live) {
    const current = run.drawn?.answer ?? settings.answer;
    return { current: view(run.index, current, true, false), live: true, skippable: started,
      coming: run.next && run.index + 1 < run.count ? [view(run.index + 1, run.next.answer, true, false)] : [] };
  }
  const rounds = roundsOf(settings, run); const order = orderOf(settings, run);
  const answerAt = (position: number) => (position === run.index ? run.drawn : run.plan?.swaps?.[String(order[position])])?.answer ?? rounds[order[position]!]?.answer ?? settings.answer;
  const swapAt = (position: number) => swappable(settings, rounds[order[position]!]) || Boolean(run.plan?.swaps?.[String(order[position])]) || (position === run.index && Boolean(run.drawn));
  const street = settings.clue === 'street' && !run.still && Boolean((run.drawn ?? rounds[order[run.index]!])?.street) ? { street: true } : {};
  return { ...street, current: view(run.index, answerAt(run.index), swapAt(run.index), false), live: false, skippable: started,
    coming: order.slice(run.index + 1).map((_, at) => { const position = run.index + 1 + at; return view(position, answerAt(position), swapAt(position), order.length > 1); }) };
}
type GeoPlacesView = { current: GeoPlaceView; coming: GeoPlaceView[]; live: boolean; skippable: boolean; street?: boolean };

/**
 * A host change to tonight's places. `swap` of a place to come puts another from the pack in its place; `remove` leaves
 * a place to come out (the places after it move up). Of the place being played: `swap` plays it again with another
 * place, `skip` ends it; either way nobody scores it, and the caller moves the room on (`restart`).
 */
export function changePlaces(stage: MinigameStage, run: GeoPlaceRun, action: 'swap' | 'skip' | 'remove' | 'still', position: number, roomState: unknown):
  { place: GeoPlaceRun; used: string[]; restart: boolean } | null {
  const settings = settingsOf(stage); if (!settings || !playsPlaces(stage) || position < run.index || position >= run.count) return null;
  const current = position === run.index; const used = new Set(usedPlaces(roomState));
  if (action === 'skip') return current ? { place: { ...run, skipped: true }, used: [...used], restart: true } : null;
  // Photo for everyone: the place goes on, with its still photo on every screen instead of the street.
  if (action === 'still') return current && settings.clue === 'street' && !run.still ? { place: { ...run, still: true }, used: [...used], restart: false } : null;
  const live = Boolean(settings.draw?.live); const order = orderOf(settings, run);
  if (action === 'remove') {
    if (current || live || order.length <= 1) return null;
    return { place: { ...run, count: order.length - 1, plan: { ...run.plan, order: order.filter((_, at) => at !== position) } }, used: [...used], restart: false };
  }
  const round = live ? undefined : roundsOf(settings, run)[order[position]!];
  if ((!settings.draw && !lookedUp(settings)) || (!live && !swappable(settings, round) && !(current && run.drawn) && !run.plan?.swaps?.[String(order[position])])) return null;
  for (const id of [run.drawn?.packId, run.next?.packId, round?.packId, ...Object.values(run.plan?.swaps ?? {}).map(swap => swap.packId)]) if (id) used.add(id);
  const fresh = lookedUp(settings) ? spareOne(settings, used) : settings.draw ? drawOne(settings.draw, used, settings.play) : null; if (!fresh) return null;
  used.add(fresh.packId);
  if (live && !current) return { place: { ...run, next: fresh }, used: [...used], restart: false };
  const key = live ? String(position) : String(order[position]);
  const plan = { ...run.plan, swaps: { ...run.plan?.swaps, [key]: fresh } };
  return current ? { place: { ...run, plan, again: true, skipped: true }, used: [...used], restart: true } : { place: { ...run, plan }, used: [...used], restart: false };
}

/**
 * The host's Draw another (page 43, board 10): a new place for the one coming up. Before the current place has started
 * (its steps before or Ready moment) that is the current place; once it is revealed, the next one.
 */
export function redrawPlace(stage: MinigameStage, run: GeoPlaceRun, which: 'current' | 'next', roomState: unknown): { place: GeoPlaceRun; used: string[] } | null {
  const settings = settingsOf(stage); if (!settings?.draw?.live) return null;
  const used = new Set(usedPlaces(roomState));
  for (const id of [run.drawn?.packId, run.next?.packId]) if (id) used.add(id);
  const fresh = drawOne(settings.draw, used, settings.play); if (!fresh) return null;
  used.add(fresh.packId);
  return { place: which === 'current' ? { ...run, drawn: fresh } : { ...run, next: fresh }, used: [...used] };
}

/**
 * What the host's Next place card shows (page 43, board 10; only the host gets it): the place coming up, where it came
 * from, and the places the room has had (they won't come again).
 */
export function hostNextPlace(stage: MinigameStage, run: GeoPlaceRun, which: 'current' | 'next' | null, roomState: unknown) {
  const settings = settingsOf(stage); const drawn = which === 'current' ? run.drawn : which === 'next' ? run.next : undefined;
  if (!settings?.draw?.live || !drawn) return null;
  const pack = settings.draw.pack;
  const used = usedPlaces(roomState).filter(id => id !== run.drawn?.packId && id !== run.next?.packId)
    .flatMap(id => { const place = packPlace(pack, id); return place ? [place.names] : []; }).slice(-12);
  return { index: which === 'current' ? run.index : run.index + 1, count: run.count, answer: drawn.answer, pack, level: settings.draw.level ?? 'medium',
    kind: packPlace(pack, drawn.packId)?.kind ?? 'spot', used };
}

/**
 * Joining halfway (page 48): a player who joined while a place was played plays it with 10 seconds or more left when
 * they joined, otherwise they wait for the next place. Untimed (or not started yet): they play.
 */
export function joinPlays(joinedAt: Date, run: { deadlineAt: Date | null; pausedRemainingMs: number | null }): boolean {
  if (run.pausedRemainingMs !== null) return run.pausedRemainingMs >= GEO_JOIN_PLAY_MS;
  if (!run.deadlineAt) return true;
  return run.deadlineAt.getTime() - joinedAt.getTime() >= GEO_JOIN_PLAY_MS;
}

/** How long after time is up a pin locked in without a connection may still arrive (the host is usually quicker). */
export const LATE_PIN_MS = 10 * 60_000;
/**
 * A pin locked in on a phone without a connection (page 48, board 12): the moment it was locked in, when it counts.
 * It must arrive before the reveal, have been locked in after the place started and before time was up (or the host
 * closed it), and not claim a moment still to come. Otherwise null (the usual rules apply).
 */
export function lateLock(lockedAt: string, run: { status: string; revealedAt: Date | null; closedAt: Date | null; deadlineAt: Date | null }, startsAt: string | null, now: Date): Date | null {
  const at = new Date(lockedAt); const ends = run.status === 'CLOSED' ? run.closedAt : run.deadlineAt;
  if (run.revealedAt || !ends || !startsAt || Number.isNaN(at.getTime())) return null;
  if (at.getTime() < Date.parse(startsAt) || at.getTime() > ends.getTime() || at.getTime() > now.getTime() || now.getTime() - ends.getTime() > LATE_PIN_MS) return null;
  // Still within the time anyway: an ordinary pin.
  if (run.status === 'ACTIVE' && now.getTime() <= ends.getTime()) return null;
  return at;
}
