import type { CSSProperties } from 'react';
import { useId } from 'react';
import type { SceneScreenLook } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { Dropdown } from '../../../ui/dropdown.js';
import { Segmented } from '../../controls/segmented.js';
import { ColorPicker } from '../../../ui/color-picker.js';
import { Icon } from '../../controls/icons.js';
import { ROUND_GRAPHIC_CHOICES } from '../inspector.js';
import type { Stage } from '../../model.js';
import { hasIntro, hasResults, screenLook, withScreen, type ScreenChoice } from '../scene-screens.js';

const BACKGROUNDS = [['gradient', 'bGradient'], ['solid', 'bSolid'], ['dots', 'bDots'], ['stripes', 'bStripes'], ['glow', 'bGlow'], ['grid', 'bGrid']] as const;
const MOTIONS = [['none', 'motionOff'], ['starlight', 'motionStars'], ['light-lines', 'motionLines']] as const;
// A small picture of each background and moving background in their lists (page 55, “with a sample”).
const SAME_SAMPLE = { background: 'repeating-linear-gradient(45deg, #6c6456 0 3px, #4b4237 3px 6px)' };
const BACKGROUND_SAMPLES: Record<typeof BACKGROUNDS[number][0], CSSProperties> = {
  gradient: { background: 'linear-gradient(135deg, #b8430f, #0891b2)' }, solid: { background: '#7a2f14' },
  dots: { background: 'radial-gradient(circle, #ff7a55 1.4px, transparent 1.6px) 0 0 / 6px 6px, #272219' },
  stripes: { background: 'repeating-linear-gradient(135deg, #b8430f 0 3px, #3a1a0e 3px 7px)' },
  glow: { background: 'radial-gradient(circle at 50% 60%, #ff7a55, #272219 70%)' },
  grid: { background: 'linear-gradient(#ff7a5555 1px, transparent 1px) 0 0 / 6px 6px, linear-gradient(90deg, #ff7a5555 1px, transparent 1px) 0 0 / 6px 6px, #272219' },
};
const MOTION_SAMPLES: Record<typeof MOTIONS[number][0], CSSProperties> = {
  none: { background: '#272219' },
  starlight: { background: 'radial-gradient(circle at 20% 30%, #fff 0.8px, transparent 1.2px), radial-gradient(circle at 70% 60%, #fff 0.8px, transparent 1.2px), radial-gradient(circle at 45% 80%, #ffe0d2 0.8px, transparent 1.2px), #272219' },
  'light-lines': { background: 'repeating-linear-gradient(120deg, transparent 0 5px, #ff7a5566 5px 6px), #272219' },
};

/**
 * A scene's three screens (owner, 14 Dec 2026): which one the canvas shows, and for the intro and the results whether
 * they have their own look (background, colours, a round graphic behind it). Their text boxes and pictures are added on
 * the canvas while that screen is shown.
 */
export function SceneScreenFields({ stage, screen, setScreen, edit, readOnly, fixed = false }: {
  stage: Stage; screen: ScreenChoice; setScreen?: (screen: ScreenChoice) => void; readOnly: boolean;
  /** One screen only (a step's panel): no choice of screen, no line about it. */ fixed?: boolean;
  edit: (update: (stage: Stage) => Stage, field: string) => void;
}) {
  const s = useTexts('scene-screens'); const look = useTexts('editor-look'); const panel = useTexts('scene-panel');
  const ownId = useId();
  const own = screenLook(stage, screen);
  const choices = [{ value: 'play' as const, label: s('play') }, ...(hasIntro(stage) ? [{ value: 'intro' as const, label: s('intro') }] : []), ...(hasResults(stage) ? [{ value: 'results' as const, label: s('results') }] : [])];
  const set = (patch: Partial<SceneScreenLook>, field: string) => {
    if (screen === 'play') return;
    edit(current => {
      const next = { ...screenLook(current, screen), ...patch } as Record<string, unknown>;
      for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
      return withScreen(current, screen, next as SceneScreenLook);
    }, `screen-${screen}-${field}`);
  };
  const color = (key: 'background' | 'background2', value: string | undefined) => {
    const colors = { ...own?.colors, [key]: value };
    if (!value) delete colors[key];
    set({ colors: Object.keys(colors).length ? colors : undefined }, 'colors');
  };
  return <div className="scene-screen-fields">
    {!fixed && setScreen && <><Segmented label={s('screen')} value={screen} choices={choices} onChange={setScreen} />
    <p className="hint">{s(screen === 'play' ? 'playHint' : own ? 'ownHint' : 'sameHint')}</p></>}
    {screen !== 'play' && <>
      <div className="item-switch"><span id={ownId}>{s(screen === 'intro' ? 'ownIntro' : 'ownResults')}</span>
        <button type="button" role="switch" className="ui-switch ui-press" aria-checked={Boolean(own)} aria-labelledby={ownId} disabled={readOnly}
          onClick={() => edit(current => withScreen(current, screen, screenLook(current, screen) ? undefined : {}), `screen-${screen}`)} /></div>
      {own && <>
        <label className="ed-inline">{look('background')}<Dropdown value={own.background ?? ''} disabled={readOnly}
          onChange={value => set({ background: (value || undefined) as SceneScreenLook['background'] }, 'background')}
          options={[{ value: '', label: s('sameAsScene'), sample: SAME_SAMPLE }, ...BACKGROUNDS.map(([value, key]) => ({ value, label: look(key), sample: BACKGROUND_SAMPLES[value] }))]} /></label>
        <label className="ed-inline">{look('backgroundMotion')}<Dropdown value={own.backgroundMotion ?? ''} disabled={readOnly}
          onChange={value => set({ backgroundMotion: (value || undefined) as SceneScreenLook['backgroundMotion'] }, 'motion')}
          options={[{ value: '', label: s('sameAsScene'), sample: SAME_SAMPLE }, ...MOTIONS.map(([value, key]) => ({ value, label: look(key), sample: MOTION_SAMPLES[value] }))]} /></label>
        <div className="scene-screen-colors">
          {(['background', 'background2'] as const).map(key => <div key={key} className="scene-screen-color">
            <ColorPicker opaque label={s(key === 'background' ? 'colour1' : 'colour2')} value={own.colors?.[key] ?? '#1f1b16'} onChange={value => color(key, value)}>
              <span>{s(key === 'background' ? 'colour1' : 'colour2')}</span></ColorPicker>
            {own.colors?.[key] && !readOnly && <button type="button" className="icon-button ui-press" aria-label={s('colourReset', { name: s(key === 'background' ? 'colour1' : 'colour2') })} title={s('sameAsScene')}
              onClick={() => color(key, undefined)}><Icon name="rotate-ccw" size={14} /></button>}
          </div>)}
        </div>
        <Segmented cards label={s('graphic')} value={own.graphic ?? 'none'}
          choices={[{ value: 'none', icon: 'ban', label: s('noGraphic'), hint: s('noGraphicHint') }, ...ROUND_GRAPHIC_CHOICES.map(([value, icon]) => ({ value, icon, label: panel(`roundGraphic_${value}`), hint: panel(`roundGraphic_${value}Hint`) }))]}
          onChange={value => set({ graphic: value === 'none' ? undefined : value }, 'graphic')} />
      </>}
    </>}
  </div>;
}
