import { contrast, PAPER_PRESETS, paperTone, resolveTheme, TIMER_STYLES, THEME_PRESETS, withPaperTone, type FullTheme, type PaperTone, type Theme } from '@party/contracts';
import { fontLabel } from './font-fields.js';
import { FontsSection } from './fonts-section.js';
import type { TextType } from '@party/contracts';
import { fontCssFamily } from '../../presentation/theme-fonts.js';
import { defaultTimerColors, themeStyle } from '../../presentation/look.js';
import { mapColours } from '../../presentation/map-colours.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { PaperToneSwitch } from '../../ui/paper-tone.js';
import '../../ui/game-slider.css';
import { Section } from '../controls/section.js';
import { Swatches } from '../controls/swatches.js';
import { ColorPicker } from '../../ui/color-picker.js';
import { useRef, useState } from 'react';
import { TimerPreview } from './timer-preview.js';
import { TimerGraphic, timerShowsNumbers } from '../../room/stage-timer.js';
import { hasText, translate, type TextKeyOf } from '../../i18n/texts.js';
import { TIMER_STYLE_LABELS } from './timer-styles.js';
const t = (key: TextKeyOf<'editor-look'>, values?: Record<string, string | number>) => translate('editor-look', key, values);
/** A style's name in the editor's language (an unknown preset keeps its own name). */
const styleName = (key: string) => hasText('editor-look', `s.${key}`) ? t(`s.${key}` as TextKeyOf<'editor-look'>) : THEME_PRESETS[key]?.name ?? key;
import { ExportPalette, ImportPalette } from './palette-dialog.js';
import { NewStyleDialog, sameLook, useSavedStyles } from './saved-styles.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import { Icon } from '../controls/icons.js';
import type { SavedStyle } from '@party/contracts';

/** The card of a style: its backgrounds, title font, answer colours and button colour. */
/** The built-in styles in small groups, so the list stays short; a style not listed here lands in Everyday. */
const STYLE_GROUPS = { everyday: ['paper', 'paper-night', 'studio', 'party', 'clean', 'elegant', 'pub', 'kids'], bold: ['neon', 'retro', 'terminal'], space: ['space', 'mars', 'saturn', 'neptune', 'ocean'], occasions: ['christmas', 'birthday'], brands: ['mbou'] } as const;
type StyleGroup = 'yours' | keyof typeof STYLE_GROUPS;
const GROUP_NAMES = { yours: 'gYours', everyday: 'gEveryday', bold: 'gBold', space: 'gSpace', occasions: 'gOccasions', brands: 'gBrands' } as const satisfies Record<StyleGroup, TextKeyOf<'editor-look'>>;
const groupOf = (preset: string): keyof typeof STYLE_GROUPS => (Object.keys(STYLE_GROUPS) as (keyof typeof STYLE_GROUPS)[]).find(group => (STYLE_GROUPS[group] as readonly string[]).includes(preset)) ?? 'everyday';
/** Paper is in the list once: its card has the switch between light and dark. */
const presetsIn = (group: keyof typeof STYLE_GROUPS) => Object.keys(THEME_PRESETS).filter(key => key !== PAPER_PRESETS.dark && groupOf(key) === group);

function StyleCard({ name, theme, on, onClick }: { name: string; theme: FullTheme; on: boolean; onClick: () => void }) {
  // Board LookDesktop: the look as a small picture (“Aa” in its title font over four answer colours), the name under it.
  return <button type="button" className={`preset-card${on ? ' on' : ''}`} aria-pressed={on} onClick={onClick}>
    <span className="preset-art" aria-hidden="true" style={{ background: `linear-gradient(160deg, ${theme.colors.background}, ${theme.colors.background2})` }}>
      <b style={{ color: theme.colors.text, fontFamily: fontCssFamily(theme.headingFont) }}>Aa</b>
      <span className="preset-bars">{theme.colors.answers.slice(0, 4).map((color, index) => <i key={`${color}${index}`} style={{ background: color }} />)}</span></span>
    <span className="preset-name"><strong>{name}</strong>{on && <em className="style-in-use" aria-hidden="true">{t('styleInUse')}</em>}</span>
  </button>;
}

