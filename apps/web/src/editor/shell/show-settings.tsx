import { useRef, useState } from 'react';
import { RoundSoundControls } from '../../room-extras/audio-controls.js';
import { type GameRoomSettings, AWARD_SECONDS, resolveTheme, sceneMediaUrl } from '@party/contracts';
import { MediaLibraryDialog } from '../scene/fields/media-field.js';
import { Segmented } from '../controls/segmented.js';
import { layerOf } from '../look/layer.js';
import { AwardList } from '../end-screen/awards.js';
import { endScreenEdits } from '../end-screen/edits.js';
import { WheelTest } from './wheel-test.js';
import { uniqueKey, type Definition } from '../model.js';
import { Section } from '../controls/section.js';
import { Swatches } from '../controls/swatches.js';
import { translate, useTexts } from '../../i18n/texts.js';
import { unknownGames } from '../scene/placeholder-check.js';
import { Icon } from '../controls/icons.js';
import { StepperRow } from '../../ui/stepper-row.js';
import { SettingRow } from './room-start-settings.js';
import { WheelDisc } from '../../room-extras/show-extras.js';

type Change = (next: Definition, group?: string) => void;
export interface Wheel { key: string; title: string; entries: { key: string; label: string }[]; removePicked: boolean; spinSeconds: number; colors?: string[] }
export const wheelsOf = (definition: Definition) => (definition['wheels'] as Wheel[] | undefined) ?? [];
export const withWheels = (definition: Definition, wheels: Wheel[]): Definition => { const next = { ...definition }; if (wheels.length) next['wheels'] = wheels; else delete next['wheels']; return next; };

/** Wheels of fortune for this game: entries, whether a picked entry leaves the wheel, and how long it spins. */
export function WheelSettings({ definition, onChange, problems = [] }: { definition: Definition; onChange: Change; problems?: string[] }) {
  const room = definition['room'] as GameRoomSettings | undefined;
  const wheels = wheelsOf(definition); const t = useTexts('editor-settings');
  const [chosen, setChosen] = useState<string | undefined>(wheels[0]?.key);
  const wheel = wheels.find(entry => entry.key === chosen) ?? wheels[0];
  const set = (key: string, change: (wheel: Wheel) => Wheel, field: string) => onChange(withWheels(definition, wheels.map(wheel => wheel.key === key ? change(wheel) : wheel)), `wheel:${key}:${field}`);
  const remove = (key: string) => onChange({ ...withWheels(definition, wheels.filter(wheel => wheel.key !== key)),
    // Scenes that spun this wheel no longer spin anything.
    nodes: definition.nodes.map(node => ({ ...node, stages: node.stages.map(stage => { if ((stage['spin'] as { wheel?: string } | undefined)?.wheel !== key) return stage; const copy = { ...stage }; delete copy['spin']; return copy; }) })) });
  // Board DlgWheelNew: + Wheel makes a wheel with three sample entries and chooses it.
  const add = () => { const key = uniqueKey('wheel', wheels.map(wheel => wheel.key)); setChosen(key);
    onChange(withWheels(definition, [...wheels, { key, title: t('newWheel', { number: wheels.length + 1 }), removePicked: true, spinSeconds: 5,
      entries: [{ key: 'entry-1', label: t('sample1') }, { key: 'entry-2', label: t('sample2') }, { key: 'entry-3', label: t('sample3') }] }])); };
  // Board DlgWheels: the wheels on the left (+ Wheel under them), the chosen one on the right.
  return <Section title={t('wheels')} memory="Wheels of fortune" problems={problems} summary={wheels.length ? wheels.map(wheel => wheel.title).join(', ') : t('none')}>
    {!wheels.length && <p className="hint">{t('wheelsHint')}</p>}
    <div className="wheels-panes">
      <div className="wheels-list" role="group" aria-label={t('wheelsList')}>
        {wheels.map(entry => { const used = scenesSpinning(definition, entry.key);
          return <button key={entry.key} type="button" aria-pressed={entry.key === wheel?.key} onClick={() => setChosen(entry.key)}>
            <strong>{entry.title || t('thisWheel')}</strong><small>{used.length ? t('wheelLine', { count: entry.entries.length, scenes: used.join(', ') }) : t('notUsed')}</small></button>; })}
        <button type="button" className="wheels-add" disabled={wheels.length >= 10} title={t('addWheel')} onClick={add}><Icon name="plus" size={14} />{t('wheelPlus')}</button>
      </div>
      {wheel && <div className="wheels-detail" key={wheel.key}>
        <RoundSoundControls wheelsOnly value={room?.eventCues} onChange={eventCues => onChange({
          ...definition, room: { ...room, eventCues },
        }, 'room')} />
        <WheelFields definition={definition} wheel={wheel} set={(change, field) => set(wheel.key, change, field)} onRemove={() => remove(wheel.key)} />
      </div>}
    </div>
  </Section>;
}

