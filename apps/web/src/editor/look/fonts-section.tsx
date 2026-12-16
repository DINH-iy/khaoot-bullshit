import { useEffect, useId, useRef, useState } from 'react';
import { FONT_FILE_ACCEPT, TEXT_TYPES, type FullTheme, type TextType, type TextTypeStyle, type Theme, type ThemeFont, type UploadedFont } from '@party/contracts';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { fontCssFamily } from '../../presentation/theme-fonts.js';
import { ColorPicker } from '../../ui/color-picker.js';
import { Dropdown } from '../../ui/dropdown.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import { Icon } from '../controls/icons.js';
import { fontChoices, fontKey, fontLabel, FontMessages, useFontLibrary, type FontLibrary } from './font-fields.js';

const t = (key: TextKeyOf<'editor-look'>, values?: Record<string, string | number>) => translate('editor-look', key, values);
const NAMES = { heading: 'typeHeading', body: 'typeBody', small: 'typeSmall' } as const satisfies Record<TextType, TextKeyOf<'editor-look'>>;
const WHERE = { heading: 'whereHeading', body: 'whereBody', small: 'whereSmall' } as const satisfies Record<TextType, TextKeyOf<'editor-look'>>;
const SAMPLES = { heading: 'sampleHeading', body: 'sampleBody', small: 'sampleSmall' } as const satisfies Record<TextType, TextKeyOf<'editor-look'>>;
type Weight = 'regular' | 'bold' | 'heavy';
const WEIGHT_NAMES = { regular: 'weightRegular', bold: 'typeWeightBold', heavy: 'weightHeavy' } as const satisfies Record<Weight, TextKeyOf<'editor-look'>>;
/** The standard weight of each kind (scene-composition.css): headings heavy, body and small text bold. */
const STANDARD_WEIGHT: Record<TextType, Weight> = { heading: 'heavy', body: 'bold', small: 'bold' };
const CSS_WEIGHT: Record<Weight, number> = { regular: 400, bold: 700, heavy: 900 };
/**
 * A kind's weight in the look's data (`bold`, kept as it was): unset is the kind's standard weight, `false` regular
 * and `true` the weight the standard is not (bold for headings, heavy for body and small text).
 */
export const weightOf = (type: TextType, bold: boolean | undefined): Weight => bold === undefined ? STANDARD_WEIGHT[type] : !bold ? 'regular' : type === 'heading' ? 'bold' : 'heavy';
export const boldFor = (type: TextType, weight: Weight): boolean | undefined => weight === STANDARD_WEIGHT[type] ? undefined : weight !== 'regular';

/**
 * Look & feel › Fonts (board LookDesktopFonts): the look's two fonts as pickers, then Headings, Body text and
 * Small text as cards, one open at a time. `onKind` tells the preview which kind is open, so it can mark that text.
 */
