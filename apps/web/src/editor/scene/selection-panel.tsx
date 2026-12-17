import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { MediaLibrarySchema, SceneMediaSchema, SCENE_TEXT_GRID_COLUMNS, SCENE_TEXT_SIZES, sceneMediaUrl, type AnswerOption, type LibraryItem, type RoundPart, type SceneTextStyle } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { placeTextBoxes } from '../../presentation/scene-text-layout.js';
import { roomApi } from '../../room/api.js';
import { Dropdown } from '../../ui/dropdown.js';
import { NumberSetting } from '../controls/number-setting.js';
import { Segmented } from '../controls/segmented.js';
import type { Stage } from '../model.js';
import { canvasItemName, useCanvasActions } from './canvas-actions.js';
import { MediaLibraryDialog } from './fields/media-library.js';
import { MediaSettings } from './fields/media-field.js';
import type { CanvasItem } from './layout-reset.js';
import { placeRoundPart, ROUND_PART_MAX, ROUND_PART_MIN, roundPartOf, roundParts, shownRoundParts, sizedRoundPart } from './round-parts.js';
import { measureTextPlacement } from './fields/text-box-handles.js';
import { sceneSlideImages, setSlideImages, updateSlideImage } from './slide-image-edits.js';
import { primaryTextPlacement, sceneTextBoxes, sceneTextStyle, setSceneTextBoxes, updateBoxLayout, updateTextFormat } from './text-edits.js';

type Edit = (change: (stage: Stage) => Stage, field: string) => void;
type TextItem = 'promptStyle' | 'titleStyle' | `box:${string}`;
export type PlaceField = { key: 'x' | 'y' | 'width' | 'height' | 'rotation'; label?: string; value: number | undefined; min: number; max: number; set: (value: number | undefined) => void };

/** The items the panel has its own page for: a text, an answer, a picture or the scene's own picture (the timer keeps the full panel). */
export function hasItemPanel(item: CanvasItem | undefined): item is CanvasItem {
  return Boolean(item && item !== 'timer' && item !== 'chip' && item !== 'captains' && !item.startsWith('head:'));
}

/**
 * The right panel while something on the canvas is selected (boards SceneCanvas, SceneCanvasAnswer, SceneCanvasPicture):
 * a path back to the scene with Esc, then that item's own settings. The scene's tabs come back when nothing is selected.
 */
