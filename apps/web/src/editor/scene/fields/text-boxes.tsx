import { scenePlaceAwards, SOFT_QUESTION_LENGTH, TIMER_STYLES, TimerStyleSchema } from '@party/contracts';
import { LengthCounter } from '../../controls/length-counter.js';
import { useScenePlaceAwards } from '../../../presentation/scene-place-awards.js';
import { useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { MAX_ANSWER_LABEL_LENGTH, MAX_SCENE_TEXT_BOXES, MAX_SCENE_TEXT_LENGTH, MAX_SCENE_TEXT_LINES, MAX_SCENE_TITLE_LENGTH, SCENE_TEXT_GRID_COLUMNS, SCENE_TEXT_ALIGNMENTS, SCENE_TEXT_VERTICAL_ALIGNMENTS, SCENE_TEXT_SIZES, SCENE_TEXT_FONTS, SCENE_TEXT_OVERFLOWS, SCENE_TEXT_WRAPS, type SceneCharacterStyle, type SceneTextBoxLayout, type SceneTextBoxPlacement, type SceneTextMark, type SceneTextStyle } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { slidePercent } from '../../../presentation/slide-object.js';
import { lastTextBoxRow, placeTextBoxes } from '../../../presentation/scene-text-layout.js';
import { PlaceholderFieldsContext, SceneTextContent, sceneTextProps } from '../../../presentation/scene-text.js';
import { placeholderRanges } from '@party/contracts';
import { ContextMenu } from '../../controls/action-menu.js';
import { placeholderActions } from '../../controls/placeholder-menu.js';
import { ColorPicker } from '../../../ui/color-picker.js';
import { Dropdown } from '../../../ui/dropdown.js';
import { NumberSetting } from '../../controls/number-setting.js';
import { ConfirmDialog } from '../../controls/confirm-dialog.js';
import { TIMER_STYLE_LABELS } from '../../look/timer-styles.js';
import { formatSelection } from '../text-marks.js';
import { useCanvasActions } from '../canvas-actions.js';
import { resetSceneLayout } from '../layout-reset.js';
import { Icon } from '../../../presentation/icons.js';
import { uniqueKey, withRemappedText, type Stage } from '../../model.js';
import { hasSlideTimer, placeSceneTimer, sceneTimerPlacement, sceneTimerStyle, placePrimaryText, primaryTextPlacement, placeSlideTextBox, positionTextBox, sceneTextBoxes, sceneTextStyle, setSceneTextBoxes, updateBoxText, updateTextFormat, updateBoxLayout, type SceneContentTarget } from '../text-edits.js';

const presets = ['blank', 'heading', 'instructions', 'points'] as const;
type Preset = typeof presets[number];
export const fontNames = { system: 'fSystem', rounded: 'fRounded', serif: 'fSerif', slab: 'fSlab', mono: 'fMono', condensed: 'fCondensed', playful: 'fPlayful', elegant: 'fElegant' } as const;

const MORE_KEY = 'party.editor.textTools';
export function SceneTextSettings({ stage, selectedTarget, onSelect, edit, measurePlacement, readOnly }: {
  stage: Stage;
  readOnly: boolean;
  selectedTarget: SceneContentTarget;
  onSelect: (target: SceneContentTarget) => void;
  measurePlacement: (key: string) => SceneTextBoxPlacement | undefined;
  edit: (change: (stage: Stage) => Stage, field: string) => void;
}) {
  const t = useTexts('scene-text-boxes');
  const fields = useTexts('editor-inspector');
  const lookText = useTexts('editor-look');
  const tools = useTexts('scene-canvas-tools');
  const canvasActions = useCanvasActions();
  const boxes = sceneTextBoxes(stage);
  const pointsText = useScenePlaceAwards(scenePlaceAwards(stage), true);
  const selected = boxes.find(box => selectedTarget === `box:${box.key}`);
  const primaryTarget = selectedTarget === 'titleStyle' && stage.kind === 'info' ? 'titleStyle' : 'promptStyle';
  const target = selected ? `box:${selected.key}` as const : primaryTarget;
  const primaryPlacement = selected ? undefined : primaryTextPlacement(stage, primaryTarget);
  const timerAvailable = hasSlideTimer(stage);
  const timerSelected = !readOnly && timerAvailable && selectedTarget === 'timer';
  const contentTarget = timerSelected ? 'timer' : target;
  const timerPosition = timerSelected ? sceneTimerPlacement(stage) : undefined;
  const placement = timerSelected ? timerPosition : selected?.placement ?? primaryPlacement;
  const promptLabel = fields(stage.kind === 'info' ? 'lInfo' : stage.kind === 'scoreboard' || stage.kind === 'answers' ? 'lScoreboard' : stage.kind === 'route' ? 'lRoute' : stage.kind === 'collect' && (stage['input'] as { kind?: string } | undefined)?.kind === 'choice' ? 'lQuiz' : 'lQuestion');
  const primaryField = target === 'titleStyle' ? 'title' : 'prompt';
  const textLabel = selected ? t('box', { number: boxes.indexOf(selected) + 1 }) : primaryField === 'title' ? fields('title') : promptLabel;
  const textValue = selected ? (selected.source === 'places' ? pointsText : selected.text) : String(stage[primaryField] ?? '');
  const editText = (value: string, caret: number) => {
    if (selected) edit(current => updateBoxText(current, selected.key, value, caret), `textBox-${selected.key}-text`);
    else edit(current => withRemappedText(current, { ...current, [primaryField]: value }, primaryField, caret), primaryField);
  };
  const format = selected ?? sceneTextStyle(stage, target === 'titleStyle' ? 'titleStyle' : 'promptStyle') ?? {};
  const defaultSize = target === 'titleStyle' ? 'heading' : 'body';
  const targets = [
    ...(stage.kind === 'info' ? [{ value: 'titleStyle', label: fields('title') }] : []),
    { value: 'promptStyle', label: promptLabel },
    ...(timerAvailable ? [{ value: 'timer', label: fields('timer') }] : []),
    ...boxes.map((box, index) => ({ value: `box:${box.key}`, label: t('box', { number: index + 1 }) })),
  ];
  const [removing, setRemoving] = useState<string>();
  const [formatting, setFormatting] = useState(false);
  // Open when left open last time, and whenever something other than the main text is picked.
  const [more, setMoreState] = useState(() => { try { return localStorage.getItem(MORE_KEY) === '1'; } catch { return false; } });
  const setMore = (open: boolean) => { setMoreState(open); try { localStorage.setItem(MORE_KEY, open ? '1' : '0'); } catch { /* this visit only */ } };
  const index = selected ? boxes.indexOf(selected) : -1;
  const onFormat = (patch: SceneTextStyle | null) => edit(current => updateTextFormat(current, target, patch), `format-${target}`);
  const move = (direction: -1 | 1) => {
    if (!selected) return;
    const next = [...boxes];
    next.splice(index, 1);
    next.splice(index + direction, 0, selected);
    edit(current => setSceneTextBoxes(current, next), 'textBoxes');
  };
  const placed = placeTextBoxes(boxes);
  const position = placed.find(entry => entry.box.key === selected?.key);
  const width = position?.width ?? SCENE_TEXT_GRID_COLUMNS;
  const layoutOptions = Array.from({ length: SCENE_TEXT_GRID_COLUMNS }, (_, index) => SCENE_TEXT_GRID_COLUMNS - index);
  const setLayout = (patch: SceneTextBoxLayout) => {
    if (!selected) return;
    edit(current => updateBoxLayout(current, selected.key, patch), `layout-${selected.key}`);
  };
  const setPlacement = (key: keyof SceneTextBoxPlacement | 'rotation', value: number | undefined) => {
    if (timerSelected) {
      const measured = placement ?? measurePlacement('timer') ?? { x: 12, y: 25, width: 15 };
      if (value === undefined && (key !== 'rotation' || timerPosition?.rotation === undefined)) return;
      edit(current => placeSceneTimer(current, { ...measured, [key]: value }), 'timer-placement');
      return;
    }
    if (value === undefined) {
      if (key === 'rotation' && selected) setLayout({ rotation: undefined });
      else if (key === 'rotation' && primaryPlacement) edit(current => placePrimaryText(current, primaryTarget,
        { ...primaryPlacement, rotation: undefined }), `${primaryTarget}-placement`);
      return;
    }
    if (key === 'rotation' && selected) { setLayout({ rotation: value }); return; }
    const measured = placement ?? measurePlacement(target) ?? {
      x: slidePercent(100 * ((position?.column ?? 1) - 1 + width / 2) / SCENE_TEXT_GRID_COLUMNS),
      y: selected ? slidePercent(45 + ((position?.row ?? 1) - 1) * 7) : primaryTarget === 'titleStyle' ? 15 : 30,
      width: slidePercent(100 * width / SCENE_TEXT_GRID_COLUMNS, 2),
    };
    const next = { ...measured, [key]: value };
    if (selected) edit(current => placeSlideTextBox(current, selected.key, next), `layout-${selected.key}`);
    else edit(current => placePrimaryText(current, primaryTarget, next), `${primaryTarget}-placement`);
  };
  const restoreAutomatic = () => {
    if (timerSelected) edit(current => placeSceneTimer(current), 'timer-placement');
    else if (selected) edit(current => placeSlideTextBox(current, selected.key, undefined), `layout-${selected.key}`);
    else edit(current => placePrimaryText(current, primaryTarget), `${primaryTarget}-placement`);
  };
  const arrange = (count: number) => edit(current => {
    let index = 0;
    return setSceneTextBoxes(current, sceneTextBoxes(current).map(box => {
      if (box.placement) return box;
      const at = index++;
      const slot = at % count;
      const width = Math.floor((slot + 1) * SCENE_TEXT_GRID_COLUMNS / count) - Math.floor(slot * SCENE_TEXT_GRID_COLUMNS / count);
      return { ...box, layout: { width, rotation: box.layout?.rotation, ...(slot === 0 && at > 0 ? { newRow: true } : {}) } };
    }));
  }, 'text-box-columns');
  const typography = { font: undefined, scale: undefined, color: undefined, bold: undefined, italic: undefined, underline: undefined, strike: undefined };
  const hasTypography = Object.keys(typography).some(key => format[key as keyof typeof typography] !== undefined);
  const add = (preset: Preset) => {
    const text = { blank: '', heading: t('heading'), instructions: t('instructionsText'), points: '' };
    const sizes = { blank: 'body', heading: 'heading', instructions: 'body', points: 'small' } as const;
    const key = uniqueKey('text', boxes.map(box => box.key));
    edit(current => setSceneTextBoxes(current, [...boxes, { key, text: text[preset], size: sizes[preset], ...(preset === 'points' ? { source: 'places' as const } : {}) }]), 'textBoxes');
    onSelect(`box:${key}`);
  };
  const moreOpen = more || contentTarget.startsWith('box:') || contentTarget === 'timer';
  return <div className="canvas-text-controls">
    {timerSelected && <label>{lookText('timerStyle')}<Dropdown label={lookText('timerStyle')} value={sceneTimerStyle(stage) ?? ''}
      options={[{ value: '', label: lookText('timerInherited') },
        ...TIMER_STYLES.map(value => ({ value, label: lookText(TIMER_STYLE_LABELS[value]) }))]}
      onChange={value => edit(current => {
        const next = { ...current };
        const style = TimerStyleSchema.safeParse(value).data;
        if (style) next['sharedTimerStyle'] = style;
        else delete next['sharedTimerStyle'];
        return next;
      }, 'shared-timer-style')} /></label>}
    {!timerSelected && (selected || primaryField === 'title' || stage.kind !== 'minigame') && <label>{textLabel}<textarea key={target} data-placeholders="" rows={selected ? 2 : 3}
      maxLength={primaryField === 'title' ? MAX_SCENE_TITLE_LENGTH : MAX_SCENE_TEXT_LENGTH} value={textValue} disabled={readOnly}
      readOnly={selected?.source === 'places'} onChange={event => editText(event.currentTarget.value, event.currentTarget.selectionEnd)} />
      {/* A quiz question: how long it is against what reads well on the screen. */}
      {!selected && primaryField === 'prompt' && stage.kind === 'collect' && (stage['input'] as { kind?: string } | undefined)?.kind === 'choice'
        && <LengthCounter value={textValue} soft={SOFT_QUESTION_LENGTH} />}</label>}
    {!readOnly && selected && <>
      <div className="canvas-text-tools canvas-text-order">
        <button type="button" className="small-button" disabled={index <= 0} onClick={() => move(-1)}>{t('up')}</button>
        <button type="button" className="small-button" disabled={index >= boxes.length - 1} onClick={() => move(1)}>{t('down')}</button>
        <button type="button" className="small-button danger-outline" onClick={() => setRemoving(selected.key)}>{t('remove')}</button>
      </div>
      {removing === selected.key && <ConfirmDialog title={t('removeTitle')} text={t('removeText')} confirm={t('remove')}
        onConfirm={() => {
          setRemoving(undefined);
          edit(current => setSceneTextBoxes(current, sceneTextBoxes(current).filter(box => box.key !== selected.key)), 'textBoxes');
          onSelect('promptStyle');
        }} onCancel={() => setRemoving(undefined)} />}
    </>}
    {/* The layout tools (board SceneCanvas): text boxes, where a box sits and how its text is set. Closed until asked for,
        or until a box or the timer is picked on the canvas; it stays as you left it. */}
    {!readOnly && <details className="canvas-more" open={moreOpen} onToggle={event => { const open = event.currentTarget.open; if (open !== moreOpen) setMore(open); }}>
      <summary><span><strong>{t('moreTitle')}</strong><small>{t('moreSub')}</small></span></summary>
      <div className="canvas-more-body">
    {!readOnly && <div className="canvas-text-tools">
      <Dropdown label={t('add')} placeholder={`+ ${t('add')}`} value="" onChange={value => add(value as Preset)}
        options={presets.map(value => ({ value, label: t(value) }))} disabled={boxes.length >= MAX_SCENE_TEXT_BOXES} />
      {!timerSelected && <button type="button" className="small-button" aria-expanded={formatting} onClick={() => setFormatting(!formatting)}>{t('format')}</button>}
      {canvasActions && <button type="button" className="small-button" disabled={resetSceneLayout(stage) === stage} onClick={() => canvasActions.reset()}>
        <Icon name="rotate-ccw" size={14} />{tools('resetLayout')}</button>}
    </div>}
    {!readOnly && (targets.length > 1 || formatting) && <label>{t('edit')}<Dropdown label={t('edit')} value={contentTarget} onChange={value => onSelect(value as SceneContentTarget)} options={targets} /></label>}
      {!readOnly && <div className="slide-position-values">
        <label>{t('horizontalPosition')}<NumberSetting live key={contentTarget} value={placement?.x} min={0} max={100} step={0.1}
          placeholder={t('auto')} onChange={value => setPlacement('x', value)} /></label>
        <label>{t('verticalPosition')}<NumberSetting live key={contentTarget} value={placement?.y} min={0} max={100} step={0.1}
          placeholder={t('auto')} onChange={value => setPlacement('y', value)} /></label>
        <label>{t(timerSelected ? 'timerWidth' : 'preciseWidth')}<NumberSetting live key={contentTarget} value={placement?.width} min={2} max={100} step={0.1}
          placeholder={t('auto')} onChange={value => setPlacement('width', value)} /></label>
        <label>{t('rotation')}<NumberSetting live key={contentTarget} value={selected?.layout?.rotation ?? (timerSelected ? timerPosition?.rotation : primaryPlacement?.rotation)} min={-180} max={180} placeholder="0"
          onChange={value => setPlacement('rotation', value)} /></label>
      </div>}
      {!readOnly && placement && <button type="button" className="small-button" onClick={restoreAutomatic}>{t('automaticLayout')}</button>}
    {!readOnly && !timerSelected && formatting && <div className="canvas-text-tools canvas-text-format" role="group" aria-label={t('format')}>
      {placed.length > 1 && <Dropdown className="canvas-layout-wide" label={t(placed.length === boxes.length ? 'arrange' : 'arrangeAutomatic')} placeholder={t(placed.length === boxes.length ? 'arrange' : 'arrangeAutomatic')} value="" onChange={value => arrange(Number(value))}
        options={Array.from({ length: MAX_SCENE_TEXT_BOXES }, (_, index) => ({ value: String(index + 1), label: t('columns', { count: index + 1 }) }))} />}
      {selected && position && <>
        <label>{t('row')}<Dropdown value={String(position.row)} onChange={value =>
          edit(current => positionTextBox(current, selected.key, { width, column: position.column, row: Number(value) }), `layout-${selected.key}`)
        } options={Array.from({ length: lastTextBoxRow(placed, selected.key) }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))} /></label>
        <label>{t('width')}<Dropdown value={String(width)} onChange={value => {
          const next = Number(value);
          const start = selected.layout?.startColumn;
          setLayout({ width: next, startColumn: start && start + next - 1 <= SCENE_TEXT_GRID_COLUMNS ? start : undefined });
        }} options={layoutOptions.map(count => ({ value: String(count), label: count === 12 ? t('full') : count === 6 ? t('half')
          : count === 4 ? t('third') : count === 3 ? t('quarter') : t('units', { count }) }))} /></label>
        <label>{t('startColumn')}<Dropdown value={String(selected.layout?.startColumn ?? '')} onChange={value => setLayout({ startColumn: value ? Number(value) : undefined })}
          options={[{ value: '', label: t('auto') }, ...Array.from({ length: SCENE_TEXT_GRID_COLUMNS - width + 1 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))]} /></label>
        <label className="canvas-layout-wide choice"><input type="checkbox" checked={selected.layout?.newRow ?? false}
          onChange={event => setLayout({ newRow: event.currentTarget.checked })} />{t('newRow')}</label>
      </>}
      {placed.length > 1 && <label className="canvas-layout-wide choice"><input type="checkbox" checked={stage['textBoxPhoneColumns'] === true}
        onChange={event => {
          const checked = event.currentTarget.checked;
          edit(current => {
            const next = { ...current };
            if (checked) next['textBoxPhoneColumns'] = true;
            else delete next['textBoxPhoneColumns'];
            return next;
          }, 'text-box-phone-layout');
        }} />{t('phoneColumns')}</label>}
      <label>{t('align')}<Dropdown value={format.align ?? 'center'} onChange={value => onFormat({ align: value as SceneTextStyle['align'] })}
        options={SCENE_TEXT_ALIGNMENTS.map(value => ({ value, label: t(value) }))} /></label>
      <label>{t('vertical')}<Dropdown value={format.verticalAlign ?? 'top'} onChange={value => onFormat({ verticalAlign: value as SceneTextStyle['verticalAlign'] })}
        options={SCENE_TEXT_VERTICAL_ALIGNMENTS.map(value => ({ value, label: t(value) }))} /></label>
      <label>{t('size')}<Dropdown value={format.size ?? defaultSize} onChange={value => onFormat({ size: value as SceneTextStyle['size'] })}
        options={SCENE_TEXT_SIZES.map(value => ({ value, label: t(value) }))} /></label>
      <label>{t('lines')}<NumberSetting key={target} value={format.lines} min={1} max={MAX_SCENE_TEXT_LINES} placeholder={t('auto')} onChange={lines => onFormat({ lines })} /></label>
      <label>{t('wrap')}<Dropdown value={format.wrap ?? 'break-word'} onChange={value => onFormat({ wrap: value as SceneTextStyle['wrap'] })}
        options={SCENE_TEXT_WRAPS.map(value => ({ value, label: t(value) }))} /></label>
      <label>{t('overflow')}<Dropdown value={format.overflow ?? 'visible'} onChange={value => onFormat({ overflow: value as SceneTextStyle['overflow'] })}
        options={SCENE_TEXT_OVERFLOWS.map(value => ({ value, label: t(value) }))} /></label>
      {hasTypography && <button type="button" className="small-button canvas-layout-wide" onClick={() => onFormat(typography)}>{t('resetBoxType')}</button>}
    </div>}
      </div>
    </details>}
  </div>;
}

