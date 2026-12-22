import { z } from 'zod';
import { GEO_JOIN_PLAY_MS, GeoAnswerSchema, GeoSettingsSchema, MAX_GEO_PLACES, MAX_ROOM_PHOTOS, geoRounds, minigameScoring, type GeoAnswer, type GeoPlaceView, type GeoRound, type GeoSettings, type PackDraw } from '@party/contracts';
import type { MinigameStage } from '../../game/definition.js';
import { drawPlaces, packPlace, placeAnswer } from '../../geo/packs.js';
import { roomPhotos } from './room-photos.js';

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
const Drawn = z.strictObject({ packId: z.string().max(40), answer: GeoAnswerSchema });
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
export function placeStage(stage: MinigameStage, run: GeoPlaceRun): MinigameStage {
  const settings = settingsOf(stage); if (!settings) return stage;
  // A place swapped for one from the pack plays as that place: its name is the clue, no picture or riddle of its own.
  const round = settings.draw?.live || run.drawn ? null : roundsOf(settings, run)[roundIndex(run, run.index)];
  const answer: GeoAnswer = run.drawn?.answer ?? round?.answer ?? settings.answer;
  const { places: _places, draw: _draw, ...rest } = settings;
  // A player's photo is always the clue: its name would give the place away.
  const picture = round?.picture && (('player' in round && round.player) || (settings.clue !== 'name' && settings.clue !== 'text')) ? { media: { id: round.picture.id, kind: 'image' as const } } : {};
  // A riddle as the clue: the place's own line of text is the run's question.
  const text = round?.text && settings.clue === 'text' ? { prompt: round.text } : {};
  return { ...stage, ...picture, ...text, ...splitScoring(minigameScoring('where-in-the-world', stage.scoring, { ...rest, answer }) ?? undefined, settings.split ? run.count : 1), settings: { ...rest, answer } as MinigameStage['settings'] };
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

function drawOne(draw: PackDraw, used: ReadonlySet<string>): z.infer<typeof Drawn> | null {
  // A pack that has run out for this room starts over (better a place again than no round).
  const [place] = drawPlaces(draw.pack, draw.area, draw.level, 1, used);
  const again = place ?? drawPlaces(draw.pack, draw.area, draw.level, 1)[0];
  return again ? { packId: again.id, answer: placeAnswer(again) } : null;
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
  const drawn = swap ?? (again ? undefined : previous?.next) ?? drawOne(settings.draw, used);
  if (drawn) used.add(drawn.packId);
  const count = settings.draw.count;
  const next = index + 1 < count ? (again ? previous?.next : undefined) ?? drawOne(settings.draw, used) : null;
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
const swappable = (settings: GeoSettings, round: GeoRound | undefined) => Boolean(settings.draw && (settings.draw.live || round?.from === 'pack' || round?.packId));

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
  return { current: view(run.index, answerAt(run.index), swapAt(run.index), false), live: false, skippable: started,
    coming: order.slice(run.index + 1).map((_, at) => { const position = run.index + 1 + at; return view(position, answerAt(position), swapAt(position), order.length > 1); }) };
}
type GeoPlacesView = { current: GeoPlaceView; coming: GeoPlaceView[]; live: boolean; skippable: boolean };

/**
 * A host change to tonight's places. `swap` of a place to come puts another from the pack in its place; `remove` leaves
 * a place to come out (the places after it move up). Of the place being played: `swap` plays it again with another
 * place, `skip` ends it; either way nobody scores it, and the caller moves the room on (`restart`).
 */
export function changePlaces(stage: MinigameStage, run: GeoPlaceRun, action: 'swap' | 'skip' | 'remove', position: number, roomState: unknown):
  { place: GeoPlaceRun; used: string[]; restart: boolean } | null {
  const settings = settingsOf(stage); if (!settings || !playsPlaces(stage) || position < run.index || position >= run.count) return null;
  const current = position === run.index; const used = new Set(usedPlaces(roomState));
  if (action === 'skip') return current ? { place: { ...run, skipped: true }, used: [...used], restart: true } : null;
  const live = Boolean(settings.draw?.live); const order = orderOf(settings, run);
  if (action === 'remove') {
    if (current || live || order.length <= 1) return null;
    return { place: { ...run, count: order.length - 1, plan: { ...run.plan, order: order.filter((_, at) => at !== position) } }, used: [...used], restart: false };
  }
  const round = live ? undefined : roundsOf(settings, run)[order[position]!];
  if (!settings.draw || (!live && !swappable(settings, round) && !(current && run.drawn) && !run.plan?.swaps?.[String(order[position])])) return null;
  for (const id of [run.drawn?.packId, run.next?.packId, round?.packId]) if (id) used.add(id);
  const fresh = drawOne(settings.draw, used); if (!fresh) return null;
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
  const fresh = drawOne(settings.draw, used); if (!fresh) return null;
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
