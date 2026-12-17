import { useEffect, useRef, useState } from 'react';
import { RoundSoundControls } from '../../room-extras/audio-controls.js';
import { type GameRoomSettings, AWARD_RULES as RULES, AWARD_SECONDS, FINALE_STATS, resolveTheme, sceneMediaUrl, TEXT_DEFAULTS, type AwardRule, type FinaleLook, type FinaleStat, type TextKey } from '@party/contracts';
import { MediaLibraryDialog } from '../scene/fields/media-field.js';
import { Segmented } from '../controls/segmented.js';
import { layerOf } from '../look/layer.js';
import { WheelTest } from './wheel-test.js';
import { uniqueKey, updateStage, type Definition, type Node, type Stage } from '../model.js';
import { Section } from '../controls/section.js';
import { Dropdown } from '../../ui/dropdown.js';
import { Swatches } from '../controls/swatches.js';
import { translate, useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { unknownGames } from '../scene/placeholder-check.js';
import { Icon } from '../controls/icons.js';
import { StepperRow } from '../../ui/stepper-row.js';
import { SettingRow } from './room-start-settings.js';
import { STAT_ICON, WheelDisc } from '../../room-extras/show-extras.js';

type Change = (next: Definition, group?: string) => void;
interface Wheel { key: string; title: string; entries: { key: string; label: string }[]; removePicked: boolean; spinSeconds: number; colors?: string[] }
const wheelsOf = (definition: Definition) => (definition['wheels'] as Wheel[] | undefined) ?? [];
const withWheels = (definition: Definition, wheels: Wheel[]): Definition => { const next = { ...definition }; if (wheels.length) next['wheels'] = wheels; else delete next['wheels']; return next; };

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
 * A Wheel of fortune scene (board SceneTypeWheel): which of the game's wheels it spins, that wheel's slices (a row each:
 * grip, colour, name, remove; + Add slice) and a Test spin. The wheel itself lives in Game settings, so a change here
 * changes it for every scene that spins it; its name, colours and spin time are set there.
 */
export function WheelOfScene({ definition, stage, onChange, onStage }: { definition: Definition; stage: Stage; onChange: Change; onStage: (change: (current: Stage) => Stage) => void }) {
  const wheels = wheelsOf(definition); const key = (stage['spin'] as { wheel?: string } | undefined)?.wheel;
  const wheel = wheels.find(entry => entry.key === key); const t = useTexts('editor-settings'); const panel = useTexts('scene-panel');
  const [testing, setTesting] = useState(false); const [dragged, setDragged] = useState<number | null>(null); const focusNew = useRef(false);
  if (!wheel) return <p className="hint warn">{t('wheelMissing')}</p>;
  const set = (change: (current: Wheel) => Wheel, field: string) => onChange(withWheels(definition, wheels.map(entry => entry.key === wheel.key ? change(entry) : entry)), `wheel:${wheel.key}:${field}`);
  const colors = wheel.colors ?? resolveTheme(layerOf(definition, { kind: 'game' }).theme).colors.answers;
  const entries = wheel.entries;
  const move = (from: number, to: number) => {
    if (to < 0 || to >= entries.length || from === to) return;
    set(current => { const next = [...current.entries]; const [entry] = next.splice(from, 1); next.splice(to, 0, entry!); return { ...current, entries: next }; }, 'entries');
  };
  return <fieldset className="wheel-scene-fields answer-rows"><legend className="visually-hidden">{t('theWheel')}</legend>
    <label>{panel('whichWheel')}<Dropdown value={wheel.key} onChange={value => onStage(current => ({ ...current, spin: { ...(current['spin'] as object), wheel: value } }))}
      options={wheels.map(entry => ({ value: entry.key, label: panel('wheelSlices', { wheel: entry.title || t('thisWheel'), count: entry.entries.length }) }))} /></label>
    {/* How long the result stays in the corner (owner, 16 Dec 2026: set on the Wheel of fortune scene too, before the game). */}
    <label>{t('wheelNote')}<Dropdown value={(stage['spin'] as { note?: string }).note ?? 'host'} onChange={note => onStage(current => {
      const { note: _old, ...rest } = current['spin'] as { wheel: string; note?: string };
      return { ...current, spin: note === 'host' ? rest : { ...rest, note } };
    })} options={[{ value: 'host', label: t('wheelNoteHost') }, { value: 'round', label: t('wheelNoteRound') }, { value: 'once', label: t('wheelNoteOnce') }, { value: 'never', label: t('wheelNoteNever') }]} /></label>
    <p className="field-title wheel-entries-head"><span>{panel('slices')}</span><span>{panel('editsEverywhere')}</span></p>
    {entries.map((entry, position) => <div key={entry.key} className={`option-row answer-row team-row${dragged === position ? ' dragging' : ''}`}
      onDragOver={event => { if (dragged !== null && dragged !== position) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; } }}
      onDrop={event => { event.preventDefault(); if (dragged !== null) move(dragged, position); setDragged(null); }}>
      <button type="button" className="answer-grip" draggable aria-label={panel('moveSlice', { number: position + 1 })}
        onDragStart={event => { setDragged(position); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(position)); }} onDragEnd={() => setDragged(null)}
        onKeyDown={event => { if (event.key === 'ArrowUp') { event.preventDefault(); move(position, position - 1); } else if (event.key === 'ArrowDown') { event.preventDefault(); move(position, position + 1); } }}><Icon name="grip" size={14} /></button>
      <span className="team-dot" aria-hidden="true" style={{ background: colors[position % colors.length] }} />
      <input data-placeholders="" aria-label={t('entryOf', { number: position + 1, wheel: wheel.title })} value={entry.label} maxLength={80}
        ref={position === entries.length - 1 && focusNew.current ? node => { if (node) { focusNew.current = false; node.focus(); } } : undefined}
        onChange={event => set(current => ({ ...current, entries: current.entries.map(item => item.key === entry.key ? { ...item, label: event.target.value } : item) }), `entry-${entry.key}`)} />
      <button type="button" className="icon-button danger-icon" disabled={entries.length <= 2} aria-label={t('removeEntry', { number: position + 1, wheel: wheel.title })}
        onClick={() => set(current => ({ ...current, entries: current.entries.filter(item => item.key !== entry.key) }), 'entries')}><Icon name="x" size={14} /></button>
    </div>)}
    <button type="button" className="small-button team-add" disabled={entries.length >= 40}
      onClick={() => { focusNew.current = true; set(current => ({ ...current, entries: [...current.entries, { key: uniqueKey('entry', current.entries.map(item => item.key)), label: '' }] }), 'entries'); }}>
      <Icon name="plus" size={14} />{panel('addSlice')}</button>
    <p className="hint">{panel('wheelsLive')}</p>
    <button type="button" className="small-button with-icon wheel-test-wide" onClick={() => setTesting(true)}><Icon name="play" size={14} />{panel('testSpin')}</button>
    {testing && <WheelTest definition={definition} wheel={wheel} onClose={() => setTesting(false)} />}
  </fieldset>;
}

