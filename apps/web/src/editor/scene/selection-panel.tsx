import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { MIN_ANSWER_HEIGHT_PERCENT, MIN_ANSWER_WIDTH_PERCENT, MediaLibrarySchema, SCENE_TEXT_GRID_COLUMNS, SCENE_TEXT_SIZES, sceneMediaUrl, type AnswerOption, type AnswerPlacement, type LibraryItem, type SceneTextBoxPlacement, type SceneTextStyle } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { slidePercent } from '../../presentation/slide-object.js';
import { placeTextBoxes } from '../../presentation/scene-text-layout.js';
import { roomApi } from '../../room/api.js';
import { Dropdown } from '../../ui/dropdown.js';
import { NumberSetting } from '../controls/number-setting.js';
import { Segmented } from '../controls/segmented.js';
import type { Stage } from '../model.js';
import { setAnswerPlacement } from './answer-edits.js';
import { canvasItemName, useCanvasActions } from './canvas-actions.js';
import { MediaLibraryDialog } from './fields/media-library.js';
import type { CanvasItem } from './layout-reset.js';
import { sceneSlideImages, setSlideImages, updateSlideImage } from './slide-image-edits.js';
import { placePrimaryText, placeSlideTextBox, primaryTextPlacement, sceneTextBoxes, sceneTextStyle, setSceneTextBoxes, updateBoxLayout, updateTextFormat } from './text-edits.js';

type Edit = (change: (stage: Stage) => Stage, field: string) => void;
type TextItem = 'promptStyle' | 'titleStyle' | `box:${string}`;
type Field = { key: 'x' | 'y' | 'width' | 'height' | 'rotation'; label?: string; value: number | undefined; min: number; max: number; set: (value: number | undefined) => void };

/** The items the panel has its own page for: a text, an answer or a picture (the timer and the scene's media keep the full panel). */
export function hasItemPanel(item: CanvasItem | undefined): item is CanvasItem {
  return Boolean(item && item !== 'timer' && item !== 'media');
}

/**
 * The right panel while something on the canvas is selected (boards SceneCanvas, SceneCanvasAnswer, SceneCanvasPicture):
 * a path back to the scene with Esc, then that item's own settings. The scene's tabs come back when nothing is selected.
 */
export function SelectionPanel({ stage, item, scene, edit, deselect, measureText, measureAnswer, context }: {
  stage: Stage; item: CanvasItem; scene: string; edit: Edit; deselect: () => void;
  measureText: (key: string) => SceneTextBoxPlacement | undefined; measureAnswer: (key: string) => AnswerPlacement | undefined; context: string;
}) {
  const t = useTexts('scene-item-panel');
  const tools = useTexts('scene-canvas-tools');
  const name = canvasItemName(stage, item, tools);
  const detail = itemDetail(stage, item);
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || (event.target as HTMLElement).closest('dialog, [role=dialog], [role=listbox], [role=menu]')) return;
    event.preventDefault(); deselect();
  };
  return <div className="item-panel" onKeyDown={escape}>
    <div className="item-panel-head">
      <button type="button" className="item-panel-back ui-press" onClick={deselect} aria-label={t('back', { scene })}><Icon name="chevron-left" size={15} />{scene}</button>
      <span aria-hidden="true">/</span>
      <h2 id="scene-props-heading">{name}{detail && <> · {detail}</>}</h2>
      <kbd title={t('escHint')}>Esc</kbd>
    </div>
    <div className="item-panel-body">
      {item.startsWith('answer:') ? <AnswerPanel stage={stage} answerKey={item.slice(7)} edit={edit} measure={measureAnswer} />
        : item.startsWith('image:') ? <PicturePanel stage={stage} pictureKey={item.slice(6)} edit={edit} context={context} />
          : <TextPanel stage={stage} target={item as TextItem} edit={edit} measure={measureText} />}
    </div>
  </div>;
}

/** What the path says after the item's name: the start of a text box's text, an answer's label. */
function itemDetail(stage: Stage, item: CanvasItem) {
  const short = (text: string | undefined) => { const line = (text ?? '').replace(/\s+/g, ' ').trim(); return line.length > 24 ? `${line.slice(0, 23)}…` : line; };
  if (item.startsWith('box:')) return short(sceneTextBoxes(stage).find(box => `box:${box.key}` === item)?.text);
  if (item.startsWith('answer:')) return short((stage['input'] as { options?: AnswerOption[] } | undefined)?.options?.find(option => `answer:${option.key}` === item)?.label);
  return '';
}