export function SelectionPanel({ stage, item, scene, edit, deselect, context }: {
  stage: Stage; item: CanvasItem; scene: string; edit: Edit; deselect: () => void;
  context: string;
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
      {item.startsWith('round:') ? <RoundPartPanel stage={stage} part={roundPartOf(item)!} edit={edit} />
        : item.startsWith('answer:') ? <AnswerPanel stage={stage} answerKey={item.slice(7)} />
        : item.startsWith('image:') ? <PicturePanel stage={stage} pictureKey={item.slice(6)} edit={edit} context={context} />
          : item === 'media' ? <MediaPanel stage={stage} edit={edit} context={context} />
          : <TextPanel stage={stage} target={item as TextItem} edit={edit} />}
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
export function PlaceFields({ fields, auto }: { fields: PlaceField[]; auto: string }) {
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

function TextPanel({ stage, target, edit }: { stage: Stage; target: TextItem; edit: Edit }) {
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
  const placed = placeTextBoxes(boxes);
  const grid = box ? placed.find(entry => entry.box.key === box.key) : undefined;
  const columns = grid?.width ?? SCENE_TEXT_GRID_COLUMNS;
  const index = box ? boxes.indexOf(box) : -1;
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
    {placement ? <p className="hint">{t('placedByHand')}</p> : <p className="hint">{t('placeInMenu')}</p>}
    {!placement && box && grid && <>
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

function AnswerPanel({ stage, answerKey }: { stage: Stage; answerKey: string }) {
  const t = useTexts('scene-item-panel');
  const option = (stage['input'] as { options?: AnswerOption[] } | undefined)?.options?.find(entry => entry.key === answerKey);
  if (!option) return null;
  const position = option.placement;
  return <>
    <p className="hint">{t('answersLineUp')}</p>
    <p className="hint">{t(position ? 'placedByHand' : 'placeInMenu')}</p>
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

/**
 * A round graphic's part (round-parts.ts): its text is written on the graphic itself; here its size, in steps, and the
 * way back to the graphic's own place.
 */
function RoundPartPanel({ stage, part, edit }: { stage: Stage; part: RoundPart; edit: Edit }) {
  const t = useTexts('scene-item-panel'); const tools = useTexts('scene-canvas-tools');
  const placement = roundParts(stage)[part]; const scale = placement?.scale ?? 1;
  const here = () => placement ?? measureTextPlacement(document.querySelector<HTMLElement>('.scene-canvas'), `round:${part}`);
  const others = () => Object.fromEntries(shownRoundParts(stage).flatMap(entry => { const at = measureTextPlacement(document.querySelector<HTMLElement>('.scene-canvas'), `round:${entry}`); return at ? [[entry, at]] : []; }));
  const percent = Math.round(scale * 100);
  const sizeTo = (next: number) => { const at = here(); if (!at || !Number.isFinite(next)) return; const around = others();
    edit(current => placeRoundPart(current, part, sizedRoundPart({ ...at, ...(placement?.scale ? { scale: placement.scale } : {}) }, next), around), `round-${part}`); };
  // Steps of 10 % (to the next ten first, so an odd size lands on a round one), or the size typed in.
  const step = (direction: 1 | -1) => sizeTo(direction > 0 ? Math.floor(percent / 10) * 10 + 10 : Math.ceil(percent / 10) * 10 - 10);
  return <>
    <div className="item-row"><span id={`round-size-${part}`}>{tools('roundPartSize')}</span>
      <div className="canvas-scale" role="group" aria-labelledby={`round-size-${part}`}>
        <button type="button" className="small-button icon-only" aria-label={tools('smaller')} disabled={percent <= ROUND_PART_MIN} onClick={() => step(-1)}><Icon name="minus" size={14} /></button>
        <PercentField key={`${part}:${percent}`} value={percent} label={tools('roundPartSize')} onChange={sizeTo} />
        <button type="button" className="small-button icon-only" aria-label={tools('larger')} disabled={percent >= ROUND_PART_MAX} onClick={() => step(1)}><Icon name="plus" size={14} /></button></div></div>
    <button type="button" className="item-restore" disabled={!placement} onClick={() => edit(current => placeRoundPart(current, part, undefined), `reset-round-${part}`)}>
      <Icon name="rotate-ccw" size={13} />{tools('roundPartBack')}</button>
    <p className="hint">{t('roundPartHint')}</p>
  </>;
}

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
  return <>
    <div className="item-file">
      <img src={sceneMediaUrl(picture.id)} alt="" />
      <div><strong>{file?.name ?? t('picture')}</strong><small>{file ? t('fromLibrary', { size: fileSize(file.byteSize) }) : t('fromLibraryShort')}</small>
        <button type="button" className="small-button" data-item-replace="" aria-haspopup="dialog" onClick={() => setReplacing(true)}>{t('replace')}</button></div>
    </div>
    <label className="item-row">{t('description')}<input data-item-description="" aria-label={pictures('alt')} value={picture.alt ?? ''} maxLength={200} onChange={event => change({ alt: event.target.value || undefined })} /></label>
    <p className="hint">{t('placeInMenu')}</p>
    <Layer forward={index < images.length - 1 ? () => reorder(1) : undefined} backward={index > 0 ? () => reorder(-1) : undefined} />
    <Remove label={t('removePicture')} note={t('fileStays')} onRemove={() => {
      edit(current => setSlideImages(current, sceneSlideImages(current).filter(image => image.key !== picture.key)), 'slide-images');
      actions?.deselect(); actions?.notify(t('removePicture'));
    }} />
    {replacing && <MediaLibraryDialog only="image" context={context} onPick={item => { change({ id: item.id }); setReplacing(false); }} onClose={() => setReplacing(false)} />}
  </>;
}


/** The scene's own picture (its media), selected on the canvas: the file, where it goes, the words with it. */
function MediaPanel({ stage, edit, context }: { stage: Stage; edit: Edit; context: string }) {
  const t = useTexts('scene-item-panel');
  const actions = useCanvasActions();
  const media = SceneMediaSchema.safeParse(stage['media']).data;
  const file = useLibraryItem(media?.id ?? '');
  const [replacing, setReplacing] = useState(false);
  if (media?.kind !== 'image') return null;
  return <>
    <div className="item-file">
      <img src={sceneMediaUrl(media.id)} alt="" />
      <div><strong>{file?.name ?? t('picture')}</strong><small>{file ? t('fromLibrary', { size: fileSize(file.byteSize) }) : t('fromLibraryShort')}</small>
        <button type="button" className="small-button" data-item-replace="" aria-haspopup="dialog" onClick={() => setReplacing(true)}>{t('replace')}</button></div>
    </div>
    <MediaSettings stage={stage} onChange={next => edit(() => next, 'media')} />
    <p className="hint">{t('placeInMenu')}</p>
    <Remove label={t('removeFromScene')} note={t('fileStays')} onRemove={() => {
      edit(current => { const copy = { ...current }; delete copy['media']; return copy; }, 'media');
      actions?.deselect(); actions?.notify(t('removeFromScene'));
    }} />
    {/* Another picture in its place keeps the caption and the zoom; the crop and the description were for the old one. */}
    {replacing && <MediaLibraryDialog only="image" context={context} onPick={item => {
      edit(current => ({ ...current, media: { id: item.id, kind: 'image', ...(media.caption ? { caption: media.caption } : {}), ...(media.zoomOut ? { zoomOut: true } : {}) } }), 'media');
      setReplacing(false);
    }} onClose={() => setReplacing(false)} />}
  </>;
}

/** A size typed in percent: applied on Enter or when the field is left; Escape puts the size back. */
function PercentField({ value, label, onChange }: { value: number; label: string; onChange: (percent: number) => void }) {
  const [text, setText] = useState(String(value));
  const apply = () => { const typed = Number(text.replace(',', '.').replace('%', '').trim());
    if (text.trim() && Number.isFinite(typed) && Math.round(typed) !== value) onChange(typed); else setText(String(value)); };
  return <label className="canvas-scale-field"><input type="text" inputMode="numeric" aria-label={label} value={text} size={4}
    onChange={event => setText(event.target.value)} onBlur={apply}
    onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); apply(); } else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setText(String(value)); } }} /><span aria-hidden="true">%</span></label>;
}