/** On a scene: spin one of the game's wheels here, or stop showing the last result. */
export function SpinFields({ definition, node, index, onChange }: { definition: Definition; node: Node; index: number; onChange: Change }) {
  const wheels = wheelsOf(definition); const stage = node.stages[index]!; const spin = (stage['spin'] as { wheel?: string } | undefined)?.wheel ?? ''; const t = useTexts('editor-settings');
  if (!wheels.length) return null;
  const edit = (change: (current: Stage) => Stage) => onChange(updateStage(definition, node.key, index, change));
  return <fieldset><legend>{t('wheelOfFortune')}</legend>
    <label>{t('onThisScene')}<Dropdown value={spin} onChange={wheel => edit(current => { const copy = { ...current }; if (wheel) copy['spin'] = { wheel }; else delete copy['spin']; return copy; })}
      options={[{ value: '', label: t('noWheel') }, ...wheels.map(wheel => ({ value: wheel.key, label: t('hostSpins', { wheel: wheel.title }) }))]} /></label>
    {spin && <label>{t('wheelNote')}<Dropdown value={(stage['spin'] as { note?: string }).note ?? 'host'} onChange={note => edit(current => {
      const { note: _old, ...rest } = current['spin'] as { wheel: string; note?: string };
      return { ...current, spin: note === 'host' ? rest : { ...rest, note } };
    })} options={[{ value: 'host', label: t('wheelNoteHost') }, { value: 'round', label: t('wheelNoteRound') }, { value: 'once', label: t('wheelNoteOnce') }, { value: 'never', label: t('wheelNoteNever') }]} /></label>}
    <label className="choice"><input type="checkbox" checked={Boolean(stage['wheelClear'])} onChange={event => edit(current => { const copy = { ...current }; if (event.target.checked) copy['wheelClear'] = true; else delete copy['wheelClear']; return copy; })} />
      {t('wheelClear')}</label>
  </fieldset>;
}

