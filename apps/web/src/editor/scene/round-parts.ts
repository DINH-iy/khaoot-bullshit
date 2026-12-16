import { ROUND_PARTS, RoundPartsSchema, type RoundPart, type RoundPartPlacement, type RoundParts, type SceneTextBox, type SceneTextBoxPlacement } from '@party/contracts';
import { isRoundScene, type Stage } from '../model.js';
import { translate } from '../../i18n/texts.js';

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

/**
 * Make it my own: the graphic becomes an ordinary slide of the author's own design, its parts text boxes in the same
 * places and about the same sizes. The number and the name become `{round}` and `{roundName}`, so they still follow
 * the round. `measured`: where each part stands on the canvas now.
 */
export function makeRoundOwn(stage: Stage, measured: Partial<Record<RoundPart, SceneTextBoxPlacement>>): Stage {
  const setup = setupOf(stage); const parts = roundParts(stage); const shown = shownRoundParts(stage);
  // Sizes as shares of a text box's standard heading (4.5% of the slide's width), with the graphic's own sizes.
  const standard: Record<RoundPart, number> = { title: 2.8, number: setup.number === false || setup.final ? 8.5 : 21.4, name: 3.9, text: 2.25 };
  // A box at least as wide as the part's usual room, centred where the part was: the texts are centred, so they stay put.
  const place = (part: RoundPart) => { const at = parts[part] ?? measured[part]; return at ? { x: at.x, y: at.y, width: Math.min(100, Math.max(at.width, DEFAULT_PLACES[part].width)) } : DEFAULT_PLACES[part]; };
  // The text keeps a body size (3.6%), the others a heading's.
  const scaleOf = (part: RoundPart) => Math.min(500, Math.max(50, Math.round(standard[part] * (parts[part]?.scale ?? 1) / (part === 'text' ? 3.6 : 4.5) * 100)));
  const rotation = (part: RoundPart) => parts[part]?.rotation;
  const next: Stage = { ...stage };
  const boxes: SceneTextBox[] = [];
  // The number stays on one line, as in the graphic.
  const box = (key: string, text: string, part: RoundPart) => boxes.push({ key, text, size: 'heading', bold: true, scale: scaleOf(part), placement: place(part), ...(part === 'number' ? { wrap: 'none' } : {}),
    ...(rotation(part) === undefined ? {} : { layout: { rotation: rotation(part) } }) } as SceneTextBox);
  const placeTitle = (part: RoundPart) => { next['titlePlacement'] = { ...place(part), ...(rotation(part) === undefined ? {} : { rotation: rotation(part) }) };
    next['titleStyle'] = { ...(next['titleStyle'] as object ?? {}), scale: scaleOf(part) }; };
  // Over a number: the title keeps its line and the number becomes a box. Otherwise the title is the big text
  // (*The final round* written into it, as the graphic showed it).
  if (shown.includes('title')) { placeTitle('title'); box('round-number', '{round}', 'number'); }
  else {
    placeTitle('number');
    if (setup.final) next.title = translate('room', 'finalRound');
    else if (setup.name?.trim()) next.title = '{roundName}';
  }
  if (shown.includes('name')) box('round-name', '{roundName}', 'name');
  if (shown.includes('text')) { next['promptPlacement'] = { ...place('text'), ...(rotation('text') === undefined ? {} : { rotation: rotation('text') }) }; next['promptStyle'] = { ...(next['promptStyle'] as object ?? {}), size: 'body', scale: scaleOf('text') }; }
  const existing = Array.isArray(stage['textBoxes']) ? stage['textBoxes'] as SceneTextBox[] : [];
  next['textBoxes'] = [...boxes.filter(entry => !existing.some(old => old.key === entry.key)), ...existing];
  const { parts: _parts, ...rest } = setup;
  // The graphic's background stays behind the new slide (owner, 14 Dec 2026); a switch in the Design tab takes it away.
  next['newRound'] = { ...rest, style: 'own', backdrop: true };
  return next;
}
const DEFAULT_PLACES: Record<RoundPart, SceneTextBoxPlacement> = { title: { x: 50, y: 15, width: 50 }, number: { x: 50, y: 37, width: 30 }, name: { x: 50, y: 66, width: 70 }, text: { x: 50, y: 84, width: 70 } };
