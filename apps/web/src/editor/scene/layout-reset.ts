import { MediaLayoutSchema, ROUND_PARTS, SceneTextStyleSchema, type AnswerOption } from '@party/contracts';
import { placeRoundPart, roundPartOf, roundParts } from './round-parts.js';
import type { Stage } from '../model.js';
import { placeSceneCaptains, placeSceneChip, placeSceneTimer, sceneTextBoxes, setSceneTextBoxes, type SceneContentTarget } from './text-edits.js';
import { defaultSlideImagePlace, sceneSlideImages, setSlideImages } from './slide-image-edits.js';

/**
 * Something on the canvas that can be moved, sized or turned: a text (the question, the title, a text box), the clock,
 * an answer, a picture on the slide, or the scene's own picture.
 */
export type CanvasItem = SceneContentTarget | `answer:${string}` | `image:${string}` | 'media';

const textPlacementKey = { promptStyle: 'promptPlacement', titleStyle: 'titlePlacement' } as const;

/** A text's style without its height (the resize handle sets it): what is left is its formatting. */
function withoutHeight(stage: Stage, field: 'promptStyle' | 'titleStyle'): Stage {
  const style = SceneTextStyleSchema.safeParse(stage[field]).data;
  if (style?.lines === undefined) return stage;
  const { lines: _lines, ...rest } = style;
  const next = { ...stage };
  if (Object.keys(rest).length) next[field] = rest;
  else delete next[field];
  return next;
}

function choiceOptions(stage: Stage): AnswerOption[] | undefined {
  const input = stage['input'] as { kind?: string; options?: AnswerOption[] } | undefined;
  return input?.kind === 'choice' ? input.options : undefined;
}

/**
 * Puts one item back in its default place, size and rotation. Its text and formatting stay (Reset position, board
 * SceneCanvas). A stage that has nothing to put back comes back unchanged (the same object), so nothing is saved.
 */
export function resetItemLayout(stage: Stage, item: CanvasItem): Stage {
  if (item === 'promptStyle' || item === 'titleStyle') {
    const key = textPlacementKey[item];
    const cleared = withoutHeight(stage, item);
    if (cleared === stage && stage[key] === undefined) return stage;
    const next = { ...cleared };
    delete next[key];
    return next;
  }
  if (item === 'timer') return stage['timerPlacement'] === undefined ? stage : placeSceneTimer(stage);
  if (item === 'chip') return stage['chipPlacement'] === undefined ? stage : placeSceneChip(stage);
  if (item === 'captains') return stage['captainsPlacement'] === undefined ? stage : placeSceneCaptains(stage);
  if (item.startsWith('head:')) return stage; // the top chips have no place of their own
  // A round graphic's part: back in the graphic's layout (the others stay where they were put).
  if (item.startsWith('round:')) { const part = roundPartOf(item)!; return roundParts(stage)[part] ? placeRoundPart(stage, part, undefined) : stage; }
  if (item === 'media') {
    const layout = MediaLayoutSchema.safeParse(stage['mediaLayout']).data;
    if (!layout || (layout.imageWidth === undefined && layout.imageRotation === undefined)) return stage;
    const { imageWidth: _width, imageRotation: _rotation, ...rest } = layout;
    return { ...stage, mediaLayout: rest };
  }
  if (item.startsWith('box:')) {
    const key = item.slice(4);
    const boxes = sceneTextBoxes(stage);
    const box = boxes.find(entry => entry.key === key);
    if (!box || (!box.placement && !box.layout && box.lines === undefined)) return stage;
    return setSceneTextBoxes(stage, boxes.map(entry => {
      if (entry.key !== key) return entry;
      const { placement: _placement, layout: _layout, lines: _lines, ...rest } = entry;
      return rest;
    }));
  }
  if (item.startsWith('answer:')) {
    const key = item.slice(7);
    const options = choiceOptions(stage);
    if (!options?.some(option => option.key === key && option.placement)) return stage;
    const input = stage['input'] as Record<string, unknown>;
    return { ...stage, input: { ...input, options: options.map(option => {
      if (option.key !== key) return option;
      const { placement: _placement, ...rest } = option;
      return rest;
    }) } };
  }
  const key = item.slice(6);
  const images = sceneSlideImages(stage);
  const index = images.findIndex(image => image.key === key);
  if (index < 0) return stage;
  const image = images[index]!;
  const place = defaultSlideImagePlace(index);
  if (image.x === place.x && image.y === place.y && image.width === place.width && image.rotation === place.rotation) return stage;
  return setSlideImages(stage, images.map(entry => entry.key === key ? { ...entry, ...place } : entry));
}

/** Every item on the stage that has a place of its own, in the order the canvas draws them. */
export function canvasItems(stage: Stage): CanvasItem[] {
  return [
    'titleStyle', 'promptStyle', 'timer', 'chip', 'captains', 'media', ...ROUND_PARTS.map(part => `round:${part}` as const),
    ...sceneTextBoxes(stage).map(box => `box:${box.key}` as const),
    ...(choiceOptions(stage) ?? []).map(option => `answer:${option.key}` as const),
    ...sceneSlideImages(stage).map(image => `image:${image.key}` as const),
  ];
}

/** Whether Reset position has anything to put back for this item. */
export const hasOwnLayout = (stage: Stage, item: CanvasItem) => resetItemLayout(stage, item) !== stage;

/** Reset layout: every item back in its default place (texts and formatting stay). Unchanged when nothing moved. */
export function resetSceneLayout(stage: Stage): Stage {
  return canvasItems(stage).reduce(resetItemLayout, stage);
}

/**
 * Laid out by hand: the room's shared screen then keeps the author's slide instead of its board layout
 * (room/question-stage.tsx, isAuthoredSlide), so the canvas draws it the same way.
 */
