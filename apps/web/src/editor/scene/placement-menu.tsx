import { DEFAULT_MEDIA_LAYOUT, MIN_ANSWER_HEIGHT_PERCENT, MIN_ANSWER_WIDTH_PERCENT, MediaLayoutSchema, SCENE_TEXT_GRID_COLUMNS, type AnswerOption, type AnswerPlacement, type SceneTextBoxPlacement } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { slidePercent } from '../../presentation/slide-object.js';
import { placeTextBoxes } from '../../presentation/scene-text-layout.js';
import { Dropdown } from '../../ui/dropdown.js';
import type { Stage } from '../model.js';
import { setAnswerPlacement } from './answer-edits.js';
import { canvasItemName } from './canvas-actions.js';
import { resetItemLayout, type CanvasItem } from './layout-reset.js';
import { placeRoundPart, resizedRoundPart, roundPartOf, roundParts, shownRoundParts, usesRoundGraphic } from './round-parts.js';
import { PlaceFields, type PlaceField } from './selection-panel.js';
import { sceneSlideImages, updateSlideImage } from './slide-image-edits.js';
import { hasSlideTimer, placePrimaryText, placeSceneTimer, placeSlideTextBox, primaryTextPlacement, sceneTextBoxes, sceneTimerPlacement, updateBoxLayout } from './text-edits.js';

type Edit = (change: (stage: Stage) => Stage, field: string) => void;

const choiceOptions = (stage: Stage) => {
  const input = stage['input'] as { kind?: string; options?: AnswerOption[] } | undefined;
  return input?.kind === 'choice' ? input.options ?? [] : [];
};

/** Everything on the shared screen's canvas that has a place of its own: texts, the clock, answers, pictures, the scene's picture. */
export function placeableItems(stage: Stage): CanvasItem[] {
  const media = stage['media'] as { kind?: string } | undefined;
  // A round graphic: its parts instead of the title and text (which are parts of it).
  if (usesRoundGraphic(stage)) return [...shownRoundParts(stage).map(part => `round:${part}` as const), ...sceneTextBoxes(stage).map(box => `box:${box.key}` as const), ...sceneSlideImages(stage).map(image => `image:${image.key}` as const)];
  // A quiz board is one drawing: nothing on it is placed by hand.
  if (stage.kind === 'quizboard' && stage['customStep'] !== true) return [];
  // The author's own step (steps/custom-step.ts): only its boxes and pictures.
  if (stage['customStep'] === true) return [...sceneTextBoxes(stage).map(box => `box:${box.key}` as const), ...sceneSlideImages(stage).map(image => `image:${image.key}` as const)];
  return [
    ...(stage.kind === 'info' ? ['titleStyle' as const] : []),
    ...(stage.kind !== 'minigame' ? ['promptStyle' as const] : []),
    ...(hasSlideTimer(stage) ? ['timer' as const] : []),
    ...sceneTextBoxes(stage).map(box => `box:${box.key}` as const),
    ...choiceOptions(stage).map(option => `answer:${option.key}` as const),
    ...sceneSlideImages(stage).map(image => `image:${image.key}` as const),
    ...(media?.kind === 'image' ? ['media' as const] : []),
  ];
}

/**
 * Position (owner, 13 Dec 2026): where an item sits on the shared screen, in a menu in the bar above the canvas for
 * every scene type: pick the item (or select it on the canvas), then its X, Y, width (and an answer's height) and
 * turn in percent of the slide, or put it back in its automatic place.
 */