/** X, Y, W (H) and the turn, each with its letter in front and its unit behind (board: “X 72 %”). */
function PlaceFields({ fields, auto }: { fields: Field[]; auto: string }) {
  const t = useTexts('scene-item-panel');
  return <div className="item-place">{fields.map(field => <label key={field.key} className="item-number">
    <span className="item-number-key" aria-hidden="true">{field.key === 'rotation' ? <Icon name="rotate-cw" size={13} /> : field.key === 'width' ? 'W' : field.key === 'height' ? 'H' : field.key.toUpperCase()}</span>
    <NumberSetting live label={field.label ?? t(field.key)} value={field.value} min={field.min} max={field.max} step={field.key === 'rotation' ? 1 : 0.1}
      placeholder={field.key === 'rotation' ? '0' : auto} onChange={field.set} />
    {(field.value !== undefined || field.key === 'rotation') && <span className="item-number-unit" aria-hidden="true">{field.key === 'rotation' ? '°' : '%'}</span>}
  </label>)}</div>;
}

function Layer({ forward, backward }: { forward: (() => void) | undefined; backward: (() => void) | undefined }) {
  const t = useTexts('scene-item-panel');
  return <div className="item-group"><p className="field-title">{t('layer')}</p><div className="item-pair">
    <button type="button" className="small-button" disabled={!forward} onClick={forward}>{t('forward')}</button>
    <button type="button" className="small-button" disabled={!backward} onClick={backward}>{t('backward')}</button>
  </div></div>;
}

function Remove({ label, note, onRemove }: { label: string; note?: string; onRemove: () => void }) {
  return <div className="item-remove"><button type="button" className="small-button danger-outline" onClick={onRemove}><Icon name="trash-2" size={14} />{label}</button>
    {note && <p className="hint">{note}</p>}</div>;
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId();
  return <div className="item-switch"><span id={id}>{label}</span>
    <button type="button" role="switch" className="ui-switch ui-press" aria-checked={checked} aria-labelledby={id} onClick={() => onChange(!checked)} /></div>;
}

const THEME_TYPE = { font: undefined, scale: undefined, color: undefined, bold: undefined, italic: undefined, underline: undefined, strike: undefined } satisfies SceneTextStyle;