type Colors = FullTheme['colors'];
type ColorName = Exclude<keyof Colors, 'answers'>;
const COLOR_LABELS = { background: 'cBackground', background2: 'cBackground2', surface: 'cSurface', text: 'cText', muted: 'cMuted', accent: 'cAccent', accentText: 'cAccentText', success: 'cSuccess', danger: 'cDanger', answerText: 'cAnswerText' } as const satisfies Record<ColorName, TextKeyOf<'editor-look'>>;
const BACKGROUND_KEYS = { glow: 'bGlow', gradient: 'bGradient', solid: 'bSolid', dots: 'bDots', stripes: 'bStripes', grid: 'bGrid' } as const;
const TILE_KEYS = { filled: 'tFilled', flat: 'tFlat', outline: 'tOutline', glass: 'tGlass' } as const;

// The marks before each answer: what they are, their shape and place, and what party choices use.
const markChoices = () => [
  { key: 'markers', label: t('marks'), options: { letters: 'A B C', numbers: '1 2 3', shapes: '★ ● ▲', custom: t('markOwn'), none: t('markNone') } },
  { key: 'markerShape', label: t('markShape'), options: { circle: t('circle'), square: t('square'), rounded: t('roundedSquare'), plain: t('plain') } },
  { key: 'markerPlace', label: t('markPlace'), options: { start: t('before'), end: t('after'), top: t('above') } },
  { key: 'routeMarkers', label: t('onChoices'), options: { arrows: t('arrows'), answers: t('sameMarks') } },
] as const;

/** The author's own marks: typed with spaces between them (emoji, letters, short words), up to 8 of up to 12 characters. */
function CustomMarks({ marks, onChange }: { marks: string[]; onChange: (marks: string[]) => void }) {
  const [text, setText] = useState(marks.join(' '));
  // At most 12 characters each, cut between whole characters (never half an emoji).
  const cut = (mark: string) => Array.from(mark).reduce((kept, char) => (kept + char).length <= 12 ? kept + char : kept, '');
  const parse = (value: string) => value.split(/[\s,]+/).filter(Boolean).map(cut).filter(Boolean).slice(0, 8);
  return <label className="custom-marks-field">{t('yourMarks')}<input value={text} maxLength={120} placeholder="🎄 🎁 ⭐ 🔔" onChange={event => { setText(event.target.value); onChange(parse(event.target.value)); }} />
    <span className="hint">{t('yourMarksHint')}</span></label>;
}

/** Readability problems with the current colours, in plain language. */
export function contrastWarnings(theme: FullTheme): string[] {
  const c = theme.colors; const warnings: string[] = [];
  const check = (front: string, back: string, what: string) => { const ratio = contrast(front, back); if (ratio < 4.5) warnings.push(t('hardToRead', { what, ratio: ratio.toFixed(1) })); };
  check(c.text, c.background, t('onBackground')); check(c.text, c.surface, t('onCards')); check(c.muted, c.background, t('quietOnBackground'));
  check(c.accentText, c.accent, t('onButtons'));
  c.answers.forEach((answer, index) => check(c.answerText, answer, t('onAnswer', { letter: String.fromCharCode(65 + index) })));
  return warnings;
}

