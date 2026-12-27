import { ROUND_PARTS, RoundPartsSchema, type RoundPart, type RoundPartPlacement, type RoundParts, type SceneTextBoxPlacement } from '@party/contracts';
import { isRoundScene, type Stage } from '../model.js';

/**
 * A Round scene's graphic, edited in place (owner, 13 Dec 2026): its parts (the title over the number, the number, the
 * round's name, the text) move, size and turn on the canvas like text boxes. The first part moved fixes every other part
 * where it stood, so nothing jumps when one leaves the graphic's own layout.
 */
export type RoundPartTarget = `round:${RoundPart}`;
export const roundPartOf = (item: string): RoundPart | undefined => item.startsWith('round:') && (ROUND_PARTS as readonly string[]).includes(item.slice(6)) ? item.slice(6) as RoundPart : undefined;

type RoundSetup = { name?: string; style?: 'own'; number?: false; final?: true; parts?: RoundParts };
const setupOf = (stage: Stage) => (stage['newRound'] ?? {}) as RoundSetup;

/** Whether the scene shows a round graphic (not a slide of the author's own design). */
export const usesRoundGraphic = (stage: Stage) => isRoundScene(stage) && setupOf(stage).style !== 'own';
export const roundParts = (stage: Stage): RoundParts => RoundPartsSchema.safeParse(setupOf(stage).parts).data ?? {};

/** The parts the graphic shows: the title line only over a number; the name only when the round has one. */
export function shownRoundParts(stage: Stage): RoundPart[] {
  const setup = setupOf(stage);
  return ROUND_PARTS.filter(part => part === 'title' ? setup.number !== false && !setup.final
    : part === 'name' ? Boolean(setup.name?.trim() && (setup.number !== false || setup.final)) : part === 'text' ? Boolean(String(stage.prompt ?? '').trim()) : true);
}

function withParts(stage: Stage, parts: RoundParts): Stage {
  const { parts: _old, ...setup } = setupOf(stage);
  return { ...stage, newRound: Object.keys(parts).length ? { ...setup, parts } : setup };
}

/**
 * Places one part (undefined: back in the graphic's layout). `others`: where the other parts stand now, measured on the
 * canvas, so they stay put the first time a part is moved.
 */
export function placeRoundPart(stage: Stage, part: RoundPart, placement: RoundPartPlacement | undefined, others: Partial<Record<RoundPart, SceneTextBoxPlacement>> = {}): Stage {
  const current = roundParts(stage);
  const fixed = Object.keys(current).length ? current : Object.fromEntries(Object.entries(others).filter(([key]) => key !== part)) as RoundParts;
  const next: RoundParts = { ...fixed };
  if (placement) next[part] = placement; else delete next[part];
  return withParts(stage, next);
}

/** Every part back in the graphic's own layout. */
export const resetRoundParts = (stage: Stage): Stage => Object.keys(roundParts(stage)).length ? withParts(stage, {}) : stage;

/** The sizes a part can have, in percent of the graphic's own size. */
export const ROUND_PART_MIN = 20; export const ROUND_PART_MAX = 500;
/**
 * A part at the size the author typed or stepped to (owner, 16 Dec 2026: the steps alone were too fiddly), in percent
 * of the graphic's own size. Its box grows or shrinks with it, so its text keeps its lines, up to the slide's width.
 */
export function sizedRoundPart(before: RoundPartPlacement, percent: number): RoundPartPlacement {
  const scale = Math.min(ROUND_PART_MAX, Math.max(ROUND_PART_MIN, Math.round(percent))) / 100;
  const width = Math.min(100, Math.max(2, Math.round(before.width * scale / (before.scale ?? 1) * 10) / 10));
  const { scale: _old, ...rest } = before;
  return { ...rest, width, ...(scale === 1 ? {} : { scale }) };
}

/** A resize sizes the part with its box (as a picture), so its text keeps its lines. */
export function resizedRoundPart(before: RoundPartPlacement, next: SceneTextBoxPlacement & { rotation?: number | undefined }): RoundPartPlacement {
  const scale = Math.round((before.scale ?? 1) * (next.width / before.width) * 100) / 100;
  const sized = next.width === before.width ? before.scale : Math.min(5, Math.max(.2, scale));
  // Back at full size the part has no scale of its own: the old one must not stay behind (owner, 16 Dec 2026: a part
  // made bigger never came back down to 100%).
  const { scale: _old, ...rest } = { ...before, ...next };
  return { ...rest, ...(sized === undefined || sized === 1 ? {} : { scale: sized }) };
}