// How each award is decided (as the server works it out), for the add-an-award popup.
const AWARD_RULES = { winner: 'rWinner', teamWinner: 'rTeamWinner', mostCorrect: 'rMostCorrect', mostWrong: 'rMostWrong', fastest: 'rFastest', slowest: 'rSlowest', mostVotes: 'rMostVotes',
  minigameChamp: 'rMinigameChamp', luckiest: 'rLuckiest', mostReactions: 'rMostReactions', scene: 'rScene', fewest: 'rFewest' } as const satisfies Record<AwardRule, TextKeyOf<'editor-settings'>>;
interface Award { rule: AwardRule; title?: string; nodeKey?: string }
/**
 * The end-of-game show: which awards appear, in which order, each with its own title if
 * wanted; "best in one scene" names its scene. Awards without anything to show are skipped
 * by themselves. Older games keep a plain list of rules; it becomes this list when edited.
 */
export function FinaleSettings({ definition, onChange, problems = [] }: { definition: Definition; onChange: Change; problems?: string[] }) {
  const finale = definition['finale'] as { stats?: FinaleStat[]; awards?: Award[]; auto?: boolean; seconds?: number } & FinaleLook | undefined; const t = useTexts('editor-settings');
  const e = useTexts('end-screen'); const [choosingPicture, setChoosingPicture] = useState(false);
  // The end screen's own title, confetti and picture, kept whatever happens to the awards.
  const look: FinaleLook = { ...(finale?.title ? { title: finale.title } : {}), ...(finale?.confetti === false ? { confetti: false } : {}), ...(finale?.picture ? { picture: finale.picture } : {}),
    ...(finale?.music ? { music: finale.music } : {}), ...(finale?.dip === false ? { dip: false } : {}) };
  const [choosingSong, setChoosingSong] = useState(false);
  const musicChoice = !finale?.music ? 'keep' : typeof finale.music === 'string' ? finale.music : 'own';
  const setLook = (change: Partial<Record<keyof FinaleLook, unknown>>) => {
    const next: Record<string, unknown> = { ...finale, ...change };
    for (const key of ['title', 'confetti', 'picture', 'music', 'dip'] as const) if (next[key] === undefined || next[key] === '' || ((key === 'confetti' || key === 'dip') && next[key] === true)) delete next[key];
    const copy = { ...definition }; if (Object.keys(next).length) copy['finale'] = next; else delete copy['finale']; onChange(copy, 'finale-look');
  };
  const chosen: Award[] = finale?.awards ?? (finale?.stats ?? [...FINALE_STATS]).map(rule => ({ rule }));
  // How the shared screen moves through them (kept only when not the standard: on, 6 s); the host can change both in the room.
  const cycle = { ...(finale?.auto === false ? { auto: false } : {}), ...(finale?.seconds !== undefined && finale.seconds !== AWARD_SECONDS.standard ? { seconds: finale.seconds } : {}) };
  const set = (awards: Award[], field = 'finale') => onChange({ ...definition, finale: { awards, ...cycle, ...look } }, field);
  const setCycle = (change: { auto?: boolean; seconds?: number }) => {
    const next = { ...cycle, ...change };
    const kept = { ...(next.auto === false ? { auto: false } : {}), ...(next.seconds !== undefined && next.seconds !== AWARD_SECONDS.standard ? { seconds: next.seconds } : {}) };
    onChange({ ...definition, finale: { ...(finale?.awards ? { awards: finale.awards } : finale?.stats ? { stats: finale.stats } : {}), ...kept, ...look } }, 'finale');
  };
  const standard = (rule: AwardRule) => TEXT_DEFAULTS[`stat.${rule}` as TextKey];
  const shown = (award: Award) => award.title || standard(award.rule);
  const update = (position: number, change: Partial<Award>) => set(chosen.map((award, at) => { if (at !== position) return award; const next = { ...award, ...change }; if (!next.title) delete next.title; return next; }), `finale:${position}`);
  // Each statistic once; "best in one scene" as often as wanted.
  const available = RULES.filter(rule => rule === 'scene' || !chosen.some(award => award.rule === rule)); const [picking, setPicking] = useState(false);
  const scenes = definition.nodes.map(node => ({ value: node.key, label: sceneLabel(definition, node.key) }));
  return <Section title={t('awards')} memory="End-of-game awards" problems={problems} summary={chosen.length ? t('awardCount', { count: chosen.length }) : t('none')}>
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
      <Segmented label={e('music')} value={musicChoice} choices={[{ value: 'keep', label: e('musicKeep') }, { value: 'quiet', label: e('musicQuiet') }, { value: 'stop', label: e('musicStop') }, { value: 'own', label: e('musicOwn') }]}
        onChange={value => { if (value === 'own') setChoosingSong(true); else setLook({ music: value === 'keep' ? undefined : value }); }} />
      {finale?.music && typeof finale.music === 'object' && <div className="end-screen-picture">
        <span className="end-screen-picture-none"><Icon name="music" size={18} /></span><span>{e('musicOwn')}</span>
        <button type="button" className="small-button" onClick={() => setChoosingSong(true)}>{e('changeSong')}</button></div>}
      {choosingSong && <MediaLibraryDialog only="audio" current={finale?.music && typeof finale.music === 'object' ? finale.music.id : undefined} title={e('chooseSong')}
        onPick={item => { setLook({ music: { id: item.id, kind: 'audio' } }); setChoosingSong(false); }} onClose={() => setChoosingSong(false)} />}
      <label className="choice"><input type="checkbox" checked={finale?.dip !== false} onChange={event => setLook({ dip: event.target.checked ? undefined : false })} />{e('dip')}</label>
    </div>
    <p className="hint">{t('awardsHint')}</p>
    {/* Board DlgAwards: a list to drag into order (↑ for the keyboard), each award with its drawing, its title to rename in place, what it is for. */}
    <ol className="award-list">{chosen.map((award, position) => <li key={position} draggable onDragStart={event => { event.dataTransfer.setData('text/award', String(position)); event.dataTransfer.effectAllowed = 'move'; }}
      onDragOver={event => { if (event.dataTransfer.types.includes('text/award')) event.preventDefault(); }}
      onDrop={event => { const from = Number(event.dataTransfer.getData('text/award')); if (!Number.isInteger(from) || from === position) return; event.preventDefault();
        const next = [...chosen]; const [moved] = next.splice(from, 1); next.splice(position, 0, moved!); set(next); }}>
      <span className="award-grip" aria-hidden="true"><Icon name="grip" size={14} /></span>
      <span className="award-icon" aria-hidden="true"><Icon name={STAT_ICON[award.rule] ?? 'trophy'} size={16} /></span>
      <div className="award-main">
        <input aria-label={t('awardTitle', { number: position + 1 })} value={award.title ?? ''} placeholder={standard(award.rule)} maxLength={60} onChange={event => update(position, { title: event.target.value })} />
        <small>{award.rule === 'scene' ? t('mostPointsIn') : t(AWARD_RULES[award.rule])}</small>
        {award.rule === 'scene' && <label className="visually-hidden-label"><span className="visually-hidden">Scene of award {position + 1}</span><Dropdown value={award.nodeKey ?? ''} placeholder="Choose a scene" options={scenes} onChange={nodeKey => update(position, { nodeKey })} /></label>}
      </div>
      <button className="icon-button" aria-label={t('moveUp', { award: shown(award) })} disabled={position === 0} onClick={() => { const next = [...chosen]; [next[position - 1], next[position]] = [next[position]!, next[position - 1]!]; set(next); }}>↑</button>
      <button className="icon-button award-remove" aria-label={t('remove', { award: shown(award) })} title={t('remove', { award: shown(award) })} onClick={() => set(chosen.filter((_, at) => at !== position))}><Icon name="x" size={13} /></button></li>)}</ol>
    {chosen.length === 0 && <p className="hint">{t('noAwards')}</p>}
    {available.length > 0 && chosen.length < 16 && <div className="award-add-wrap"><button type="button" className="award-add" aria-expanded={picking} aria-haspopup="dialog" onClick={() => setPicking(!picking)}><Icon name="plus" size={14} />{t('addAward')}</button>
      {picking && <AwardPicker choices={available.map(rule => ({ rule, name: standard(rule), line: t(AWARD_RULES[rule]) }))} onClose={() => setPicking(false)}
        onPick={rule => { setPicking(false); const first = definition.nodes[0]?.key; set([...chosen, rule === 'scene' && first ? { rule: 'scene', nodeKey: first } : { rule }]); }} />}</div>}
    <p className="hint">{t('awardsDrag')}</p>
    {chosen.length > 1 && <div className="room-rows">
      <SettingRow label={t('awardsAuto')} hint={t('awardsAutoHint')} on={finale?.auto !== false} changed={finale?.auto === false || (finale?.seconds ?? AWARD_SECONDS.standard) !== AWARD_SECONDS.standard}
        onChange={on => setCycle({ auto: on })}>
        <StepperRow label={t('awardSeconds')} value={finale?.seconds ?? AWARD_SECONDS.standard} min={AWARD_SECONDS.min} max={AWARD_SECONDS.max} unit="s" onChange={seconds => setCycle({ seconds })} />
      </SettingRow>
    </div>}
  </Section>;
}
/** Board DlgAwardsAdd: the awards not in the game yet as a list under the button, with a search; Enter adds the first. */
function AwardPicker({ choices, onPick, onClose }: { choices: { rule: AwardRule; name: string; line: string }[]; onPick: (rule: AwardRule) => void; onClose: () => void }) {
  const t = useTexts('editor-settings'); const [query, setQuery] = useState(''); const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const outside = (event: PointerEvent) => { if (!box.current?.parentElement?.contains(event.target as globalThis.Node)) onClose(); };
    document.addEventListener('pointerdown', outside, true); return () => document.removeEventListener('pointerdown', outside, true); }, [onClose]);
  const words = query.trim().toLowerCase(); const shown = choices.filter(choice => !words || `${choice.name} ${choice.line}`.toLowerCase().includes(words));
  return <div ref={box} className="award-picker ui-pop-in" role="dialog" aria-label={t('addAwardTitle')} onKeyDown={event => {
    if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement && shown[0]) { event.preventDefault(); onPick(shown[0].rule); } }}>
    <p className="award-picker-head"><strong>{t('addAwardTitle')}</strong><span>{t('awardGoesLast')}</span></p>
    <label className="award-picker-find"><Icon name="search" size={14} /><input autoFocus value={query} placeholder={t('findAward')} aria-label={t('findAward')} onChange={event => setQuery(event.target.value)} /></label>
    <p className="award-picker-group">{t('notYet')}</p>
    <div className="award-picker-list">{shown.map(choice => <button key={choice.rule} type="button" onClick={() => onPick(choice.rule)}>
      <span className="award-icon" aria-hidden="true"><Icon name={STAT_ICON[choice.rule] ?? 'trophy'} size={15} /></span><span><strong>{choice.name}</strong><small>{choice.line}</small></span></button>)}</div>
  </div>;
}
// A scene's name for the award's scene list.
function sceneLabel(definition: Definition, key: string) {
  const node = definition.nodes.find(entry => entry.key === key); const stage = node?.stages[0];
  const text = String(stage?.title ?? stage?.prompt ?? key); return text.length > 50 ? `${text.slice(0, 48)}…` : text;
}