export function FontsSection({ layer, full, inherited, title, set, onKind }: {
  layer: Theme; full: FullTheme; inherited?: FullTheme | undefined; title: string; set: (patch: Partial<Theme>) => void; onKind?: ((kind: TextType | null) => void) | undefined;
}) {
  const shown = new Set([full.font, full.headingFont, ...(inherited ? [inherited.font, inherited.headingFont] : []), ...TEXT_TYPES.map(type => full.textTypes[type]?.font)]
    .flatMap(font => font && typeof font !== 'string' ? [font.id] : []));
  const library = useFontLibrary(shown);
  const [menu, setMenu] = useState<'headingFont' | 'font' | null>(null);
  const [open, setOpenState] = useState<TextType | null>('heading');
  const setOpen = (next: TextType | null) => { setOpenState(next); onKind?.(next); };
  useEffect(() => { onKind?.(open); return () => onKind?.(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const types = layer.textTypes ?? {};
  const setType = (type: TextType, patch: Partial<TextTypeStyle> | null) => {
    const next: TextTypeStyle = patch === null ? {} : { ...(types[type] ?? {}), ...patch };
    for (const key of Object.keys(next) as (keyof TextTypeStyle)[]) if (next[key] === undefined) delete next[key];
    const all = { ...types, [type]: Object.keys(next).length ? next : undefined };
    for (const key of TEXT_TYPES) if (!all[key]) delete all[key];
    set({ textTypes: Object.keys(all).length ? all : undefined });
  };
  const choices = fontChoices(library.fonts, [full.font, full.headingFont, ...TEXT_TYPES.flatMap(type => full.textTypes[type]?.font ?? [])]);
  return <div className="look-fonts">
    <div className="look-fonts-block">
      <div className="look-fonts-head"><span className="look-cap">{t('fontsLook')}</span><span className="hint">{t('fontsLookHint')}</span></div>
      <div className="look-font-picks">
        {(['headingFont', 'font'] as const).map(role => <FontPicker key={role} role={role} value={full[role]} inherited={inherited && !layer[role] ? inherited[role] : undefined}
          below={inherited?.[role]} choices={choices} library={library} shown={shown} open={menu === role} setOpen={on => setMenu(on ? role : null)}
          onPick={font => set({ [role]: font })} />)}
      </div>
      <FontMessages library={library} />
    </div>
    <div className="look-fonts-block">
      <div className="look-fonts-head stacked"><span className="look-cap">{t('kindsTitle')}</span><span className="hint">{t('kindsHint')}</span></div>
      {TEXT_TYPES.map(type => <KindCard key={type} type={type} full={full} own={types[type]} title={title} choices={choices} open={open === type}
        toggle={() => setOpen(open === type ? null : type)} change={patch => setType(type, patch)}
        caps={type === 'heading' ? { on: full.uppercaseHeadings, set: on => set({ uppercaseHeadings: on }) } : undefined} />)}
    </div>
  </div>;
}

/** One of the look's two fonts: a button with its sample that opens the list of fonts, each in its own letters. */
function FontPicker({ role, value, inherited, below, choices, library, shown, open, setOpen, onPick }: {
  role: 'headingFont' | 'font'; value: ThemeFont; inherited: ThemeFont | undefined; /** The whole game's font, for a scene's look. */ below: ThemeFont | undefined; choices: ThemeFont[]; library: FontLibrary; shown: Set<string>;
  open: boolean; setOpen: (open: boolean) => void; onPick: (font: ThemeFont | undefined) => void;
}) {
  const id = useId(); const box = useRef<HTMLDivElement>(null); const button = useRef<HTMLButtonElement>(null); const file = useRef<HTMLInputElement>(null);
  const [linking, setLinking] = useState(false); const [url, setUrl] = useState('');
  const [removing, setRemoving] = useState<UploadedFont>();
  const role_ = role === 'headingFont' ? t('pickTitles') : t('pickBody');
  const menuName = role === 'headingFont' ? t('menuTitles') : t('menuBody');
  useEffect(() => {
    if (!open) { setLinking(false); return; }
    const away = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node) && !(event.target as Element).closest?.('[role="alertdialog"]')) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key); };
  }, [open, setOpen]);
  const pick = (font: ThemeFont | undefined) => { onPick(font); setOpen(false); button.current?.focus(); };
  const selected = inherited ? 'inherit' : fontKey(value);
  return <div ref={box} className="look-font-pick-wrap">
    <button ref={button} type="button" className="look-font-pick ui-press" aria-expanded={open} aria-controls={open ? id : undefined}
      aria-label={`${menuName}: ${fontLabel(value)}`} onClick={() => setOpen(!open)}>
      <span className="look-font-aa" style={{ fontFamily: fontCssFamily(value) }} aria-hidden="true">Aa</span>
      <span className="look-font-pick-text"><span className="look-font-role">{role_}</span><span className="look-font-name">{fontLabel(value)}</span></span>
      <Icon name="chevron-down" size={14} />
    </button>
    {open && <div className="look-font-menu" data-role={role}>
      <span className="look-cap">{menuName}</span>
      <ul id={id} aria-label={menuName}>
        {below && <li className="look-font-option"><button type="button" className="look-font-choose" aria-pressed={selected === 'inherit'} onClick={() => pick(undefined)}>
          <span className="look-font-sample" aria-hidden="true" />
          <span className="look-font-option-name">{t('fontInherited', { name: fontLabel(below) })}</span>
          {selected === 'inherit' && <Icon name="check" size={15} />}</button></li>}
        {choices.map(font => { const own = typeof font !== 'string'; const on = selected === fontKey(font);
          return <li key={fontKey(font)} className="look-font-option">
            <button type="button" className="look-font-choose" aria-pressed={on} onClick={() => pick(font)}>
              <span className="look-font-sample" style={{ fontFamily: fontCssFamily(font) }} aria-hidden="true">Aa Bb</span>
              <span className="look-font-option-name">{fontLabel(font)}</span>
              {own && <span className="look-font-added">{t('fontAddedTag')}</span>}
              {on && <Icon name="check" size={15} />}</button>
            {own && <button type="button" className="small-button icon-only danger-icon look-font-remove" disabled={library.busy || shown.has(font.id)}
              aria-label={t('fontRemoveLabel', { name: font.name })} title={t(shown.has(font.id) ? 'fontInLookTitle' : 'fontRemoveTitle')}
              onClick={() => setRemoving(font)}><Icon name="trash-2" size={14} /></button>}
          </li>; })}
      </ul>
      {linking ? <form className="look-font-link" onSubmit={event => { event.preventDefault(); void library.google(url).then(done => { if (done) { setUrl(''); setLinking(false); } }); }}>
        <input type="url" aria-label={t('fontGoogle')} value={url} placeholder="https://fonts.google.com/specimen/…" maxLength={2048} autoFocus onChange={event => setUrl(event.target.value)} />
        <button type="submit" className="small-button" disabled={library.busy || !url.trim()}>{t('fontGoogleAdd')}</button>
      </form>
      : <div className="look-font-menu-foot">
        <button type="button" className="ui-press" disabled={library.busy} title={t('fontFormats')} onClick={() => file.current?.click()}><Icon name="upload" size={14} />{t('fontUploadMenu')}</button>
        <button type="button" className="ui-press" disabled={library.busy} onClick={() => setLinking(true)}><Icon name="link" size={14} />{t('fontGoogleMenu')}</button>
      </div>}
      <input ref={file} type="file" aria-label={t('fontUpload')} accept={FONT_FILE_ACCEPT} hidden onChange={event => {
        const selected = event.currentTarget.files?.[0]; event.currentTarget.value = '';
        if (selected) void library.upload(selected);
      }} />
    </div>}
    {removing && <ConfirmDialog title={t('fontRemoveAsk', { name: removing.name })} text={t('fontRemoveText')} confirm={t('fontRemoveConfirm')}
      onConfirm={() => { const font = removing; setRemoving(undefined); void library.remove(font); }} onCancel={() => setRemoving(undefined)} />}
  </div>;
}