function TextPanel({ stage, target, edit, measure }: { stage: Stage; target: TextItem; edit: Edit; measure: (key: string) => SceneTextBoxPlacement | undefined }) {
  const t = useTexts('scene-item-panel');
  const sizes = useTexts('scene-text-boxes');
  const actions = useCanvasActions();
  const boxes = sceneTextBoxes(stage);
  const box = target.startsWith('box:') ? boxes.find(entry => `box:${entry.key}` === target) : undefined;
  const primary = box ? undefined : target as 'promptStyle' | 'titleStyle';
  if (!box && !primary) return null;
  const format: SceneTextStyle = box ?? sceneTextStyle(stage, primary!) ?? {};
  const onFormat = (patch: SceneTextStyle) => edit(current => updateTextFormat(current, target, patch), `format-${target}`);
  const placement = box ? box.placement : primaryTextPlacement(stage, primary!);
  const rotation = box ? box.layout?.rotation : primaryTextPlacement(stage, primary!)?.rotation;
  const placed = placeTextBoxes(boxes);
  const grid = box ? placed.find(entry => entry.box.key === box.key) : undefined;
  const columns = grid?.width ?? SCENE_TEXT_GRID_COLUMNS;
  const index = box ? boxes.indexOf(box) : -1;
  const place = (next: SceneTextBoxPlacement | undefined) => {
    if (box) edit(current => placeSlideTextBox(current, box.key, next), `layout-${box.key}`);
    else edit(current => placePrimaryText(current, primary!, next && { ...next, ...(rotation === undefined ? {} : { rotation }) }), `${primary}-placement`);
  };
  // Where it is now on the canvas (the automatic spot when it has none of its own).
  const here = () => placement ?? measure(target) ?? {
    x: slidePercent(100 * ((grid?.column ?? 1) - 1 + columns / 2) / SCENE_TEXT_GRID_COLUMNS),
    y: box ? slidePercent(45 + ((grid?.row ?? 1) - 1) * 7) : primary === 'titleStyle' ? 15 : 30,
    width: slidePercent(100 * columns / SCENE_TEXT_GRID_COLUMNS, 2),
  };
  const setRotation = (value: number | undefined) => {
    if (box) edit(current => updateBoxLayout(current, box.key, { rotation: value }), `layout-${box.key}`);
    else if (placement || value !== undefined) edit(current => placePrimaryText(current, primary!, { ...here(), rotation: value }), `${primary}-placement`);
  };
  const move = (direction: -1 | 1) => {
    if (!box) return;
    const next = [...boxes]; next.splice(index, 1); next.splice(index + direction, 0, box);
    edit(current => setSceneTextBoxes(current, next), 'textBoxes');
  };
  const ownType = Object.keys(THEME_TYPE).some(key => format[key as keyof typeof THEME_TYPE] !== undefined);
  const defaultSize = primary === 'titleStyle' ? 'heading' : 'body';
  return <>
    <Segmented label={t('role')} value={format.size ?? defaultSize} onChange={size => onFormat({ size })}
      choices={SCENE_TEXT_SIZES.map(value => ({ value, label: sizes(value) }))} />
    <p className="hint item-theme">{t('fromTheme')}{ownType && <> <button type="button" className="item-inline" onClick={() => onFormat(THEME_TYPE)}>{t('useTheme')}</button></>}</p>
    <Segmented label={t('placement')} value={placement ? 'free' : 'grid'} onChange={value => place(value === 'free' ? here() : undefined)}
      choices={[{ value: 'grid', label: t('grid') }, { value: 'free', label: t('free') }]} />
    {placement ? <>
      <PlaceFields auto={t('auto')} fields={[
        { key: 'x', value: placement.x, min: 0, max: 100, set: value => { if (value !== undefined) place({ ...placement, x: value }); } },
        { key: 'y', value: placement.y, min: 0, max: 100, set: value => { if (value !== undefined) place({ ...placement, y: value }); } },
        { key: 'width', label: sizes('preciseWidth'), value: placement.width, min: 2, max: 100, set: value => { if (value !== undefined) place({ ...placement, width: value }); } },
        { key: 'rotation', value: rotation, min: -180, max: 180, set: setRotation },
      ]} />
      <button type="button" className="item-restore" onClick={() => place(undefined)}><Icon name="rotate-ccw" size={13} />{t('automatic')}</button>
    </> : box && grid && <>
      <label className="item-row">{t('widthRow')}<Dropdown value={String(columns)} onChange={value => {
        const width = Number(value); const start = box.layout?.startColumn;
        edit(current => updateBoxLayout(current, box.key, { width, startColumn: start && start + width - 1 <= SCENE_TEXT_GRID_COLUMNS ? start : undefined }), `layout-${box.key}`);
      }} options={Array.from({ length: SCENE_TEXT_GRID_COLUMNS }, (_, at) => SCENE_TEXT_GRID_COLUMNS - at).map(count => ({ value: String(count), label: t('columns', { count, of: SCENE_TEXT_GRID_COLUMNS }) }))} /></label>
      <label className="item-row">{t('startColumn')}<Dropdown value={String(box.layout?.startColumn ?? '')} onChange={value => edit(current => updateBoxLayout(current, box.key, { startColumn: value ? Number(value) : undefined }), `layout-${box.key}`)}
        options={[{ value: '', label: t('auto') }, ...Array.from({ length: SCENE_TEXT_GRID_COLUMNS - columns + 1 }, (_, at) => ({ value: String(at + 1), label: String(at + 1) }))]} /></label>
      <Switch label={t('newRow')} checked={box.layout?.newRow ?? false} onChange={newRow => edit(current => updateBoxLayout(current, box.key, { newRow }), `layout-${box.key}`)} />
      {placed.length > 1 && <Switch label={t('phoneColumns')} checked={stage['textBoxPhoneColumns'] === true} onChange={checked => edit(current => {
        const next = { ...current }; if (checked) next['textBoxPhoneColumns'] = true; else delete next['textBoxPhoneColumns']; return next;
      }, 'text-box-phone-layout')} />}
    </>}
    {box && <Layer forward={index < boxes.length - 1 ? () => move(1) : undefined} backward={index > 0 ? () => move(-1) : undefined} />}
    {box && <Remove label={t('removeText')} onRemove={() => {
      edit(current => setSceneTextBoxes(current, sceneTextBoxes(current).filter(entry => entry.key !== box.key)), 'textBoxes');
      actions?.deselect(); actions?.notify(t('removeText'));
    }} />}
  </>;
}

