import { useState, type CSSProperties, type ReactNode } from 'react';
import { resolveTheme, THEME_PRESETS } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { themeClass, themeStyle } from '../../presentation/look.js';
import { schemeStyle } from '../../theme.js';
import { Dropdown, type DropdownOption } from '../dropdown.js';
import { Segmented } from '../segmented.js';
import './dropdown-family.css';

/*
 * The dropdown family of page 55 (views 06, 07 and 14 to 18), built from the real Dropdown with its lists open,
 * for the components page and for npm run design:compare. ?components=dropdowns&view=06 (07, 14, 15…18), or the
 * whole family under each other without view. The choices are samples, as on the board.
 */
const SHORT: DropdownOption[] = [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }, { value: 'random', label: 'Random' }];
const ICONS: DropdownOption[] = [{ value: 'name', label: 'Name', icon: 'type' }, { value: 'picture', label: 'Picture', icon: 'image' },
  { value: 'riddle', label: 'A riddle', icon: 'align-left' }, { value: 'street', label: 'Street view', icon: 'eye' }];
const LINES: DropdownOption[] = [{ value: 'playlist', label: 'The game’s playlist', sub: 'The music just goes on' }, { value: 'softer', label: 'Playlist, softer', sub: 'Quieter while you talk' },
  { value: 'silence', label: 'Silence', sub: 'No music in this scene' }, { value: 'own', label: 'A song of its own…', sub: 'Pick one from your library' }];
const listen = { icon: 'play' as const, label: 'Listen', run: () => undefined };
const SOUNDS: DropdownOption[] = [{ value: 'same', label: 'Same as the game', action: listen }, { value: 'off', label: 'Off' }, { value: 'soft', label: 'Soft percussion', action: listen },
  { value: 'airhorn', label: 'Airhorn Friday', group: 'Uploaded sound', action: listen }, { value: 'applause', label: 'Applause · 6', icon: 'folder', group: 'One at random from a folder', action: listen }];
const SAMPLES: DropdownOption[] = [{ value: 'scene', label: 'Same as the scene', sample: { background: 'repeating-linear-gradient(45deg,#6c6456 0 3px,#4b4237 3px 6px)' } },
  { value: 'plain', label: 'Plain', sample: { background: '#7A2F14' } }, { value: 'gradient', label: 'Gradient', sample: { background: 'linear-gradient(135deg,#B8430F,#0891B2)' } },
  { value: 'dots', label: 'Dots', sample: { background: 'radial-gradient(circle, #FF7A55 1.4px, transparent 1.6px) 0 0 / 6px 6px, #272219' } }];
const TIMES: DropdownOption[] = [...[5, 10, 15, 30, 45, 60].map(seconds => ({ value: String(seconds), label: `${seconds} s` })), { value: 'none', label: 'Unlimited', wide: true }];
const MEDIUM: DropdownOption[] = [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }];
const NL_FLAG: CSSProperties = { width: 21, height: 14, borderRadius: 2, background: 'linear-gradient(#ae1c28 33.3%, #fff 0 66.6%, #21468b 0)', boxShadow: 'inset 0 0 0 1px rgb(255 255 255 / .14)' };

/** One column of the board: its name, a line about it, and the field with its list open. */
function Column({ width, title, hint, children }: { width: number; title: string; hint: string; children: ReactNode }) {
  return <div className="dd-family-col" style={{ width }}><b>{title}</b><span>{hint}</span>{children}</div>;
}
/** A field at the board's width; `open` shows its list. */
function Field({ width, options, value, open = true, ...rest }: { width: number; options: DropdownOption[]; value: string; open?: boolean } & Partial<Parameters<typeof Dropdown>[0]>) {
  const [chosen, setChosen] = useState(value);
  return <div style={{ width }}><Dropdown label={rest.label ?? 'Sample'} value={chosen} onChange={setChosen} options={options} startOpen={open} surface="list" {...rest} /></div>;
}

