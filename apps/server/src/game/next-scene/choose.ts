import { createHash } from 'node:crypto';
import { BIG_NEXT_SCENES, NEXT_SCENES, NEXT_SCENE_COLORS, NEXT_SCENE_FITS, NEXT_SCENE_PLAYERS, type NextSceneChoice, type NextSceneFit, type NextSceneKey, type Presentation } from '@party/contracts';
import type { StageDefinition } from '../definition.js';
import { newRoundOf } from '../rounds.js';

/**
 * To the next scene (canvas page 66): which animation, its variation and who is in it. Chance comes from a seed (the
 * run the room leaves), so the host's *Next up* and the scene that opens find the same one without storing it, and an
 * undone Next brings the same one again.
 */

/** Numbers from 0 to 1 that are always the same for a seed. */
export function chance(seed: string): () => number {
  let state = createHash('sha256').update(seed).digest().readUInt32LE(0);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}
export function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const mixed = [...list];
  for (let index = mixed.length - 1; index > 0; index--) { const other = Math.floor(random() * (index + 1)); [mixed[index], mixed[other]] = [mixed[other]!, mixed[index]!]; }
  return mixed;
}

/** The row of the fit table a scene is in. */
export function fitOf(stage: StageDefinition): NextSceneFit {
  if (newRoundOf(stage)) return 'round';
  const media = stage.media?.kind; const song = media === 'audio' || stage.music?.mode === 'play'; const pictures = media === 'image' || media === 'video' || Boolean(stage.youtube);
  switch (stage.kind) {
    case 'minigame': return stage.draw ? 'minigame' : stage.game === 'where-in-the-world' ? 'map' : stage.game === 'draw-together' ? 'together' : 'minigame';
    case 'collect':
      if (stage.input.kind === 'drawing') return 'drawing';
      if (stage.input.kind === 'media') return 'photos';
      if (song) return 'music';
      if (pictures) return 'photos';
      if (stage.input.kind === 'choice') return stage.scoring.kind === 'correct-choice' ? 'quiz' : 'poll';
      if (stage.input.kind === 'text') return 'writing';
      return stage.input.kind === 'order' ? 'order' : stage.input.kind === 'number' ? 'number' : 'other';
    case 'info': return song ? 'music' : media === 'video' || stage.youtube ? 'photos' : 'info';
    case 'challenge': case 'vote': case 'answers': case 'whowrote': case 'aboutplayer': case 'mostlikely': case 'scoreboard': case 'duel': case 'teams': case 'route': return stage.kind;
    case 'quizboard': return 'quiz';
    default: return 'other';
  }
}
/** A round with a graphic of its own keeps that graphic's entrance: no animation in front of it. */
export const ownEntrance = (stage: StageDefinition) => stage.kind === 'info' && Boolean(stage.graphic || stage.newRound?.graphic);

interface Coming { game: Presentation | undefined; scene?: Presentation | undefined; fit: NextSceneFit }
/** What may come, and whether that is chance; null: the game made no choice, so nothing changes. */
export function allowed({ game, scene, fit }: Coming): { keys: NextSceneKey[]; surprise: boolean; choice: NextSceneChoice } | null {
  const choice = scene?.nextScene ?? game?.nextScene;
  if (!choice) return null;
  // A scene's own choice is about that scene, so it goes before the game's choice for new rounds.
  const use = fit === 'round' && !scene?.nextScene ? choice.newRound ?? 'surprise' : choice.use;
  if (use !== 'surprise') return { keys: [use], surprise: false, choice };
  const from: readonly NextSceneKey[] = choice.from ?? NEXT_SCENES;
  const fits: readonly NextSceneKey[] = fit === 'round' && !scene?.nextScene ? BIG_NEXT_SCENES : choice.fits === false ? NEXT_SCENES : NEXT_SCENE_FITS[fit];
  const both = from.filter(key => fits.includes(key));
  return { keys: both.length ? both : [...from], surprise: true, choice };
}

export interface Chosen { key: NextSceneKey; color: number; flip: boolean; surprise: boolean; another: boolean; choice: NextSceneChoice }
/**
 * `last`: the animation before this one, which Surprise me does not take again; `colors`: those of the latest coloured
 * ones, which do not come back yet; `turn`: how often the host asked for another.
 */
export function choose(coming: Coming & { last: NextSceneKey | null; colors?: readonly number[]; seed: string; turn: number }): Chosen | null {
  const may = allowed(coming); if (!may) return null;
  const fresh = (keys: NextSceneKey[]) => keys.filter(key => key !== coming.last);
  // Only the last one fits: any other chosen one, before the same twice in a row.
  let keys = may.keys;
  if (may.surprise) { keys = fresh(may.keys); if (!keys.length) keys = fresh(may.choice.from ?? [...NEXT_SCENES]); if (!keys.length) keys = may.keys; }
  const order = shuffle(keys, chance(`${coming.seed}:which`));
  const key = order[coming.turn % order.length]!;
  const random = chance(`${coming.seed}:${coming.turn}:how`);
  const colors = Array.from({ length: NEXT_SCENE_COLORS + 1 }, (_, color) => color).filter(color => !coming.colors?.includes(color));
  return { key, color: colors[Math.floor(random() * colors.length)] ?? 0, flip: random() < 0.5, surprise: may.surprise, another: may.surprise && order.length > 1, choice: may.choice };
}

/**
 * Who is in it, of the players here (`ids`, in the order they joined): everybody who fits, else at random with the ones
 * who were not in the last one first. Players of one team stand next to each other.
 */
export function pickPlayers(ids: readonly string[], key: NextSceneKey, last: readonly string[], teamOf: ReadonlyMap<string, string>, seed: string): string[] {
  const places = key === 'bus' ? NEXT_SCENE_PLAYERS.bus : NEXT_SCENE_PLAYERS.most;
  const random = chance(`${seed}:who`);
  let chosen = [...ids];
  if (ids.length > places) {
    const mixed = shuffle(ids, random);
    const taken = new Set([...mixed.filter(id => !last.includes(id)), ...mixed.filter(id => last.includes(id))].slice(0, places));
    chosen = ids.filter(id => taken.has(id));
  }
  if (!teamOf.size) return chosen;
  const teams = [...new Set(chosen.map(id => teamOf.get(id) ?? ''))];
  return teams.flatMap(team => chosen.filter(id => (teamOf.get(id) ?? '') === team));
}
/** Whom the close-up closes on: the one leader, or somebody at random when nobody leads or the scores are a secret (`totals` null). */
export function focusOf(chosen: readonly string[], totals: ReadonlyMap<string, bigint> | null, seed: string): string | undefined {
  if (!chosen.length) return undefined;
  const best = totals ? [...totals.values()].reduce((most, value) => value > most ? value : most, 0n) : 0n;
  const leaders = totals && best > 0n ? [...totals].filter(([, value]) => value === best).map(([id]) => id) : [];
  if (leaders.length === 1) return leaders[0];
  return chosen[Math.floor(chance(`${seed}:focus`)() * chosen.length)];
}