/** The scenes that spin a wheel, by their names. */
function scenesSpinning(definition: Definition, key: string) {
  return definition.nodes.filter(node => node.stages.some(stage => (stage['spin'] as { wheel?: string } | undefined)?.wheel === key)).map(node => node.stages[0]?.prompt ?? node.key);
}

/** One wheel's name, entries, whether a picked entry leaves the wheel, its spin time, its colours, and a test spin. */
function WheelFields({ definition, wheel, set, onRemove }: { definition: Definition; wheel: Wheel; set: (change: (wheel: Wheel) => Wheel, field: string) => void; onRemove?: () => void }) {
  const [testing, setTesting] = useState(false); const t = useTexts('editor-settings');
  // Without its own colours a wheel uses the game's answer colours (the look's), which are also where own colours start.
  const gameColors = resolveTheme(layerOf(definition, { kind: 'game' }).theme).colors.answers;
  const colors = wheel.colors;
  const setColors = (next: string[] | undefined) => set(current => { const copy = { ...current }; if (next) copy.colors = next; else delete copy.colors; return copy; }, 'colors');
  const used = scenesSpinning(definition, wheel.key);
  const focusNew = useRef(false);
  return <>
    <div className="wheel-top">
      <div className="wheel-top-fields">
        <label>{t('name')}<input value={wheel.title} maxLength={80} onChange={event => set(current => ({ ...current, title: event.target.value }), 'title')} /></label>
        <p className="wheel-used">{used.length ? t('usedIn', { scenes: used.join(', ') }) : t('notUsed')}</p>
      </div>
      <div className="wheel-drawing" aria-hidden="true"><WheelDisc entries={wheel.entries.map(entry => entry.label)} index={0} seconds={wheel.spinSeconds} spinKey="still" colors={colors ?? gameColors} still /></div>
    </div>
    <p className="field-title wheel-entries-head"><span>{t('entries')}</span><span>{t('entriesCount', { count: wheel.entries.length })}</span></p>
    <div className="wheel-entries">{wheel.entries.map((entry, position) => <div key={entry.key} className="wheel-entry">
      <i style={{ background: (colors ?? gameColors)[position % (colors ?? gameColors).length] }} aria-hidden="true" />
      <input data-placeholders="" aria-label={t('entryOf', { number: position + 1, wheel: wheel.title })} value={entry.label} maxLength={80}
        ref={position === wheel.entries.length - 1 && focusNew.current ? node => { if (node) { focusNew.current = false; node.focus(); node.select(); } } : undefined}
        onChange={event => set(current => ({ ...current, entries: current.entries.map(item => item.key === entry.key ? { ...item, label: event.target.value } : item) }), `entry-${entry.key}`)} />
      <button className="wheel-entry-remove" disabled={wheel.entries.length <= 2} aria-label={t('removeEntry', { number: position + 1, wheel: wheel.title })} title={t('removeEntry', { number: position + 1, wheel: wheel.title })}
        onClick={() => set(current => ({ ...current, entries: current.entries.filter(item => item.key !== entry.key) }), 'entries')}><Icon name="x" size={12} /></button></div>)}
      {/* Board DlgEntryNew: + Entry adds an empty entry, ready to type. */}
      <button className="wheel-entry-add" disabled={wheel.entries.length >= 40} onClick={() => { focusNew.current = true; set(current => ({ ...current, entries: [...current.entries, { key: uniqueKey('entry', current.entries.map(item => item.key)), label: '' }] }), 'entries'); }}>{t('addEntry')}</button>
    </div>
    {unknownGames(definition, wheel.entries.map(entry => entry.label)).length > 0 && <p className="hint warn" role="status">
      {translate('placeholders', 'unknownGame', { names: unknownGames(definition, wheel.entries.map(entry => entry.label)).map(name => `“${name}”`).join(', ') })}</p>}
    <label className="choice wheel-switch"><input type="checkbox" checked={wheel.removePicked} onChange={event => set(current => ({ ...current, removePicked: event.target.checked }), 'remove')} />{t('removePicked')}</label>
    <div className="wheel-bottom">
      <Segmented label={t('sliceColours')} value={colors ? 'own' : 'game'} choices={[{ value: 'game', label: t('gameColours') }, { value: 'own', label: t('ownColours') }]}
        onChange={value => setColors(value === 'own' ? gameColors.slice(0, Math.max(2, Math.min(8, gameColors.length))) : undefined)} />
      <StepperRow label={t('spinTime')} value={wheel.spinSeconds} min={2} max={15} unit="s" onChange={value => set(current => ({ ...current, spinSeconds: value }), 'seconds')} />
    </div>
    {colors && <Swatches colors={colors} name={position => t('sliceColour', { number: position + 1, wheel: wheel.title })} removeName={position => t('removeSlice', { number: position + 1 })} addName={t('addSlice')} suggestions={gameColors} onChange={setColors} />}
    <div className="wheel-actions">
      <button type="button" className="small-button with-icon" onClick={() => setTesting(true)}><Icon name="play" size={14} />{t('testSpin')}</button>
      {onRemove && <button type="button" className="small-button wheel-remove" aria-label={`${t('removeWheel')}: ${wheel.title || t('thisWheel')}`} onClick={onRemove}><Icon name="trash-2" size={14} />{t('removeWheel')}</button>}
    </div>
    {testing && <WheelTest definition={definition} wheel={wheel} onClose={() => setTesting(false)} />}
  </>;
}