/** Colours, fonts, shapes and backgrounds. Every change is a block of choices, never code. */
/** `noAnswers`: for a screen without answers (the site's join screen): no answer colours, tiles or marks. */
export function ThemePanel({ theme, below, title = '', onChange, noAnswers = false, applyTypes, onTextKind }: { theme: Theme | undefined; below: (Theme | undefined)[]; title?: string; onChange: (theme: Theme | undefined) => void; noAnswers?: boolean;
  /** The whole game's look: Use on every slide for the text types. */ applyTypes?: React.ReactNode;
  /** The kind of text whose card is open in Fonts, for the preview to mark (null: none). */ onTextKind?: (kind: TextType | null) => void }) {
  const [palette, setPalette] = useState<'import' | 'export' | null>(null);
  const layer = theme ?? {}; const full = resolveTheme(...below, theme);
  const timerDefaults = defaultTimerColors(full.colors);
  const saved = useSavedStyles();
  // The style this look is exactly (nothing changed yet): a built-in one, or a saved one.
  const keys = Object.entries(layer).filter(([, value]) => value !== undefined).map(([key]) => key);
  const current: { key: string; name: string; own: SavedStyle | null } | null =
    keys.length === 1 && layer.preset && THEME_PRESETS[layer.preset] ? { key: `preset:${layer.preset}`, name: styleName(layer.preset), own: null }
      : (() => { const own = theme && saved.styles.find(style => sameLook(style.theme, layer)); return own ? { key: `saved:${own.id}`, name: own.name, own } : null; })();
  // Paper (page 62): which of its two sets of colours this look has (null: another style, or a colour was changed by hand),
  // and whether the rest is Paper too. A new game holds Paper's values instead of its name, so nothing else says so.
  const tone = paperTone(theme); const onPaper = tone !== null && sameLook(full, THEME_PRESETS[PAPER_PRESETS[tone]]!.theme);
  // Changing it is choosing the other half of the style: it never makes or updates a style of yours.
  const chooseTone = (next: PaperTone) => { if (theme) chooseStyle(withPaperTone(theme, next)); };
  // What a change to that style does, once asked: also update a saved style (its id), or only change this look (null).
  const [decision, setDecision] = useState<{ key: string; styleId: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState(false);
  const [removing, setRemoving] = useState<SavedStyle | null>(null);
  const [savedName, setSavedName] = useState(''); const [forked, setForked] = useState('');
  // The group shown: the one picked, else the one holding this look's style (your own styles when it is yours).
  const [group, setGroup] = useState<StyleGroup | null>(null);
  const currentGroup: StyleGroup | null = current?.own ? 'yours' : layer.preset && THEME_PRESETS[layer.preset] ? groupOf(layer.preset) : null;
  const shownGroup: StyleGroup = group ?? (current?.own ? 'yours' : layer.preset && THEME_PRESETS[layer.preset] ? groupOf(layer.preset) : saved.styles.length ? 'yours' : 'everyday');
  // A change to a built-in style while it becomes a new style of yours: the newest look, applied once it exists.
  const forking = useRef<Theme | null>(null);
  const apply = (next: Theme) => {
    if (forking.current) { forking.current = next; return; }
    if (!current) { onChange(next); return; }
    // Built-in styles are never changed: the first change makes a new style of yours (“My Neon night”), and the
    // look follows it. If saving fails (the list is full), this look still changes and the error shows.
    if (!current.own && decision?.key !== current.key) {
      forking.current = next; const base = t('styleCopyName', { name: current.name }).slice(0, 56);
      const taken = new Set(saved.styles.map(style => style.name));
      let name = base; for (let number = 2; taken.has(name); number++) name = `${base} ${number}`;
      void createFrom(name, next).then(id => {
        const look = forking.current ?? next; forking.current = null; onChange(look);
        if (id) { setForked(name); if (look !== next) void saved.save({ id, name, theme: look }, true); }
        else setDecision({ key: current.key, styleId: null });
      });
      return;
    }
    if (decision?.key === current.key) {
      onChange(next);
      if (decision.styleId && current.own) { void saved.save({ id: current.own.id, name: current.own.name, theme: next }, true); setDecision({ key: `saved:${current.own.id}`, styleId: current.own.id }); }
      return;
    }
    // Your own style: the change updates it right away (games that use it keep their own copy of the look).
    onChange(next);
    if (current.own) { void saved.save({ id: current.own.id, name: current.own.name, theme: next }, true); setDecision({ key: `saved:${current.own.id}`, styleId: current.own.id }); }
  };
  const set = (patch: Partial<Theme>) => apply({ ...layer, ...patch });
  const setColor = (name: keyof Colors, value: string | string[]) => set({ colors: { ...(layer.colors ?? {}), [name]: value } });
  // Picking a style starts afresh: its first change asks again.
  const chooseStyle = (next: Theme | undefined) => { setDecision(null); setSavedName(''); setForked(''); onChange(next); };
  const createFrom = async (name: string, look: Theme) => {
    setBusy(true);
    const id = await saved.create(name, look);
    setBusy(false);
    if (!id) return null;
    setDecision({ key: `saved:${id}`, styleId: id }); setSavedName(name); setGroup('yours');
    return id;
  };
  const answers = full.colors.answers;
  // Every colour of this look, offered in the colour picker for reuse.
  const lookColors = [...answers, ...(Object.keys(COLOR_LABELS) as ColorName[]).map(name => full.colors[name])];
  const warnings = contrastWarnings(full);
  // Small named groups (K4): only the style starts open; each group shows what is set when closed, and stays as it was left.
  const presetName = current?.name ?? (onPaper ? styleName(PAPER_PRESETS[tone]) : undefined) ?? (layer.preset && THEME_PRESETS[layer.preset] ? styleName(layer.preset) : t('yourOwn'));
  const fonts = fontCssFamily(full.headingFont) === fontCssFamily(full.font) ? fontLabel(full.font) : t('fontsTitles', { font: fontLabel(full.font), titles: fontLabel(full.headingFont) });
  const markName = { letters: 'A B C', numbers: '1 2 3', shapes: t('markShapes'), custom: t('markOwn'), none: t('markNone') }[full.markers];
  return <div className="look-panel">
    {tone && <div className="paper-tone"><PaperToneSwitch label value={tone} onChange={chooseTone} /></div>}
    {/* Above the groups, so it shows whichever part of the look is open. */}
    {savedName && <p role="status" className="hint style-saved-note">{forked === savedName ? t('styleForked', { name: savedName }) : t('styleSaved', { name: savedName })}</p>}
    <Section title={t('style')} memory="look:style" open summary={presetName}>
      {/* Every group under the other (board LookDesktop): your own styles first, then the built-in ones by kind. */}
      <p className="hint style-intro">{t('styleHint')}</p>
      <p className="style-current visually-hidden">{t('styleInUse')}: <strong>{presetName}</strong></p>
      {(['yours', ...Object.keys(STYLE_GROUPS)] as StyleGroup[]).map(key => <div key={key} className="style-group" role="group" aria-label={t(GROUP_NAMES[key])} data-current={key === currentGroup || undefined}
        ref={key === shownGroup && group ? node => node?.scrollIntoView({ block: 'nearest' }) : undefined}>
        <h3 className="style-group-name">{t(GROUP_NAMES[key])}</h3>
        {key === 'yours' ? <div className="preset-grid">
          {saved.styles.map(style => <div key={style.id} className="saved-style">
            <StyleCard name={style.name} theme={resolveTheme(...below, style.theme)} on={current?.own?.id === style.id} onClick={() => chooseStyle(style.theme)} />
            <button type="button" className="small-button icon-only danger-icon" aria-label={t('styleRemoveLabel', { name: style.name })} title={t('styleRemoveLabel', { name: style.name })}
              onClick={() => setRemoving(style)}><Icon name="trash-2" size={16} /></button>
          </div>)}
          {/* Saving this look as a new style: a tile like the styles, with a dashed edge. */}
          <button type="button" className="preset-card new-style-card" aria-label={t('styleSaveNew')} title={t('styleSaveNew')} onClick={() => setNaming(true)}><Icon name="plus" size={22} /><span>{t('newStyle')}</span></button>
        </div>
        : <div className="preset-grid">{presetsIn(key).map(preset => preset === PAPER_PRESETS.light
          ? <div key={preset} className="paper-style">
            <StyleCard name={styleName(preset)} theme={THEME_PRESETS[PAPER_PRESETS[tone ?? 'dark']]!.theme} on={onPaper} onClick={() => { if (!onPaper) chooseStyle({ preset: PAPER_PRESETS[tone ?? 'dark'] }); }} />
            <PaperToneSwitch value={tone ?? 'dark'} onChange={next => onPaper ? chooseTone(next) : chooseStyle({ preset: PAPER_PRESETS[next] })} />
          </div>
          : <StyleCard key={preset} name={styleName(preset)} theme={THEME_PRESETS[preset]!.theme} on={current?.key === `preset:${preset}`} onClick={() => chooseStyle({ preset })} />)}</div>}
      </div>)}
      {saved.error && <p role="alert" className="error">{t(saved.error)}</p>}
    </Section>

    {warnings.length > 0 && <div className="look-warnings" role="status"><h3>{t('readability')}</h3><ul>{warnings.map(warning => <li key={warning}>{warning}</li>)}</ul></div>}

    <Section title={t('colours')} memory="look:colours" summary={noAnswers ? t('coloursSummary') : t('answerColoursN', { count: answers.length })}>
      <div className="color-grid">{(Object.keys(COLOR_LABELS) as ColorName[]).filter(name => !noAnswers || name !== 'answerText').map(name =>
        <ColorPicker key={name} className="color-field" value={full.colors[name]} label={t(COLOR_LABELS[name])} suggestions={lookColors} onChange={value => setColor(name, value)}>
          <span className="color-field-text"><span>{t(COLOR_LABELS[name])}</span><code>{full.colors[name].toUpperCase()}</code></span>
          {/* How readable a text colour is on what it sits on: green from 4.5 : 1, amber below (board LookDesktopColours). */}
          {(() => { const on = name === 'text' || name === 'muted' ? full.colors.background : name === 'accentText' ? full.colors.accent : name === 'answerText' ? answers.reduce((worst, colour) => contrast(full.colors.answerText, colour) < contrast(full.colors.answerText, worst) ? colour : worst, answers[0] ?? full.colors.background) : null;
            if (!on) return null; const ratio = contrast(full.colors[name], on);
            return <span className={`contrast-chip${ratio >= 4.5 ? ' ok' : ''}`} title={t('contrastTitle', { ratio: ratio.toFixed(1) })}>{ratio.toFixed(1)}</span>; })()}
        </ColorPicker>)}</div>
      {!noAnswers && <><p className="field-title">{t('answerColours')}</p>
      <Swatches colors={answers} name={index => t('answerColour', { letter: String.fromCharCode(65 + index) })} removeName={index => t('removeAnswerColour', { letter: String.fromCharCode(65 + index) })}
        suggestions={lookColors} onChange={next => setColor('answers', next)} />
      <p className="hint">{t('coloursRepeat')}</p></>}
      {/* Bringing colours in from a brand kit, or taking them out: below the colours they change. */}
      <div className="palette-actions">
        <button type="button" className="small-button" onClick={() => setPalette('import')}>{t('importColours')}</button>
        <button type="button" className="small-button" onClick={() => setPalette('export')}>{t('exportColours')}</button>
      </div>
      {palette === 'import' && <ImportPalette onApply={patch => set({ colors: { ...(layer.colors ?? {}), ...patch } })} onClose={() => setPalette(null)} />}
      {palette === 'export' && <ExportPalette colors={full.colors} title={title} onClose={() => setPalette(null)} />}
    </Section>

    {/* Board LookDesktopFonts: the look's two fonts, then the kinds of text (owner, 16 Dec 2026: they change every text of their kind). */}
    <Section title={t('text')} memory="look:text" summary={`${fonts} · ${t('textTypesSummary', { count: Object.keys(layer.textTypes ?? {}).length })}`}>
      <FontsSection layer={layer} full={full} title={title} set={set} onKind={onTextKind}
        inherited={below.length ? resolveTheme(...below, { ...layer, font: undefined, headingFont: undefined }) : undefined} />
      {applyTypes}
    </Section>

    <Section title={t('shapes')} memory="look:shapes" summary={`${t(BACKGROUND_KEYS[full.background])}${noAnswers ? '' : ` · ${t(TILE_KEYS[full.tiles])}`}${full.gradients ? t('gradient') : ''}`}>
      <label className="look-range"><span className="look-range-head"><span>{t('roundnessLabel')}</span><span>{t('pxValue', { px: full.radius })}</span></span>
        <input type="range" aria-label={t('roundness', { px: full.radius })} min={0} max={40} value={full.radius} onChange={event => set({ radius: Number(event.target.value) })} /></label>
      {/* Board LookDesktopNeon: backgrounds and answer tiles as small pictures in this look's colours. */}
      <p className="field-title">{t('background')}</p>
      <div className="look-tile-choices" role="group" aria-label={t('background')} style={themeStyle(full)}>{(Object.keys(BACKGROUND_KEYS) as (keyof typeof BACKGROUND_KEYS)[]).map(key =>
        <button key={key} type="button" aria-pressed={full.background === key} onClick={() => set({ background: key })}><span className={`look-tile-thumb bg-thumb bg-${key}`} aria-hidden="true" />{t(BACKGROUND_KEYS[key])}</button>)}</div>
      <p className="field-title">{t('backgroundMotion')}</p>
      <div className="segmented" role="group" aria-label={t('backgroundMotion')}>{(['none', 'starlight', 'light-lines'] as const).map(key =>
        <button key={key} type="button" aria-pressed={full.backgroundMotion === key} onClick={() => set({ backgroundMotion: key })}>{t(key === 'none' ? 'motionOff' : key === 'starlight' ? 'motionStars' : 'motionLines')}</button>)}</div>
      {!noAnswers && <><p className="field-title">{t('answerTiles')}</p>
      <div className="look-tile-choices" role="group" aria-label={t('answerTiles')} style={themeStyle(full)}>{(Object.keys(TILE_KEYS) as (keyof typeof TILE_KEYS)[]).map(key =>
        <button key={key} type="button" aria-pressed={full.tiles === key} onClick={() => set({ tiles: key })}><span className={`look-tile-thumb tile-thumb tiles-${key}`} aria-hidden="true"><i /></span>{t(TILE_KEYS[key])}</button>)}</div></>}
      <label className="choice"><input type="checkbox" checked={full.gradients} onChange={event => set({ gradients: event.target.checked })} />{t(noAnswers ? 'gradientButton' : 'gradientAll')}</label>
    </Section>

    {!noAnswers && <Section title={t('timerTitle')} memory="look:timer" summary={t(TIMER_STYLE_LABELS[full.timerStyle])}>
      <div className="timer-style-options" role="group" aria-label={t('timerTitle')}>{TIMER_STYLES.map(key =>
        <button key={key} type="button" className="timer-style-option" aria-pressed={full.timerStyle === key} onClick={() => set({ timerStyle: key })}>
          <span className="timer-style-thumbnail" aria-hidden="true">
            {key === 'digits' ? '0:14' : <TimerGraphic style={key} left={14000} total={20000} ending={false} up={false}
              clockwise={full.timerTurn !== 'counterclockwise'} />}
          </span>
          <span>{t(TIMER_STYLE_LABELS[key])}</span>
          {full.timerStyle === key && <Icon name="check" size={16} aria-hidden="true" />}
        </button>)}</div>
      {full.timerStyle !== 'digits' && <label className="choice">
        <input type="checkbox" checked={timerShowsNumbers(full.timerStyle, full.timerShowNumbers)}
          onChange={event => set({ timerShowNumbers: event.currentTarget.checked })} />{t('timerNumbers')}
      </label>}
      {(full.timerStyle === 'clock' || full.timerStyle === 'ring') && <><p className="field-title">{t('timerTurn')}</p>
        <div className="segmented" role="group" aria-label={t('timerTurn')}>{(['clockwise', 'counterclockwise'] as const).map(key =>
          <button key={key} type="button" aria-pressed={full.timerTurn === key} onClick={() => set({ timerTurn: key })}>{t(key === 'clockwise' ? 'timerClockwise' : 'timerCounter')}</button>)}</div></>}
      {full.timerStyle !== 'digits' && <>
        <p className="field-title">{t('timerColours')}</p>
        <div className="color-grid timer-colors">{([['face', 'timerFace'], ['time', 'timerTime'], ['ending', 'timerEnding']] as const).map(([name, label]) => {
          const value = full.timerColors[name] ?? timerDefaults[name];
          return <ColorPicker key={name} className="color-field" value={value} label={t(label)} suggestions={lookColors} onChange={color => set({ timerColors: { ...full.timerColors, [name]: color } })}>
            <span className="color-field-text"><span>{t(label)}</span><code>{full.timerColors[name] ? value.toUpperCase() : t('timerStandard')}</code></span>
          </ColorPicker>;
        })}</div>
        {Object.keys(full.timerColors).length > 0 && <button type="button" className="small-button" onClick={() => set({ timerColors: undefined })}>{t('timerColoursReset')}</button>}</>}
      <TimerPreview theme={full} />
    </Section>}

    {!noAnswers && <MapSection full={full} layer={layer} styleName={presetName} lookColors={lookColors} set={set} />}

    {!noAnswers && <Section title={t('answerMarks')} memory="look:marks" summary={markName}>
      {markChoices().map(({ key, label, options }) => <div key={key}>
        <p className="field-title">{label}</p>
        <div className="segmented" role="group" aria-label={label}>{Object.entries(options).map(([value, name]) => <button key={value} aria-pressed={full[key] === value} onClick={() => set({ [key]: value })}>{name}</button>)}</div>
        {key === 'markers' && full.markers === 'custom' && <CustomMarks marks={full.customMarks} onChange={customMarks => set({ customMarks })} />}
      </div>)}
      <p className="hint">{t('marksHint')}</p>
    </Section>}
    {theme && <button type="button" className="small-button danger-outline" onClick={() => chooseStyle(undefined)}>{t('removeAll')}</button>}
    {naming && <NewStyleDialog error={saved.error ? t(saved.error) : ''} defaultName={current ? t('styleCopyName', { name: current.name }) : t('styleDefaultName')} busy={busy}
      onSave={name => { void createFrom(name, layer).then(done => { if (done) setNaming(false); }); }} onCancel={() => setNaming(false)} />}
    {removing && <ConfirmDialog title={t('styleRemoveAsk', { name: removing.name })} text={t('styleRemoveText')} confirm={t('styleRemoveConfirm')}
      onConfirm={() => { const style = removing; setRemoving(null); void saved.remove(style.id); }} onCancel={() => setRemoving(null)} />}
  </div>;
}


// Look › Map (board LK “Look › Map”): the map follows the style by itself, or uses your own sea, land, borders and glow.
const MAP_ROWS = [['sea', 'mapSea', 'mapFromSea'], ['land', 'mapLand', 'mapFromLand'], ['line', 'mapBorders', 'mapFromLine'], ['glow', 'mapGlow', 'mapFromGlow']] as const;
function MapSection({ full, layer, styleName: name, lookColors, set }: { full: FullTheme; layer: Theme; styleName: string; lookColors: string[]; set: (patch: Partial<Theme>) => void }) {
  const own = Object.keys(full.mapColors).length > 0;
  const shown = mapColours(full); const following = mapColours({ ...full, mapColors: {} });
  const value = { sea: shown.sea1, land: shown.land, line: shown.line, glow: shown.glow };
  // “Your own” starts from the colours shown now, so nothing jumps; “Follow the style” forgets them.
  const choose = (mine: boolean) => set({ mapColors: mine ? (own ? layer.mapColors : { sea: following.sea1, land: following.land, line: following.line, glow: following.glow }) : undefined });
  return <Section title={t('mapTitle')} memory="look:map" summary={t(own ? 'mapSummaryOwn' : 'mapSummaryFollow')}>
    <div className="map-look-modes" role="group" aria-label={t('mapTitle')}>
      <button type="button" className="map-look-mode" aria-pressed={!own} onClick={() => choose(false)}><b>{t('mapFollow')}</b><span>{t('mapFollowNow', { style: name })}</span></button>
      <button type="button" className="map-look-mode" aria-pressed={own} onClick={() => choose(true)}><b>{t('mapOwn')}</b><span>{t('mapOwnHint')}</span></button>
    </div>
    <div className="map-look-rows">{MAP_ROWS.map(([key, label, from]) =>
      // Picking a colour while following makes the map your own, starting from what it shows now.
      <ColorPicker key={key} className="color-field map-look-row" value={value[key]} label={t(label)} suggestions={lookColors}
        onChange={colour => set({ mapColors: { ...(own ? full.mapColors : { sea: following.sea1, land: following.land, line: following.line, glow: following.glow }), [key]: colour } })}>
        <span className="map-look-name">{t(label)}</span><span className="map-look-from">{own ? value[key].toUpperCase() : t(from)}</span>
      </ColorPicker>)}</div>
    <SwitchRow label={t('mapGlowSwitch')} hint={t('mapGlowHint')} on={shown.glowOn} onChange={on => set({ mapGlow: on })} />
    <SwitchRow label={t('mapStars')} hint={t('mapStarsHint')} on={shown.stars} disabled={shown.light} onChange={on => set({ mapStars: on })} />
    <p className="map-look-note"><Icon name="info" size={14} />{t('mapNote')}</p>
  </Section>;
}