function Family({ only }: { only?: readonly string[] }) {
  const t = useTexts('components-page');
  const [now, setNow] = useState('now'); const [side, setSide] = useState('random');
  const show = (key: string) => !only || only.includes(key);
  return <div className="dd-family-row">
    {show('short') && <Column width={250} title={t('ddShort')} hint={t('ddShortHint')}><Field width={230} options={SHORT} value="random" /></Column>}
    {show('icons') && <Column width={250} title={t('ddIcons')} hint={t('ddIconsHint')}><Field width={230} options={ICONS} value="street" /></Column>}
    {show('line') && <Column width={290} title={t('ddLine')} hint={t('ddLineHint')}><Field width={280} options={LINES} value="softer" /></Column>}
    {show('groups') && <Column width={290} title={t('ddGroups')} hint={t('ddGroupsHint')}><Field width={280} options={SOUNDS} value="soft" icon="volume-2" footer={{ label: 'Upload a sound', icon: 'upload', run: () => undefined }} /></Column>}
    {show('sample') && <Column width={250} title={t('ddSample')} hint={t('ddSampleHint')}><Field width={230} options={SAMPLES} value="gradient" /></Column>}
    {show('grid') && <Column width={250} title={t('ddGrid')} hint={t('ddGridHint')}><Field width={230} options={TIMES} value="30" icon="timer" columns={3} /></Column>}
    {show('none') && <Column width={290} title={t('ddNone')} hint={t('ddNoneHint')}><div className="dd-family-segments">
      <Segmented options={[{ value: 'now', label: 'Now' }, { value: 'live', label: 'Live in the room' }]} value={now} onChange={setNow} />
      <Segmented options={[{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }, { value: 'random', label: 'Random' }]} value={side} onChange={setSide} />
    </div></Column>}
  </div>;
}

function States() {
  const t = useTexts('components-page');
  const state = (label: string, field: ReactNode, className = '') => <div className={`dd-family-state ${className}`}><span>{label}</span>{field}</div>;
  return <div className="dd-family-states">
    {state(t('ddNormal'), <Field width={230} options={MEDIUM} value="medium" open={false} />)}
    {state(t('ddHover'), <Field width={230} options={MEDIUM} value="medium" open={false} />, 'is-hover')}
    {state(t('ddKeyboard'), <Field width={230} options={MEDIUM} value="medium" open={false} />, 'is-keyboard')}
    {state(t('ddOpen'), <Field width={230} options={MEDIUM} value="medium" open={false} />, 'is-open')}
    {state(t('ddEmpty'), <Field width={230} options={MEDIUM} value="" open={false} icon="music" placeholder="Choose a song" />)}
    {state(t('ddLocked'), <Field width={230} options={[{ value: 'nl', label: 'Netherlands', sample: NL_FLAG }]} value="nl" open={false} locked />)}
    {state(t('ddWrong'), <Field width={230} options={[{ value: 'gone', label: 'Folder is gone' }]} value="gone" open={false} invalid />)}
  </div>;
}

/** One game style around a field, as players' phones show it (views 15 to 18). */
function Styled({ preset, children }: { preset: string; children: ReactNode }) {
  const theme = resolveTheme(THEME_PRESETS[preset]!.theme);
  return <div className={`room dd-family-styled ${themeClass(theme)}`} style={themeStyle(theme)}>{children}</div>;
}

const VIEWS: Record<string, { w: number; h: number; tone: 'dark' | 'light'; body: () => ReactNode }> = {
  '06': { w: 2970, h: 560, tone: 'dark', body: () => <Family /> },
  '07': { w: 2970, h: 170, tone: 'dark', body: () => <States /> },
  '14': { w: 1250, h: 560, tone: 'light', body: () => <Family only={['icons', 'line', 'groups']} /> },
  '15': { w: 380, h: 560, tone: 'dark', body: () => <Styled preset="party"><Family only={['icons']} /></Styled> },
  '16': { w: 380, h: 560, tone: 'dark', body: () => <Styled preset="pub"><Family only={['short']} /></Styled> },
  '17': { w: 380, h: 560, tone: 'dark', body: () => <Styled preset="neon"><Family only={['grid']} /></Styled> },
  '18': { w: 380, h: 560, tone: 'dark', body: () => <Styled preset="kids"><Family only={['icons']} /></Styled> },
};

/** ?components=dropdowns: one view of page 55 at its board's size, or all of them. */
export function DropdownFamily({ view }: { view: string | null }) {
  const shown = view && VIEWS[view] ? [view] : Object.keys(VIEWS);
  return <main className="dd-family-page">{shown.map(key => { const { w, h, tone, body } = VIEWS[key]!;
    return <section key={key} className={`dd-family-frame ui-scheme is-${tone}`} style={{ ...schemeStyle(tone), width: w, height: h }} aria-label={`55/${key}`}>{body()}</section>; })}</main>;
}