const characterToggles = ['bold', 'italic', 'underline', 'strike'] as const;
export function CharacterFlags({ format, onFormat, compact, keys = characterToggles }: {
  format: SceneCharacterStyle; onFormat: (patch: SceneCharacterStyle) => void; compact?: boolean; keys?: readonly (typeof characterToggles)[number][];
}) {
  const t = useTexts('scene-text-boxes');
  return keys.map(key => {
    const pressed = format[key] ?? key === 'bold';
    return <button type="button" className="small-button" key={key} aria-pressed={pressed}
      aria-label={compact ? t(key) : undefined} title={compact ? t(key) : undefined}
      onClick={() => onFormat({ [key]: !pressed })}>
      {compact ? <span aria-hidden="true" className={`character-icon character-${key}`}>{({ bold: 'B', italic: 'I', underline: 'U', strike: 'S' })[key]}</span> : t(key)}
    </button>;
  });
}

function withinSelectionTools(tools: HTMLElement | null, target: Node | null) {
  if (!tools || !target) return false;
  if (tools.contains(target)) return true;
  // The font list opens outside the toolbar (in a portal), like the colour picker.
  if (target instanceof Element && target.closest('.ed-dropdown-list')) return true;
  const popover = tools.querySelector('.color-trigger')?.getAttribute('aria-controls');
  return Boolean(popover && document.getElementById(popover)?.contains(target));
}

