import { setChipShown } from './chips-fields.js';
import type { HeadChip } from '../text-edits.js';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { PlaceholderButton } from '../../controls/placeholder-menu.js';
import { createPortal } from 'react-dom';
import { MAX_SCENE_TEXT_LINES, MAX_SCENE_TEXT_SCALE, MIN_SCENE_TEXT_SCALE, MAX_SLIDE_IMAGES, SCENE_TEXT_FONTS, SCENE_TEXT_OVERFLOWS, SCENE_TEXT_SIZES, SCENE_TEXT_VERTICAL_ALIGNMENTS, SCENE_TEXT_WRAPS, type AnswerOption, type SceneTextStyle } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { Icon } from '../../../presentation/icons.js';
import { ColorPicker } from '../../../ui/color-picker.js';
import { Dropdown } from '../../../ui/dropdown.js';
import type { Stage } from '../../model.js';
import { canvasItemName, useCanvasActions } from '../canvas-actions.js';
import { hasOwnLayout, type CanvasItem } from '../layout-reset.js';
import { sceneSlideImages, setSlideImages, updateSlideImage } from '../slide-image-edits.js';
import { setAnswerPlacement } from '../answer-edits.js';
import { uniqueKey } from '../../model.js';
import { measureAnswerPlacement } from './answer-option-handles.js';
import { sceneTextBoxes, sceneTextStyle, updateTextFormat } from '../text-edits.js';
import { CharacterFlags, fontNames } from './text-boxes.js';
import { useWordsSelection } from './words-selection.js';
import { shownFit } from './text-measure.js';

type Edit = (change: (stage: Stage) => Stage, field: string) => void;
const SCALE_STEP = 10;

/** Where the toolbar goes: centred above the selected item (above its rotate knob), below it when there is no room. */
function useToolbarPlace(item: CanvasItem, bar: React.RefObject<HTMLDivElement | null>) {
  const [place, setPlace] = useState<CSSProperties>({ visibility: 'hidden' });
  const measure = () => {
    const frame = document.querySelector<HTMLElement>('.scene-stage .scene-canvas :is(.canvas-box-frame[data-selected], [data-chip-selected])');
    const own = bar.current;
    if (!frame || !own) { setPlace(current => current.visibility === 'hidden' ? current : { visibility: 'hidden' }); return; }
    const box = frame.getBoundingClientRect();
    const width = own.offsetWidth; const height = own.offsetHeight;
    const above = box.top - 48 - height;
    const top = above >= 60 ? above : Math.min(box.bottom + 18, window.innerHeight - height - 8);
    const left = Math.max(8, Math.min(box.left + box.width / 2 - width / 2, window.innerWidth - width - 8));
    setPlace(current => current.top === top && current.left === left && current.visibility === undefined ? current : { top, left });
  };
  useLayoutEffect(measure);
  useEffect(() => {
    let frame = 0;
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    window.addEventListener('resize', later); window.addEventListener('scroll', later, true);
    const watch = new ResizeObserver(later);
    // A chip in the top line is marked selected by the canvas after this toolbar first measures: measure once more then.
    later();
    const selected = document.querySelector('.scene-stage .scene-canvas :is(.canvas-box-frame[data-selected], [data-chip-selected])');
    if (selected) watch.observe(selected);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', later); window.removeEventListener('scroll', later, true); watch.disconnect(); };
  }, [item]);
  return place;
}