function AnswerPanel({ stage, answerKey, edit, measure }: { stage: Stage; answerKey: string; edit: Edit; measure: (key: string) => AnswerPlacement | undefined }) {
  const t = useTexts('scene-item-panel');
  const answer = useTexts('answer-placement');
  const option = (stage['input'] as { options?: AnswerOption[] } | undefined)?.options?.find(entry => entry.key === answerKey);
  if (!option) return null;
  const position = option.placement;
  const change = (placement?: AnswerPlacement) => edit(current => setAnswerPlacement(current, answerKey, placement), `answer-placement-${answerKey}`);
  const set = (key: Field['key']) => (value: number | undefined) => {
    if (key === 'rotation' && value === undefined && position?.rotation !== undefined) change({ ...position, rotation: undefined });
    if (value !== undefined) change({ ...(position ?? measure(answerKey) ?? { x: 50, y: 65, width: 40, height: 12 }), [key]: value });
  };
  return <>
    <p className="hint">{t('answersLineUp')}</p>
    <PlaceFields auto={t('auto')} fields={[
      { key: 'x', value: position?.x, min: 0, max: 100, set: set('x') }, { key: 'y', value: position?.y, min: 0, max: 100, set: set('y') },
      { key: 'width', label: answer('width'), value: position?.width, min: MIN_ANSWER_WIDTH_PERCENT, max: 100, set: set('width') },
      { key: 'height', label: answer('height'), value: position?.height, min: MIN_ANSWER_HEIGHT_PERCENT, max: 100, set: set('height') },
      { key: 'rotation', value: position?.rotation, min: -180, max: 180, set: set('rotation') },
    ]} />
    <button type="button" className="item-restore" disabled={!position} onClick={() => change()}><Icon name="rotate-ccw" size={13} />{t('answerAutomatic')}</button>
  </>;
}

/** The library's name and size of a picture, once the library has answered (nothing while it has not). */
function useLibraryItem(id: string) {
  const [item, setItem] = useState<LibraryItem>();
  useEffect(() => {
    let live = true;
    void roomApi('/api/host/media').then(data => {
      if (live) setItem(MediaLibrarySchema.parse(data).items.find(entry => entry.id === id));
    }).catch(() => undefined);
    return () => { live = false; };
  }, [id]);
  return item;
}

const fileSize = (bytes: number) => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

function PicturePanel({ stage, pictureKey, edit, context }: { stage: Stage; pictureKey: string; edit: Edit; context: string }) {
  const t = useTexts('scene-item-panel');
  const pictures = useTexts('slide-images');
  const actions = useCanvasActions();
  const images = sceneSlideImages(stage);
  const index = images.findIndex(image => image.key === pictureKey);
  const picture = images[index];
  const file = useLibraryItem(picture?.id ?? '');
  const [replacing, setReplacing] = useState(false);
  if (!picture) return null;
  const change = (patch: Parameters<typeof updateSlideImage>[2]) => edit(current => updateSlideImage(current, picture.key, patch), `slide-image-${picture.key}`);
  const reorder = (direction: -1 | 1) => {
    const next = [...images]; next.splice(index, 1); next.splice(index + direction, 0, picture);
    edit(current => setSlideImages(current, next), 'slide-image-order');
  };
  const number = (key: 'x' | 'y' | 'width' | 'rotation', min: number, max: number): Field =>
    ({ key, ...(key === 'width' ? { label: pictures('width') } : {}), value: picture[key], min, max, set: value => { if (value !== undefined) change({ [key]: value }); } });
  return <>
    <div className="item-file">
      <img src={sceneMediaUrl(picture.id)} alt="" />
      <div><strong>{file?.name ?? t('picture')}</strong><small>{file ? t('fromLibrary', { size: fileSize(file.byteSize) }) : t('fromLibraryShort')}</small>
        <button type="button" className="small-button" data-item-replace="" aria-haspopup="dialog" onClick={() => setReplacing(true)}>{t('replace')}</button></div>
    </div>
    <label className="item-row">{t('description')}<input data-item-description="" aria-label={pictures('alt')} value={picture.alt ?? ''} maxLength={200} onChange={event => change({ alt: event.target.value || undefined })} /></label>
    <PlaceFields auto={t('auto')} fields={[number('x', 0, 100), number('y', 0, 100), number('width', 2, 100), number('rotation', -180, 180)]} />
    <Layer forward={index < images.length - 1 ? () => reorder(1) : undefined} backward={index > 0 ? () => reorder(-1) : undefined} />
    <Remove label={t('removePicture')} note={t('fileStays')} onRemove={() => {
      edit(current => setSlideImages(current, sceneSlideImages(current).filter(image => image.key !== picture.key)), 'slide-images');
      actions?.deselect(); actions?.notify(t('removePicture'));
    }} />
    {replacing && <MediaLibraryDialog only="image" context={context} onPick={item => { change({ id: item.id }); setReplacing(false); }} onClose={() => setReplacing(false)} />}
  </>;
}