export function PlacementMenu({ stage, item, select, edit, measureText, measureAnswer }: {
  stage: Stage; item: CanvasItem; select: (item: CanvasItem) => void; edit: Edit;
  measureText: (key: string) => SceneTextBoxPlacement | undefined; measureAnswer: (key: string) => AnswerPlacement | undefined;
}) {
  const t = useTexts('scene-canvas-tools'); const panel = useTexts('scene-item-panel'); const sizes = useTexts('scene-text-boxes'); const pictures = useTexts('slide-images'); const answers = useTexts('answer-placement');
  const items = placeableItems(stage);
  const fields = placeFields(stage, item, edit, measureText, measureAnswer, { width: sizes('preciseWidth'), timer: sizes('timerWidth'), picture: pictures('width'), answerWidth: answers('width'), answerHeight: answers('height') });
  // Back to the automatic place: a text box keeps its grid place (column, row), only its free place goes.
  const toAutomatic = (current: Stage) => item.startsWith('box:') ? placeSlideTextBox(current, item.slice(4), undefined) : resetItemLayout(current, item);
  const automatic = toAutomatic(stage) === stage || (item.startsWith('box:') && !sceneTextBoxes(stage).find(box => `box:${box.key}` === item)?.placement);
  return <div className="placement-menu" role="dialog" aria-label={t('position')}>
    <p className="placement-menu-head"><Icon name="move" size={15} />{t('position')}</p>
    <label className="item-row">{t('positionOf')}<Dropdown value={item} onChange={value => select(value as CanvasItem)}
      options={items.map(entry => ({ value: entry, label: canvasItemName(stage, entry, t) }))} /></label>
    <PlaceFields auto={panel('auto')} fields={fields} />
    <button type="button" className="item-restore" disabled={automatic} onClick={() => edit(toAutomatic, `reset-${item}`)}>
      <Icon name="rotate-ccw" size={13} />{t('positionAutomatic')}</button>
    <p className="hint">{t('positionHint')}</p>
  </div>;
}