/** How much the canvas shrinks the selected text to its place now, as presentation/fit-text.ts writes it (1: not at all). */
function useShownFit(item: CanvasItem) {
  const [fit, setFit] = useState(1);
  useEffect(() => {
    const canvas = document.querySelector<HTMLElement>('.scene-stage .scene-canvas');
    const read = () => { const frame = canvas?.querySelector(`[data-text-box-key="${CSS.escape(item)}"]`); setFit(frame ? shownFit(frame) : 1); };
    read();
    if (!canvas) return;
    const watch = new MutationObserver(read);
    watch.observe(canvas, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
    return () => watch.disconnect();
  }, [item]);
  return fit;
}

/**
 * The toolbar over the selected item on the scene canvas (board SceneCanvas): for a text its role, font, size, style,
 * colour and alignment, with the rest under ⋯; for an answer Make correct and Remove; for a picture its layer and
 * Remove. Every item has Reset position. Hidden while a part of a text is selected (that has its own toolbar).
 */
/** The canvas text field of a text or answer, for the { } button (the field's cursor, else its end). */
const canvasField = (item: CanvasItem) => document.querySelector<HTMLTextAreaElement>(item.startsWith('answer:')
  ? `.scene-canvas [data-canvas-answer-key="${CSS.escape(item.slice(7))}"] textarea` : `.scene-canvas [data-text-box-key="${CSS.escape(item)}"] textarea`);

export function CanvasToolbar({ stage, item, edit }: { stage: Stage; item: CanvasItem; edit: Edit }) {
  const t = useTexts('scene-canvas-tools');
  const boxes = useTexts('scene-text-boxes');
  const fonts = useTexts('editor-look');
  const actions = useCanvasActions();
  const bar = useRef<HTMLDivElement>(null);
  const place = useToolbarPlace(item, bar);
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [item]);
  // The ⋯ panel closes on Escape and on a press outside the toolbar (its lists open in a portal of their own).
  useEffect(() => {
    if (!more) return;
    const outside = (event: PointerEvent) => { const target = event.target as Element | null;
      if (!target?.closest('.canvas-object-toolbar, .ed-dropdown-list, .ed-dropdown-layer')) setMore(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMore(false); };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', escape); };
  }, [more]);
  // Words selected in this text: the character tools set those words (owner, 16 Dec 2026: one toolbar).
  const words = useWordsSelection(item);
  const fit = useShownFit(item);
  const name = canvasItemName(stage, item, t);
  const host = typeof document === 'undefined' ? null : document.querySelector('.editor');
  if (!host) return null;

  const isText = item === 'promptStyle' || item === 'titleStyle' || item.startsWith('box:');
  // On a text's full toolbar only the icon fits on one row; its name is in the ⋯ list and the right-click menu too.
  const reset = <button type="button" className="canvas-tool-reset" disabled={!hasOwnLayout(stage, item)} onClick={() => actions?.reset(item)}
    aria-label={`${t('resetPosition')}: ${name}`}><Icon name="rotate-ccw" size={14} />{!isText && <span>{t('resetPosition')}</span>}</button>;

  let tools: React.ReactNode = null;
  if (isText) {
    const target = item as 'promptStyle' | 'titleStyle' | `box:${string}`;
    const format: SceneTextStyle = target.startsWith('box:') ? sceneTextBoxes(stage).find(box => `box:${box.key}` === target) ?? {} : sceneTextStyle(stage, target as 'promptStyle' | 'titleStyle') ?? {};
    const onFormat = (patch: SceneTextStyle | null) => edit(current => updateTextFormat(current, target, patch), `format-${target}`);
    // The size as shown: a text the game shrinks to its place says so, and larger would change nothing.
    const bounded = fit < .99; const scale = Math.round((format.scale ?? 100) * fit);
    const defaultSize = target === 'titleStyle' ? 'heading' : 'body';
    tools = <>
      {/* Words selected: the mark takes the place of the box's text role (a role is the whole box's), so the bar keeps one row. */}
      {words ? <span className="canvas-tool-words" title={t('selectedWordsHint')}>{t('selectedWords')}</span>
        : <Dropdown className="canvas-tool-role" label={boxes('size')} title={boxes('size')} value={format.size ?? defaultSize}
          onChange={value => onFormat({ size: value as SceneTextStyle['size'] })} options={SCENE_TEXT_SIZES.map(value => ({ value, label: boxes(value) }))} />}
      <Dropdown className="canvas-tool-font" label={boxes('font')} title={boxes('font')} value={(words ? words.style.font : format.font) ?? ''}
        onChange={value => { const font = (value || undefined) as SceneTextStyle['font']; if (words) words.apply({ font }); else onFormat({ font }); }}
        options={[{ value: '', label: boxes('followTheme') }, ...SCENE_TEXT_FONTS.map(value => ({ value, label: fonts(fontNames[value]) }))]} />
      {words ? <span className="canvas-tool-group" role="group" aria-label={t('size')}>
        <button type="button" aria-label={t('smaller')} disabled={(words.style.scale ?? 100) <= 50} onClick={() => words.apply({ scale: Math.max(50, (words.style.scale ?? 100) - 10) })}><Icon name="minus" size={14} /></button>
        <output aria-live="polite">{words.style.scale ?? 100}%</output>
        <button type="button" aria-label={t('larger')} disabled={(words.style.scale ?? 100) >= 200} onClick={() => words.apply({ scale: Math.min(200, (words.style.scale ?? 100) + 10) })}><Icon name="plus" size={14} /></button>
      </span> : <span className="canvas-tool-group" role="group" aria-label={t('size')}>
        <button type="button" aria-label={t('smaller')} disabled={scale <= MIN_SCENE_TEXT_SCALE} onClick={() => onFormat({ scale: Math.max(MIN_SCENE_TEXT_SCALE, scale - SCALE_STEP) })}><Icon name="minus" size={14} /></button>
        <output aria-live="polite">{scale}%</output>
        <button type="button" aria-label={t('larger')} title={bounded ? t('sizeBounded') : undefined} disabled={bounded || scale >= MAX_SCENE_TEXT_SCALE} onClick={() => onFormat({ scale: Math.min(MAX_SCENE_TEXT_SCALE, scale + SCALE_STEP) })}><Icon name="plus" size={14} /></button>
      </span>}
      <span className="canvas-tool-group"><CharacterFlags compact format={words ? { ...format, ...words.style } : format} onFormat={patch => { if (words) words.apply(patch); else onFormat(patch); }} /></span>
      <ColorPicker className="canvas-selection-color" opaque label={boxes('color')} title={boxes('color')} value={(words ? words.style.color : format.color) ?? '#ffffff'} onChange={color => { if (words) words.apply({ color }); else onFormat({ color }); }}>
        <span className="canvas-color-letter" aria-hidden="true" style={{ borderColor: (words ? words.style.color : format.color) ?? 'currentColor' }}>A</span>
      </ColorPicker>
      <span className="canvas-tool-group" role="group" aria-label={boxes('align')}>
        {(['left', 'center', 'right'] as const).map(align => <button key={align} type="button" aria-pressed={(format.align ?? 'center') === align}
          aria-label={t(align === 'left' ? 'alignLeft' : align === 'center' ? 'alignCenter' : 'alignRight')} onClick={() => onFormat({ align })}>
          <Icon name={`align-${align}`} size={15} /></button>)}
      </span>
      <PlaceholderButton field={() => canvasField(item)} />
      {reset}
      <button type="button" aria-label={boxes('more')} aria-expanded={more} onClick={() => setMore(!more)}><Icon name="ellipsis" size={16} /></button>
      {more && <div className="canvas-tool-more">
        <label>{boxes('wrap')}<Dropdown value={format.wrap ?? 'break-word'} onChange={value => onFormat({ wrap: value as SceneTextStyle['wrap'] })}
          options={SCENE_TEXT_WRAPS.map(value => ({ value, label: boxes(value) }))} /></label>
        <label>{boxes('overflow')}<Dropdown value={format.overflow ?? 'visible'} onChange={value => onFormat({ overflow: value as SceneTextStyle['overflow'] })}
          options={SCENE_TEXT_OVERFLOWS.map(value => ({ value, label: boxes(value) }))} /></label>
        <label>{boxes('vertical')}<Dropdown value={format.verticalAlign ?? 'top'} onChange={value => onFormat({ verticalAlign: value as SceneTextStyle['verticalAlign'] })}
          options={SCENE_TEXT_VERTICAL_ALIGNMENTS.map(value => ({ value, label: boxes(value) }))} /></label>
        <label>{boxes('lines')}<Dropdown value={String(format.lines ?? '')} onChange={value => onFormat({ lines: value ? Number(value) : undefined })}
          options={[{ value: '', label: boxes('auto') }, ...Array.from({ length: Math.min(8, MAX_SCENE_TEXT_LINES) }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))]} /></label>
        {actions?.fit && actions.small?.includes(item) && <span className="canvas-tool-wide">
          <button type="button" onClick={() => { setMore(false); actions.fit!(target); }}><Icon name="sparkles" size={14} />{t('suggestFit')}</button>
        </span>}
        <span className="canvas-tool-wide">
          <button type="button" onClick={() => onFormat(null)}>{boxes('reset')}</button>
          <button type="button" disabled={!hasOwnLayout(stage, item)} onClick={() => actions?.reset(item)}><Icon name="rotate-ccw" size={14} />{t('resetPosition')}</button>
        </span>
      </div>}
    </>;
  } else if (item.startsWith('answer:')) {
    const key = item.slice('answer:'.length);
    const input = stage['input'] as { options?: AnswerOption[] } & Record<string, unknown> | undefined;
    // A selection left over from a part that just went (or changed kind) has nothing to show.
    if (!input?.options?.some(option => option.key === key)) return null;
    const options = input.options;
    const scoring = stage['scoring'] as { kind?: string; correctChoiceKey?: string } & Record<string, unknown> | undefined;
    const correct = scoring?.kind === 'correct-choice';
    const isCorrect = correct && scoring.correctChoiceKey === key;
    tools = <>
      {correct && <button type="button" className={`canvas-tool-wide${isCorrect ? ' canvas-tool-correct' : ''}`} aria-pressed={isCorrect}
        onClick={() => edit(current => ({ ...current, scoring: { ...scoring, correctChoiceKey: key } }), 'correct')}>
        <Icon name="check" size={14} /><span>{t(isCorrect ? 'isCorrect' : 'makeCorrect')}</span></button>}
      {options.find(option => option.key === key)?.placement ? reset : <button type="button" className="canvas-tool-wide" onClick={() => {
        const preview = document.querySelector<HTMLElement>('.scene-stage .scene-canvas');
        const at = measureAnswerPlacement(preview, key) ?? { x: 50, y: 65, width: 40, height: 12 };
        edit(current => setAnswerPlacement(current, key, at), `answer-placement-${key}`);
      }}><Icon name="move" size={14} /><span>{t('placeFreely')}</span></button>}
      {actions?.fit && actions.small?.includes('answers') && <button type="button" className="canvas-tool-wide" onClick={() => actions.fit!('answers')}>
        <Icon name="sparkles" size={14} /><span>{t('suggestFit')}</span></button>}
      <PlaceholderButton field={() => canvasField(item)} />
      <button type="button" className="canvas-tool-remove" aria-label={t('removeAnswer')} disabled={options.length <= 2} onClick={() => {
        const left = options.filter(option => option.key !== key);
        edit(current => ({ ...current, input: { ...input, options: left }, ...(isCorrect ? { scoring: { ...scoring, correctChoiceKey: left[0]!.key } } : {}) }), 'answers');
        actions?.deselect(); actions?.notify(t('removeAnswer'));
      }}><Icon name="trash-2" size={15} /></button>
    </>;
  } else if (item.startsWith('image:')) {
    const key = item.slice('image:'.length);
    const images = sceneSlideImages(stage);
    const index = images.findIndex(image => image.key === key);
    const reorder = (direction: -1 | 1) => {
      const next = [...images]; const [picture] = next.splice(index, 1);
      next.splice(index + direction, 0, picture!);
      edit(current => setSlideImages(current, next), 'slide-image-order');
    };
    const picture = images[index];
    if (!picture) return null;
    // Replace… and Description are the panel's own (board SceneCanvasPicture): the toolbar takes you there.
    const panelField = (selector: string) => () => { const field = document.querySelector<HTMLElement>(`.scene-props .item-panel ${selector}`); field?.focus(); if (field instanceof HTMLButtonElement) field.click(); };
    tools = <>
      <button type="button" className="canvas-tool-wide" aria-haspopup="dialog" onClick={panelField('[data-item-replace]')}><span>{t('replace')}</span></button>
      <button type="button" className="canvas-tool-wide" onClick={panelField('[data-item-description]')}><span>{t('description')}</span></button>
      <span className="canvas-tool-divider" aria-hidden="true" />
      <button type="button" aria-label={t('duplicate')} disabled={images.length >= MAX_SLIDE_IMAGES} onClick={() => {
        const copy = { ...picture, key: uniqueKey('picture', images.map(image => image.key)), x: Math.min(100, picture.x + 4), y: Math.min(100, picture.y + 4) };
        edit(current => setSlideImages(current, [...sceneSlideImages(current), copy]), 'slide-images');
        actions?.notify(t('duplicated'));
      }}><Icon name="copy" size={15} /></button>
      <button type="button" aria-label={t('bringForward')} disabled={index >= images.length - 1} onClick={() => reorder(1)}><Icon name="layers" size={15} /></button>
      <button type="button" aria-label={t('sendBackward')} disabled={index <= 0} onClick={() => reorder(-1)}><Icon name="arrow-down" size={15} /></button>
      <button type="button" className="canvas-tool-turn" aria-label={t('straighten')} title={t('straighten')} disabled={!picture.rotation}
        onClick={() => edit(current => updateSlideImage(current, picture.key, { rotation: 0 }), `slide-image-${picture.key}`)}>{picture.rotation}°</button>
      <span className="canvas-tool-divider" aria-hidden="true" />
      <button type="button" className="canvas-tool-remove" aria-label={t('removePicture')} onClick={() => {
        edit(current => setSlideImages(current, sceneSlideImages(current).filter(image => image.key !== key)), 'slide-images');
        actions?.deselect(); actions?.notify(t('removePicture'));
      }}><Icon name="trash-2" size={15} /></button>
    </>;
  } else if (item === 'media') {
    // The scene's own picture: Replace… is its panel's (as for a picture), then straighten, reset and remove.
    const rotation = (stage['mediaLayout'] as { imageRotation?: number } | undefined)?.imageRotation ?? 0;
    const replace = () => { const field = document.querySelector<HTMLElement>('.scene-props .item-panel [data-item-replace]'); field?.click(); };
    tools = <>
      <button type="button" className="canvas-tool-wide" aria-haspopup="dialog" onClick={replace}><span>{t('replace')}</span></button>
      <span className="canvas-tool-divider" aria-hidden="true" />
      <button type="button" className="canvas-tool-turn" aria-label={t('straighten')} title={t('straighten')} disabled={!rotation}
        onClick={() => edit(current => {
          const { imageRotation: _rotation, ...layout } = (current['mediaLayout'] ?? {}) as Record<string, unknown>;
          return { ...current, mediaLayout: layout };
        }, 'media-layout')}>{rotation}°</button>
      {reset}
      <span className="canvas-tool-divider" aria-hidden="true" />
      <button type="button" className="canvas-tool-remove" aria-label={t('removePicture')} onClick={() => {
        edit(current => { const copy = { ...current }; delete copy['media']; return copy; }, 'media');
        actions?.deselect(); actions?.notify(t('removePicture'));
      }}><Icon name="trash-2" size={15} /></button>
    </>;
  } else if (item === 'captains') {
    // The captains line: its place, and removed from this scene (its Chips tab brings it back; owner, 16 Dec 2026).
    tools = <>
      {reset}
      <span className="canvas-tool-divider" aria-hidden="true" />
      <button type="button" className="canvas-tool-remove" aria-label={t('removeCaptains')} title={t('removeCaptains')} onClick={() => {
        edit(current => setChipShown(current, 'captains', false), 'hide-chips');
        actions?.deselect(); actions?.notify(t('removeCaptains'));
      }}><Icon name="trash-2" size={15} /></button>
    </>;
  } else if (item.startsWith('head:')) {
    // A chip in the top line or under a challenge: only removed from this scene; it waits under Add a chip in the Chips tab (owner, 17 Dec 2026).
    const chip = item.slice(5) as HeadChip;
    tools = <button type="button" className="canvas-tool-remove" aria-label={t('removeHeadChip', { name })} title={t('removeHeadChip', { name })} onClick={() => {
      edit(current => setChipShown(current, chip, false), 'hide-chips');
      actions?.deselect(); actions?.notify(t('removeHeadChip', { name }));
    }}><Icon name="trash-2" size={15} /></button>;
  } else if (item === 'chip') {
    // The points chip: its place, and removed from this scene; it waits under Add a chip in the Chips tab (owner, 17 Dec 2026).
    tools = <>
      {reset}
      <span className="canvas-tool-divider" aria-hidden="true" />
      <button type="button" className="canvas-tool-remove" aria-label={t('removeChip')} title={t('removeChip')} onClick={() => {
        edit(current => setChipShown(current, 'points', false), 'hide-chips');
        actions?.deselect(); actions?.notify(t('removeChip'));
      }}><Icon name="trash-2" size={15} /></button>
    </>;
  } else tools = reset;

  // Under the toolbar unless it sits low on the screen: then the ⋯ panel opens above it.
  const moreAbove = typeof place.top === 'number' && place.top > window.innerHeight - 320;
  return createPortal(<div ref={bar} className="canvas-object-toolbar" role="toolbar" aria-label={t('toolbar', { item: name })} style={place} data-more-above={moreAbove || undefined}>
    {tools}
  </div>, host);
}
