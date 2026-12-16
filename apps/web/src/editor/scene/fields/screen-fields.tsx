import { useId } from 'react';
import type { SceneScreenLook } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { Segmented } from '../../controls/segmented.js';
import { ColorPicker } from '../../../ui/color-picker.js';
import { Icon } from '../../controls/icons.js';
import { ROUND_GRAPHIC_CHOICES } from '../inspector.js';
import type { Stage } from '../../model.js';
import { hasIntro, hasResults, screenLook, withScreen, type ScreenChoice } from '../scene-screens.js';

const BACKGROUNDS = [['gradient', 'bGradient'], ['solid', 'bSolid'], ['dots', 'bDots'], ['stripes', 'bStripes'], ['glow', 'bGlow'], ['grid', 'bGrid']] as const;
const MOTIONS = [['none', 'motionOff'], ['starlight', 'motionStars'], ['light-lines', 'motionLines']] as const;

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
        <label className="ed-inline">{look('background')}<select value={own.background ?? ''} disabled={readOnly}
          onChange={event => set({ background: (event.currentTarget.value || undefined) as SceneScreenLook['background'] }, 'background')}>
          <option value="">{s('sameAsScene')}</option>
          {BACKGROUNDS.map(([value, key]) => <option key={value} value={value}>{look(key)}</option>)}
        </select></label>
        <label className="ed-inline">{look('backgroundMotion')}<select value={own.backgroundMotion ?? ''} disabled={readOnly}
          onChange={event => set({ backgroundMotion: (event.currentTarget.value || undefined) as SceneScreenLook['backgroundMotion'] }, 'motion')}>
          <option value="">{s('sameAsScene')}</option>
          {MOTIONS.map(([value, key]) => <option key={value} value={value}>{look(key)}</option>)}
        </select></label>
        <div className="scene-screen-colors">
          {(['background', 'background2'] as const).map(key => <div key={key} className="scene-screen-color">
            <ColorPicker opaque label={s(key === 'background' ? 'colour1' : 'colour2')} value={own.colors?.[key] ?? '#1c1b25'} onChange={value => color(key, value)}>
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
