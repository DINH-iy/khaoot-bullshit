import { useState } from 'react';
import { useTexts } from '../../../i18n/texts.js';
import { ScenePicker } from '../../controls/scene-picker.js';
import { useModal } from '../../minigame/wall.js';
import { addConnectedScene, optionsOf, type Stage } from '../../model.js';
import { Chips, SwitchLine, TextBox } from '../settings/atoms.js';
import { Captains, flag, formOf, RouteDecides, RouteOptions, roundOf, RoundShows, setFormOf, setRound, voted } from '../settings/between.js';
import type { SettingContext } from '../settings/context.js';
import { withEarlierRound } from '../settings/rounds.js';
import { TeamRows, TeamSizes, withNames, type Form } from '../settings/team-form.js';
import { s, WordsBox } from './bodies.js';

// The steps of the scenes in between (canvas page 71): texts, a round, a party choice and Pick teams.

/** A title in a big box and the line under it. */
export const TextStep = (context: SettingContext) => <div className="walk-texts"><WordsBox {...context} field="title" line label={s('whatSay')} /><WordsBox {...context} line small label={s('underIt')} /></div>;

export function RoundNameStep(context: SettingContext) {
  const { stage, edit, readOnly } = context; const p = useTexts('scene-panel');
  return <><div className="walk-words is-line"><TextBox label={s('roundCalled')} value={roundOf(stage).name ?? ''} max={40} placeholder={p('roundNamePlaceholder')} readOnly={readOnly} onChange={value => setRound(edit)({ name: value.trim() ? value : undefined }, 'round-name')} /></div>
    {roundOf(stage).style !== 'own' && <RoundShows {...context} />}</>;
}

/** The choices and where they lead. *New scene* asks which kind, makes and connects it; its own steps come after these. */
export function RoutesStep(context: SettingContext) {
  const { definition, node, change, later } = context; const [making, setMaking] = useState<string>();
  return <><RouteOptions {...context} titled={false} onNew={setMaking} />
    {making !== undefined && <NewScene label={s('newFor', { name: optionsOf(node).find(option => option.key === making)?.label ?? '' })} onClose={() => setMaking(undefined)}
      onPick={({ type, variant }) => { const added = addConnectedScene(definition, type, node.key, making, variant); setMaking(undefined); change(withEarlierRound(added.definition, added.key), undefined, [added.key]); later?.(added.key); }} />}</>;
}
function NewScene({ label, onPick, onClose }: { label: string; onPick: Parameters<typeof ScenePicker>[0]['onPick']; onClose: () => void }) {
  const box = useModal();
  return <dialog ref={box} className="walk-pick" aria-label={label} onKeyDown={event => event.stopPropagation()} onCancel={event => { if (event.target !== event.currentTarget) return; event.preventDefault(); event.stopPropagation(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <ScenePicker label={label} onPick={onPick} onCancel={onClose} /></dialog>;
}
export function DecideStep(context: SettingContext) {
  const { stage, edit, readOnly } = context; const c = useTexts('scene-calm'); const decide = stage['decide'] as { tie?: string };
  return <><RouteDecides {...context} />{voted(stage) && <Chips titled label={s('aTie')} value={decide.tie === 'host' ? 'host' : 'random'} readOnly={readOnly} choices={[{ value: 'random', label: c('chance') }, { value: 'host', label: c('youPick') }]} onChange={tie => edit(current => ({ ...current, decide: { ...(current['decide'] as object), tie } }), 'tie')} />}</>;
}

export function TeamsStep({ stage, edit, readOnly }: SettingContext) {
  const form = formOf(stage); const set = setFormOf(edit);
  return <><div className="walk-track"><TeamSizes many={false} titled={false} form={form} onChange={next => set(withNames(next))} readOnly={readOnly} /></div><TeamRows titled={false} form={form} onChange={set} readOnly={readOnly} /><p className="calm-note walk-under">{s('sizesNote')}</p></>;
}
export const CaptainsStep = (context: SettingContext) => <><Captains {...context} /><p className="calm-note walk-under">{s('captainNote')}</p></>;
export function AfterTeamsStep({ stage, edit, readOnly }: SettingContext) {
  const form = formOf(stage); const own = (key: 'naming' | 'colors') => (on: boolean) => { const next: Record<string, unknown> = { ...form }; if (on) next[key] = 'teams'; else delete next[key]; setFormOf(edit)(next as Form); };
  return <div className="walk-switches"><SwitchLine label={s('nextInTeams')} on={(stage as Stage)['follow'] === true} readOnly={readOnly} onChange={flag(edit, 'follow')} />
    <SwitchLine label={s('ownName')} on={form.naming === 'teams'} readOnly={readOnly} onChange={own('naming')} /><SwitchLine label={s('ownColour')} on={form.colors === 'teams'} readOnly={readOnly} onChange={own('colors')} /></div>;
}