interface TextSelection { start: number; end: number; x: number; top: number; bottom: number }

export function CanvasText({ value, label, onChange, onMarks, onFocus, readOnly, format, main, title, answer, fit }: {
  value: string; label: string; onChange: (value: string, caret: number) => void;
  onMarks?: ((marks: SceneTextMark[]) => void) | undefined; onFocus?: () => void;
  readOnly: boolean; format?: SceneTextStyle | undefined; main?: boolean; title?: boolean; answer?: boolean;
  /** Fit the text to its box as the room does (presentation/fit-text.ts): `line` for the question and answers, `wrap` for a box with a set height. */
  fit?: 'line' | 'wrap' | undefined;
}) {
  const t = useTexts('scene-text-boxes');
  const field = useRef<HTMLTextAreaElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const [inset, setInset] = useState(0);
  const [more, setMore] = useState(false);
  const fonts = useTexts('editor-look');
  const canvasTools = useTexts('scene-canvas-tools');
  const tools = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<TextSelection>();
  const [focused, setFocused] = useState(false);
  const [textMenu, setTextMenu] = useState<{ x: number; y: number }>();
  const fieldNames = useContext(PlaceholderFieldsContext);
  const showingTools = Boolean(selection);
  useEffect(() => {
    if (!showingTools) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (target !== field.current && !withinSelectionTools(tools.current, target)) dismiss();
    };
    const dismiss = () => { setSelection(undefined); setMore(false); };
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', dismiss);
    const canvas = field.current?.closest('.scene-stage');
    canvas?.addEventListener('scroll', dismiss);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('resize', dismiss);
      canvas?.removeEventListener('scroll', dismiss);
    };
  }, [showingTools]);

  const { className: typography, style } = sceneTextProps(format, title ? 'heading' : 'body');
  const marks = format?.marks ?? [];
  const useFixedHeight = Boolean(format?.lines);
  const vertical = useFixedHeight ? format?.verticalAlign : undefined;
  useLayoutEffect(() => {
    const element = field.current;
    const shadow = mirror.current;
    if (!element || !shadow || vertical === undefined || vertical === 'top') return;
    const align = () => {
      shadow.style.inlineSize = `${element.clientWidth}px`;
      const available = Math.max(0, element.clientHeight - shadow.offsetHeight);
      setInset(vertical === 'middle' ? available / 2 : available);
    };
    const watch = new ResizeObserver(align);
    align();
    watch.observe(shadow);
    watch.observe(element);
    return () => watch.disconnect();
  }, [vertical, value]);
  const offset = vertical && vertical !== 'top' ? inset : 0;
  // Placeholders show in their own colour: the formatted copy stays over the text while it is written (only without
  // marks, whose sizes and fonts the plain text field cannot follow), with the field's own letters see-through.
  const tokens = Boolean(value.includes('{') && placeholderRanges(value, fieldNames).length);
  const live = tokens && focused && !readOnly && !selection && !marks.length;
  const showReading = Boolean(value && (selection || marks.length || tokens || format?.lines || format?.wrap || format?.overflow));
  const captureSelection = (element: HTMLTextAreaElement) => {
    const { selectionStart: start, selectionEnd: end } = element;
    if (!onMarks || readOnly || start === end || document.activeElement !== element) {
      setSelection(undefined);
      setMore(false);
      return;
    }
    const shadow = mirror.current;
    const rect = element.getBoundingClientRect();
    if (shadow) shadow.style.inlineSize = `${element.clientWidth}px`;
    const text = shadow?.firstChild;
    const range = text?.nodeType === Node.TEXT_NODE ? document.createRange() : undefined;
    if (range && text) {
      const length = text.textContent?.length ?? 0;
      range.setStart(text, Math.min(start, length));
      range.setEnd(text, Math.min(end, length));
    }
    const line = range?.getBoundingClientRect();
    const x = line ? (line.left + line.right) / 2 - element.scrollLeft : rect.left + rect.width / 2;
    const dy = offset - element.scrollTop;
    setSelection({ start, end, x, top: Math.max(rect.top, (line?.top ?? rect.top) + dy), bottom: Math.min(rect.bottom, (line?.bottom ?? rect.bottom) + dy) });
  };
  const shortcut = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (answer && event.key === 'Enter') { event.preventDefault(); return; }
    if (!selection) return;
    const command = event.key.toLowerCase();
    if (event.key === 'Escape') { event.stopPropagation(); setSelection(undefined); setMore(false); }
    else if (event.altKey && event.key === 'F10') { event.preventDefault(); tools.current?.querySelector('button')?.focus(); }
    else if ((event.ctrlKey || event.metaKey) && ['b', 'i', 'u'].includes(command)) {
      event.preventDefault();
      const key = command === 'b' ? 'bold' : command === 'i' ? 'italic' : 'underline';
      onMarks?.(formatSelection(marks, selection, { [key]: !(selectedStyle[key] ?? key === 'bold') }));
    }
  };
  const firstMark = selection && marks.find(mark => mark.start <= selection.start && mark.end > selection.start);
  const selectedStyle = { ...format, ...firstMark };
  const portal = field.current?.closest('.editor');
  // About the toolbar's width (one row), to keep it on the screen.
  const width = Math.min(420, window.innerWidth - 16);
  const left = selection && Math.max(8, Math.min(selection.x - width / 2, window.innerWidth - width - 8));
  // Put the toolbar above the highlight when there is room and flip below near the top.
  const above = selection && selection.top >= (more ? 145 : 76);
  const toolbarPosition = selection && (above
    ? { bottom: window.innerHeight - selection.top + 8, maxHeight: selection.top - 16 }
    : { top: selection.bottom + 8, maxHeight: window.innerHeight - selection.bottom - 16 });
  const formatSelected = (patch: SceneCharacterStyle | null) => {
    if (selection) onMarks?.(formatSelection(marks, selection, patch));
  };
  return <div className={`canvas-text-box scene-text-mirror ${typography}${answer ? ' canvas-answer-text' : ''}${main ? ' canvas-main-text' : ''}`} data-text={value || label}
    data-fixed={useFixedHeight || undefined} data-reading={showReading && (!focused || readOnly || live) || undefined} data-live={live || undefined} data-fit-text={fit} style={style}>
    <div ref={mirror} className={`${typography} canvas-text-anchor`} aria-hidden="true">{value}<span>{'\u200b'}</span></div>
    {showReading && <div className={`${typography} canvas-text-reading`} aria-hidden="true">
      <SceneTextContent text={value} format={format} selection={selection} />
    </div>}
    <textarea ref={field} className={`${typography} ${main ? 'canvas-prompt' : title ? 'tv-banner canvas-title' : 'canvas-extra-text'}`} rows={1}
      data-placeholders="" aria-label={label} placeholder={label} value={value} readOnly={readOnly} maxLength={answer ? MAX_ANSWER_LABEL_LENGTH : title ? MAX_SCENE_TITLE_LENGTH : MAX_SCENE_TEXT_LENGTH}
      wrap={format?.wrap === 'none' ? 'off' : 'soft'} style={offset ? { paddingBlockStart: offset } : undefined}
      onFocus={() => { setFocused(true); onFocus?.(); }} onBlur={() => setFocused(false)}
      onKeyDown={shortcut} onSelect={event => captureSelection(event.currentTarget)}
      onPointerUp={event => { if (event.button === 0) captureSelection(event.currentTarget); }}
      onContextMenu={event => {
        if (readOnly) return;
        // No words selected: paste, or put in a placeholder at the cursor.
        if (event.currentTarget.selectionStart === event.currentTarget.selectionEnd) { event.preventDefault(); setTextMenu({ x: event.clientX, y: event.clientY }); return; }
        if (!onMarks) return;
        event.preventDefault();
        captureSelection(event.currentTarget);
        tools.current?.querySelector('button')?.focus();
      }}
      onChange={event => { setSelection(undefined); setMore(false); onChange(answer ? event.target.value.replace(/[\r\n]/g, ' ') : event.target.value, event.target.selectionEnd); }} />
    {textMenu && <ContextMenu label={t('textMenu')} at={textMenu} returnFocus={field.current} onClose={() => setTextMenu(undefined)} actions={[
      { label: t('paste'), icon: 'clipboard-paste', onSelect: () => { const target = field.current; void navigator.clipboard?.readText().then(text => {
        if (!target || !text) return; target.focus(); target.setRangeText(answer ? text.replace(/[\r\n]/g, ' ') : text, target.selectionStart, target.selectionEnd, 'end');
        target.dispatchEvent(new Event('input', { bubbles: true })); }).catch(() => undefined); } },
      ...placeholderActions(field.current).map((action, index) => index === 0 ? { ...action, separated: true } : action)]} />}
    {selection && portal && createPortal(<div ref={tools} className="canvas-object-toolbar canvas-selection-tools" role="group"
      aria-label={t('selection')} style={{ left, ...toolbarPosition }}
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.stopPropagation(); field.current?.focus(); setSelection(undefined); setMore(false);
      }}
      onBlur={event => {
        if (!event.relatedTarget || event.relatedTarget === field.current || withinSelectionTools(event.currentTarget, event.relatedTarget)) return;
        setSelection(undefined); setMore(false);
      }}>
      {/* The same tools, in the same look, as the toolbar over a whole text (canvas-toolbar.tsx), for the selected words. */}
      <Dropdown className="canvas-tool-font" label={t('font')} title={t('font')} value={selectedStyle.font ?? ''}
        onChange={value => formatSelected({ font: (value || undefined) as SceneCharacterStyle['font'] })}
        options={[{ value: '', label: t('followTheme') }, ...SCENE_TEXT_FONTS.map(value => ({ value, label: fonts(fontNames[value]) }))]} />
      <span className="canvas-tool-group" role="group" aria-label={t('scale')}>
        <button type="button" aria-label={canvasTools('smaller')} disabled={(selectedStyle.scale ?? 100) <= 50}
          onClick={() => formatSelected({ scale: Math.max(50, (selectedStyle.scale ?? 100) - 10) })}><Icon name="minus" size={14} /></button>
        <output aria-live="polite">{selectedStyle.scale ?? 100}%</output>
        <button type="button" aria-label={canvasTools('larger')} disabled={(selectedStyle.scale ?? 100) >= 200}
          onClick={() => formatSelected({ scale: Math.min(200, (selectedStyle.scale ?? 100) + 10) })}><Icon name="plus" size={14} /></button>
      </span>
      <span className="canvas-tool-group"><CharacterFlags compact format={selectedStyle} onFormat={formatSelected} /></span>
      <ColorPicker className="canvas-selection-color" opaque label={t('color')} title={t('color')}
        value={selectedStyle.color ?? (field.current && getComputedStyle(field.current).getPropertyValue('--r-text').trim().slice(0, 7) || '#ffffff')}
        onChange={color => formatSelected({ color })}>
        <span className="visually-hidden">{t('color')}</span>
        <span className="canvas-color-letter" aria-hidden="true" style={{ borderColor: selectedStyle.color ?? 'currentColor' }}>A</span>
      </ColorPicker>
      <button type="button" aria-label={t('more')} title={t('more')} aria-expanded={more} onClick={() => setMore(!more)}><Icon name="ellipsis" size={16} /></button>
      {more && <div className="canvas-tool-more">
        <span className="canvas-tool-wide">
          {selectedStyle.color && <button type="button" onClick={() => formatSelected({ color: undefined })}>{t('themeColor')}</button>}
          <button type="button" onClick={() => formatSelected(null)}>{t('reset')}</button>
        </span>
      </div>}
    </div>, portal)}
  </div>;
}