/**
 * The end-of-game show: which awards appear, in which order, each with its own title if
 * wanted; "best in one scene" names its scene. Awards without anything to show are skipped
 * by themselves. Older games keep a plain list of rules; it becomes this list when edited.
 */
export function FinaleSettings({ definition, onChange, problems = [] }: { definition: Definition; onChange: Change; problems?: string[] }) {
  const t = useTexts('editor-settings'); const e = useTexts('end-screen'); const [choosingPicture, setChoosingPicture] = useState(false); const [choosingSong, setChoosingSong] = useState(false);
  const edits = endScreenEdits(definition, onChange); const { finale, setLook, awards, auto, seconds, setPace } = edits;
  return <Section title={t('awards')} memory="End-of-game awards" problems={problems} summary={awards.length ? t('awardCount', { count: awards.length }) : t('none')}>
    {/* Every game ends on the end screen (owner, 14 Dec 2026): it cannot be removed, its title, confetti and picture can change. */}
    <div className="end-screen-fields" role="group" aria-label={e('heading')}>
      <p className="hint">{e('hint')}</p>
      <label>{e('title')}<input value={finale?.title ?? ''} maxLength={80} placeholder={e('titlePlaceholder', { title: definition.title })}
        onChange={event => setLook({ title: event.target.value.trimStart() || undefined })} /></label>
      <label className="choice"><input type="checkbox" checked={finale?.confetti !== false} onChange={event => setLook({ confetti: event.target.checked ? undefined : false })} />{e('confetti')}</label>
      <div className="end-screen-picture">
        {finale?.picture ? <img src={sceneMediaUrl(finale.picture.id)} alt={e('picture')} /> : <span className="end-screen-picture-none"><Icon name="image" size={18} /></span>}
        <span>{e('picture')}<small>{e('pictureHint')}</small></span>
        <button type="button" className="small-button" onClick={() => setChoosingPicture(true)}>{e(finale?.picture ? 'changePicture' : 'choosePicture')}</button>
        {finale?.picture && <button type="button" className="icon-button danger-icon" aria-label={e('removePicture')} title={e('removePicture')} onClick={() => setLook({ picture: undefined })}><Icon name="trash-2" size={14} /></button>}
      </div>
      {choosingPicture && <MediaLibraryDialog only="image" current={finale?.picture?.id} title={e('choosePicture')}
        onPick={item => { setLook({ picture: { id: item.id, kind: 'image' } }); setChoosingPicture(false); }} onClose={() => setChoosingPicture(false)} />}
      {/* The background music on the end screen, and whether it dips under the drumroll and fanfare (owner, 16 Dec 2026). */}
      <Segmented label={e('music')} value={edits.music} choices={[{ value: 'keep', label: e('musicKeep') }, { value: 'quiet', label: e('musicQuiet') }, { value: 'stop', label: e('musicStop') }, { value: 'own', label: e('musicOwn') }]}
        onChange={value => { if (value === 'own') setChoosingSong(true); else setLook({ music: value === 'keep' ? undefined : value }); }} />
      {finale?.music && typeof finale.music === 'object' && <div className="end-screen-picture">
        <span className="end-screen-picture-none"><Icon name="music" size={18} /></span><span>{e('musicOwn')}</span>
        <button type="button" className="small-button" onClick={() => setChoosingSong(true)}>{e('changeSong')}</button></div>}
      {choosingSong && <MediaLibraryDialog only="audio" current={finale?.music && typeof finale.music === 'object' ? finale.music.id : undefined} title={e('chooseSong')}
        onPick={item => { setLook({ music: { id: item.id, kind: 'audio' } }); setChoosingSong(false); }} onClose={() => setChoosingSong(false)} />}
      <label className="choice"><input type="checkbox" checked={finale?.dip !== false} onChange={event => setLook({ dip: event.target.checked ? undefined : false })} />{e('dip')}</label>
    </div>
    <p className="hint">{t('awardsHint')}</p>
    <AwardList definition={definition} edits={edits} />
    <p className="hint">{t('awardsDrag')}</p>
    {awards.length > 1 && <div className="room-rows">
      <SettingRow label={t('awardsAuto')} hint={t('awardsAutoHint')} on={auto} changed={!auto || seconds !== AWARD_SECONDS.standard}
        onChange={on => setPace({ auto: on })}>
        <StepperRow label={t('awardSeconds')} value={seconds} min={AWARD_SECONDS.min} max={AWARD_SECONDS.max} unit="s" onChange={next => setPace({ seconds: next })} />
      </SettingRow>
    </div>}
  </Section>;
}
