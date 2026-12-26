import { useState } from 'react';
import { DRAW_IDEA_LANGUAGES, DRAW_IDEAS, type DrawTogetherSettings } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { Dialog } from '../../ui/dialog.js';
import { Segmented } from '../../editor/controls/segmented.js';
import { StepperRow } from '../../ui/stepper-row.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { translate } from '../../i18n/texts.js';
import { IdeaList } from './idea-list.js';
import { say } from './words.js';

type Change = (next: DrawTogetherSettings, field: string) => void;
type Props = { settings: DrawTogetherSettings; onChange: Change };

/** Draw together's settings in the set-up window (page 54, boards 26 and 27) and in the scene's own panel. */
export type TogetherPart = 'paper' | 'sees' | 'moving' | 'scenes' | 'choices' | 'drawing';
/** `only`: the part behind one button of the set-up window (canvas page 67). */
export function TogetherFields({ settings, only, onChange }: Props & { only?: TogetherPart }) {
  const set = (next: Partial<DrawTogetherSettings>, field: string) => onChange({ ...settings, ...next }, `together-${field}`); const paper = settings.way === 'paper'; const hidden = paper && settings.sees !== 'everything';
  const sec = translate('editor-fields', 'sec'); const on = (part: TogetherPart) => !only || only === part;
  return <div className="dte">
    {on('paper') && <div role="group" aria-label={say('set.way')}><p className="field-title" aria-hidden="true">{say('set.way')}</p><div className="dte-ways">
      <button type="button" aria-pressed={paper} onClick={() => set({ way: 'paper' }, 'way')}><span className="is-paper" aria-hidden="true"><i /><i /><i /><i /></span>{say('set.paper')}</button>
      <button type="button" aria-pressed={!paper} onClick={() => set({ way: 'each', linesUp: false }, 'way')}><span className="is-each" aria-hidden="true"><i /><i /><i /></span>{say('set.each')}</button></div></div>}
    {on('sees') && paper && <Segmented label={say('set.sees')} value={settings.sees} onChange={sees => set({ sees, ...(sees === 'everything' ? { linesUp: false } : {}) }, 'sees')}
      choices={[{ value: 'everything', label: say('set.everything') }, { value: 'edge', label: say('set.edge') }, { value: 'nothing', label: say('set.nothing') }]} />}
    {on('moving') && <SwitchRow label={say('set.moving')} hint={say('set.movingHint')} on={settings.moving} onChange={moving => set({ moving }, 'moving')} />}
    {on('scenes') && paper && <StepperRow label={say('set.scenes')} value={settings.scenes} min={1} max={5} onChange={scenes => set({ scenes: Math.round(scenes) }, 'scenes')} />}
    {on('drawing') && <StepperRow label={say(paper && settings.scenes > 1 ? 'set.perScene' : 'set.toDraw')} unit={sec} value={settings.drawSeconds} min={15} max={300} step={15} onChange={value => set({ drawSeconds: Math.round(value) }, 'draw')} />}
    {on('choices') && <StepperRow label={say('set.choices')} value={settings.choices} min={2} max={5} onChange={choices => set({ choices: Math.round(choices) }, 'choices')} />}
    {on('drawing') && <><StepperRow label={say('set.toGuess')} unit={sec} value={settings.guessSeconds} min={20} max={180} step={5} onChange={value => set({ guessSeconds: Math.round(value) }, 'guess')} />
    <Segmented label={say('set.decides')} value={settings.decides} onChange={decides => set({ decides }, 'decides')} choices={[{ value: 'host', label: say('set.host') }, { value: 'drawers', label: say('set.drawers') }]} /></>}
    {on('sees') && <SwitchRow label={say('set.linesUp')} hint={say('set.linesUpHint')} on={hidden && settings.linesUp} disabled={!hidden} onChange={linesUp => set({ linesUp }, 'lines-up')} />}
  </div>;
}

/** The game's own drawing ideas (board 28), whether ready-made ones fill up, and a look at those. */
export function TogetherIdeas({ settings, onChange }: Props) {
  const [look, setLook] = useState(false); const language = settings.wordLanguage ?? 'en'; const ready = DRAW_IDEAS[language]; const fill = settings.fill !== false;
  const names = { en: 'langEn', nl: 'langNl', de: 'langDe', ro: 'langRo' } as const;
  return <div className="dte">
    <IdeaList big title={say('ideas.own')} ideas={settings.ideas ?? []} fill={fill} choices={settings.choices} fillHint={say('ideas.fillGame')}
      onIdeas={ideas => { const { ideas: _old, ...rest } = settings; onChange(ideas.length ? { ...rest, ideas } : rest, 'together-ideas'); }}
      onFill={on => { const { fill: _old, ...rest } = settings; onChange(on ? rest : { ...rest, fill: false }, 'together-fill'); }} />
    {fill && <><div className="dte-ready"><Icon name="brush" size={20} /><span><b>{say('ideas.ready', { count: ready.length })}</b><small>{ready.slice(4, 6).join(', ')}…</small></span>
      <button type="button" className="small-button" aria-haspopup="dialog" onClick={() => setLook(true)}>{say('ideas.look')}</button></div>
      <Segmented label={say('ideas.language')} value={language} onChange={wordLanguage => onChange({ ...settings, wordLanguage }, 'word-language')} choices={DRAW_IDEA_LANGUAGES.map(value => ({ value, label: translate('editor-fields', names[value]) }))} /></>}
    {look && <Dialog title={say('ideas.ready', { count: ready.length })} onClose={() => setLook(false)}><ul className="dte-all">{ready.map(idea => <li key={idea}>{idea}</li>)}</ul></Dialog>}
  </div>;
}

/** What every moment of the round is worth. */
export function TogetherPoints({ settings, onChange }: Props) {
  const rows = ['gotIt', 'close', 'drawersGotIt', 'drawersClose', 'bet', ...(settings.linesUp ? ['linesUp' as const] : [])] as const; const pts = translate('editor-fields', 'pts');
  return <div className="dte">{rows.map(key => <StepperRow key={key} label={say(`points.${key}`)} unit={pts} min={0} max={1000} value={settings.points[key]} onChange={value => onChange({ ...settings, points: { ...settings.points, [key]: Math.round(value) } }, `together-points-${key}`)} />)}</div>;
}