/** A kind of text: its sample in the look, what is set, and when open its font, size, weight, colour (and capitals). */
function KindCard({ type, full, own, title, choices, open, toggle, change, caps }: {
  type: TextType; full: FullTheme; own: TextTypeStyle | undefined; title: string; choices: ThemeFont[]; open: boolean; toggle: () => void;
  change: (patch: Partial<TextTypeStyle> | null) => void; caps?: { on: boolean; set: (on: boolean) => void } | undefined;
}) {
  const id = useId();
  const shown = full.textTypes[type] ?? {};
  const lookFont = type === 'heading' ? full.headingFont : full.font;
  const font = shown.font ?? lookFont;
  const fontName = shown.font ? fontLabel(shown.font) : t(type === 'heading' ? 'kindTitleFont' : 'kindBodyFont', { font: fontLabel(lookFont) });
  const size = shown.scale ?? 100;
  const weight = weightOf(type, shown.bold);
  const colour = shown.color ?? full.colors.text;
  const swatches = [...new Set([full.colors.muted, full.colors.accent, full.colors.answers[3] ?? full.colors.answers[0] ?? full.colors.success].map(value => value.toUpperCase()))]
    .filter(value => value !== full.colors.text.toUpperCase());
  const swatchName = [t('colourMutedKind'), t('colourAccentKind'), t('colourAnswerKind')];
  const changed = Boolean(own && Object.keys(own).length);
  const summary = `${shown.font ? fontLabel(shown.font) : fontLabel(lookFont)} · ${size}% · ${t(WEIGHT_NAMES[weight])} · ${shown.color ? t('sumOwnColour') : t('sumLookColour')}`;
  return <div className="look-kind" data-open={open || undefined}>
    <button type="button" className="look-kind-head" aria-expanded={open} aria-controls={id} onClick={toggle}>
      <span className="look-kind-title"><span>{t(NAMES[type])}</span>{changed && <span className="look-kind-changed">{t('kindChanged')}</span>}<Icon name="chevron-down" size={14} /></span>
      <span className="look-kind-sample" data-kind={type} style={{ background: `linear-gradient(120deg, ${full.colors.background}, ${full.colors.background2})` }}>
        <span style={{ fontFamily: fontCssFamily(font), fontWeight: CSS_WEIGHT[weight], color: colour, textTransform: type === 'heading' && full.uppercaseHeadings ? 'uppercase' : undefined, fontSize: `${Math.round({ heading: 18, body: 15, small: 12 }[type] * Math.min(size, 160) / 100)}px` }}>
          {t(SAMPLES[type], { title: title || 'Party' })}</span></span>
      <span className="look-kind-summary"><span>{summary}</span><i style={{ background: colour }} aria-hidden="true" /></span>
    </button>
    {open && <div id={id} className="look-kind-body">
      <div className="look-kind-field"><span>{t('typeFont')}</span>
        <Dropdown label={`${t(NAMES[type])} · ${t('typeFont')}`} className="look-kind-font" value={shown.font ? fontKey(shown.font) : ''}
          onChange={value => change({ font: value ? choices.find(entry => fontKey(entry) === value) : undefined })}
          options={[{ value: '', label: fontName, style: { fontFamily: fontCssFamily(lookFont) } }, ...choices.map(entry => ({ value: fontKey(entry), label: fontLabel(entry), style: { fontFamily: fontCssFamily(entry) } }))]} /></div>
      <div className="look-kind-row">
        <div className="look-kind-field"><span id={`${id}-size`}>{t('typeSize')}</span>
          <span className="look-stepper" role="group" aria-labelledby={`${id}-size`}>
            <button type="button" aria-label={`${t(NAMES[type])} · ${t('sizeSmaller')}`} disabled={size <= 50} onClick={() => { const next = Math.max(50, size - 5); change({ scale: next === 100 ? undefined : next }); }}><Icon name="minus" size={14} /></button>
            <output aria-live="polite">{size}%</output>
            <button type="button" aria-label={`${t(NAMES[type])} · ${t('sizeBigger')}`} disabled={size >= 300} onClick={() => { const next = Math.min(300, size + 5); change({ scale: next === 100 ? undefined : next }); }}><Icon name="plus" size={14} /></button>
          </span></div>
        <div className="look-kind-field"><span id={`${id}-weight`}>{t('typeWeight')}</span>
          <span className="look-weights" role="radiogroup" aria-labelledby={`${id}-weight`}>{(['regular', 'bold', 'heavy'] as const).map(entry =>
            <button key={entry} type="button" role="radio" aria-checked={weight === entry} onClick={() => change({ bold: boldFor(type, entry) })}>{t(WEIGHT_NAMES[entry])}</button>)}</span></div>
      </div>
      <div className="look-kind-field"><span>{t('typeColor')}</span>
        <div className="look-kind-colours">
          <button type="button" className="look-swatch follows" style={{ background: full.colors.text }} aria-pressed={!shown.color} aria-label={t('colourLookText')} title={t('colourLookText')} onClick={() => change({ color: undefined })}>
            <span aria-hidden="true"><Icon name="link" size={9} /></span></button>
          {swatches.map((value, index) => <button key={value} type="button" className="look-swatch" style={{ background: value }} aria-pressed={shown.color?.toUpperCase() === value}
            aria-label={`${swatchName[index] ?? ''} ${value}`} title={swatchName[index]} onClick={() => change({ color: value })} />)}
          <ColorPicker className="look-swatch any" value={colour} label={`${t(NAMES[type])} · ${t('colourAny')}`} title={t('colourAny')} onChange={value => change({ color: value })}><Icon name="plus" size={14} /><span className="visually-hidden">{`${t(NAMES[type])} · ${t('colourAny')}`}</span></ColorPicker>
          <code>{colour.toUpperCase()}</code>
        </div>
        <span className="hint">{t(shown.color ? 'colourFixed' : 'colourFollows')}</span></div>
      {caps && <div className="look-kind-switch"><span id={`${id}-caps`}>{t('inCapitals')}</span><button type="button" role="switch" className="ui-switch ui-press" aria-checked={caps.on} aria-labelledby={`${id}-caps`} onClick={() => caps.set(!caps.on)} /></div>}
      <div className="look-kind-foot"><span className="hint">{t(WHERE[type])}</span>
        <button type="button" className="small-button with-icon" disabled={!changed} onClick={() => change(null)}><Icon name="rotate-ccw" size={13} />{t('backToLook')}</button></div>
    </div>}
  </div>;
}