/** The numbers of one item, each writing its own place (the automatic one, as measured on the canvas, is where it starts from). */
function placeFields(stage: Stage, item: CanvasItem, edit: Edit, measureText: (key: string) => SceneTextBoxPlacement | undefined,
  measureAnswer: (key: string) => AnswerPlacement | undefined, labels: { width: string; timer: string; picture: string; answerWidth: string; answerHeight: string }): PlaceField[] {
  const number = (key: PlaceField['key'], value: number | undefined, min: number, max: number, set: (value: number) => void, label?: string): PlaceField =>
    ({ key, value, min, max, ...(label ? { label } : {}), set: next => { if (next !== undefined) set(next); } });
  if (item === 'promptStyle' || item === 'titleStyle') {
    const placement = primaryTextPlacement(stage, item);
    const here = () => placement ?? measureText(item) ?? { x: 50, y: item === 'titleStyle' ? 15 : 30, width: 80 };
    const place = (patch: object) => edit(current => placePrimaryText(current, item, { ...here(), ...(placement?.rotation === undefined ? {} : { rotation: placement.rotation }), ...patch }), `${item}-placement`);
    return [number('x', placement?.x, 0, 100, x => place({ x })), number('y', placement?.y, 0, 100, y => place({ y })),
      number('width', placement?.width, 2, 100, width => place({ width }), labels.width), number('rotation', placement?.rotation, -180, 180, rotation => place({ rotation }))];
  }
  if (item.startsWith('round:')) {
    const part = roundPartOf(item)!; const placement = roundParts(stage)[part];
    const others = () => Object.fromEntries(shownRoundParts(stage).flatMap(entry => { const at = measureText(`round:${entry}`); return at ? [[entry, at]] : []; }));
    const place = (patch: object) => { const before = placement ?? measureText(item) ?? { x: 50, y: 50, width: 40 }; const around = others();
      edit(current => placeRoundPart(current, part, { ...before, ...patch }, around), `round-${part}`); };
    return [number('x', placement?.x, 0, 100, x => place({ x })), number('y', placement?.y, 0, 100, y => place({ y })),
      number('width', placement?.width, 2, 100, width => place(placement ? resizedRoundPart(placement, { ...placement, width }) : { width }), labels.width), number('rotation', placement?.rotation, -180, 180, rotation => place({ rotation }))];
  }
  if (item === 'timer') {
    const placement = sceneTimerPlacement(stage);
    const place = (patch: object) => edit(current => placeSceneTimer(current, { ...(placement ?? measureText('timer') ?? { x: 12, y: 25, width: 15 }), ...patch }), 'timer-placement');
    return [number('x', placement?.x, 0, 100, x => place({ x })), number('y', placement?.y, 0, 100, y => place({ y })),
      number('width', placement?.width, 2, 100, width => place({ width }), labels.timer), number('rotation', placement?.rotation, -180, 180, rotation => place({ rotation }))];
  }
  if (item.startsWith('box:')) {
    const key = item.slice(4); const boxes = sceneTextBoxes(stage); const box = boxes.find(entry => entry.key === key);
    const grid = placeTextBoxes(boxes).find(entry => entry.box.key === key); const columns = grid?.width ?? SCENE_TEXT_GRID_COLUMNS;
    const here = () => box?.placement ?? measureText(item) ?? { x: slidePercent(100 * ((grid?.column ?? 1) - 1 + columns / 2) / SCENE_TEXT_GRID_COLUMNS),
      y: slidePercent(45 + ((grid?.row ?? 1) - 1) * 7), width: slidePercent(100 * columns / SCENE_TEXT_GRID_COLUMNS, 2) };
    const place = (patch: object) => edit(current => placeSlideTextBox(current, key, { ...here(), ...patch }), `layout-${key}`);
    return [number('x', box?.placement?.x, 0, 100, x => place({ x })), number('y', box?.placement?.y, 0, 100, y => place({ y })),
      number('width', box?.placement?.width, 2, 100, width => place({ width }), labels.width),
      { key: 'rotation', value: box?.layout?.rotation, min: -180, max: 180, set: rotation => edit(current => updateBoxLayout(current, key, { rotation }), `layout-${key}`) }];
  }
  if (item.startsWith('answer:')) {
    const key = item.slice(7); const position = choiceOptions(stage).find(option => option.key === key)?.placement;
    const place = (patch: object) => edit(current => setAnswerPlacement(current, key, { ...(position ?? measureAnswer(key) ?? { x: 50, y: 65, width: 40, height: 12 }), ...patch }), `answer-placement-${key}`);
    return [number('x', position?.x, 0, 100, x => place({ x })), number('y', position?.y, 0, 100, y => place({ y })),
      number('width', position?.width, MIN_ANSWER_WIDTH_PERCENT, 100, width => place({ width }), labels.answerWidth), number('height', position?.height, MIN_ANSWER_HEIGHT_PERCENT, 100, height => place({ height }), labels.answerHeight),
      { key: 'rotation', value: position?.rotation, min: -180, max: 180, set: rotation => { if (rotation !== undefined || position?.rotation !== undefined) place({ rotation }); } }];
  }
  if (item.startsWith('image:')) {
    const key = item.slice(6); const picture = sceneSlideImages(stage).find(image => image.key === key);
    const place = (patch: object) => edit(current => updateSlideImage(current, key, patch), `slide-image-${key}`);
    return [number('x', picture?.x, 0, 100, x => place({ x })), number('y', picture?.y, 0, 100, y => place({ y })),
      number('width', picture?.width, 2, 100, width => place({ width }), labels.picture), number('rotation', picture?.rotation, -180, 180, rotation => place({ rotation }))];
  }
  // The scene's own picture: its size and turn beside the text (where it sits follows the media layout).
  const layout = MediaLayoutSchema.safeParse(stage['mediaLayout']).data;
  const place = (patch: object) => edit(current => ({ ...current, mediaLayout: { ...(MediaLayoutSchema.safeParse(current['mediaLayout']).data ?? DEFAULT_MEDIA_LAYOUT), ...patch } }), 'media-layout');
  return [number('width', layout?.imageWidth, 10, 80, imageWidth => place({ imageWidth }), labels.picture), number('rotation', layout?.imageRotation, -180, 180, imageRotation => place({ imageRotation }))];
}
