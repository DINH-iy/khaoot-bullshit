import { GeoSettingsSchema, geoRounds } from '@party/contracts';

type Stage = Record<string, unknown>;
/** The places of a map scene the editor can step through (Place 1 of 8 under the canvas); a live draw has none yet. */
export function editorPlaces(stage: Stage | undefined): number {
  if (!stage || stage['kind'] !== 'minigame' || stage['game'] !== 'where-in-the-world') return 0;
  const settings = GeoSettingsSchema.safeParse(stage['settings']).data;
  return settings && !settings.draw?.live && settings.places?.length ? settings.places.length : 0;
}

/**
 * The scene as its place `index` plays (the editor's copy of the room's placeStage): that place's answer, its text as the
 * question when the clue is a riddle, its picture unless the clue is the name or a riddle.
 */
export function placeView(stage: Stage, index: number): Stage {
  const settings = GeoSettingsSchema.safeParse(stage['settings']).data;
  const round = settings && !settings.draw?.live ? geoRounds(settings)[index] : undefined;
  if (!settings || !round || index === 0 && !round.text && !round.picture) return stage;
  const picture = round.picture && settings.clue !== 'name' && settings.clue !== 'text' ? { media: { id: round.picture.id, kind: 'image' } } : {};
  const text = round.text && settings.clue === 'text' ? { prompt: round.text } : {};
  return { ...stage, ...picture, ...text, settings: { ...settings, answer: round.answer } };
}

/** An edit made on the canvas while it shows a place: the scene's own answer, question and picture stay as they were. */
export function placeWrite(original: Stage, edited: Stage, index: number): Stage {
  if (placeView(original, index) === original) return edited;
  const kept: Stage = { ...edited, settings: original['settings'], prompt: original['prompt'] };
  if ('media' in original) kept['media'] = original['media']; else delete kept['media'];
  return kept;
}

/**
 * The game card's line for a map scene (board 02: “Maps · 8 places · about 5 min”): how many places and about how long,
 * each place its own time plus about 20 s for its reveal.
 */
export function geoCardLine(game: string, settings: unknown, durationMs: unknown, b: (key: 'aboutSeconds' | 'aboutMinutes' | 'cardPlaces' | 'cardPlace', values: Record<string, number>) => string): string[] {
  if (game !== 'where-in-the-world') return [];
  const parsed = GeoSettingsSchema.safeParse(settings).data;
  const count = parsed?.draw?.live ? parsed.draw.count : parsed ? geoRounds(parsed).length : 1;
  const seconds = count * ((typeof durationMs === 'number' ? durationMs / 1000 : 30) + 20);
  return [count === 1 ? b('cardPlace', {}) : b('cardPlaces', { count }), seconds < 90 ? b('aboutSeconds', { seconds: Math.round(seconds) }) : b('aboutMinutes', { minutes: Math.round(seconds / 60) })];
}
