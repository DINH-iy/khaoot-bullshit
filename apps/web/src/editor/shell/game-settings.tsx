import { PHONE_FEEDBACK_TEXTS } from '../../room-extras/phone-feedback.text.js';
import { ROUND_CONTROL_TEXTS } from '../../room/round-control.text.js';
import { ROOM_MANAGEMENT_TEXTS } from '../../room/room-management.text.js';
import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '../controls/icons.js';
import { TranslationsDialog } from '../scene/translations-dialog.js';
import { gameLanguages } from '../scene/translations.js';
import { LANGUAGES } from '../../i18n/language.js';
import { BAR_TEXTS } from './bar.text.js';
import { MAX_IDLE_CLOSE_MINUTES, MAX_OPEN_INVITES, OPEN_INVITES_DEFAULT } from '@party/contracts';
import { sceneName } from '../scene/inspector.js';
import { GameMusicFields } from '../scene/fields/music-fields.js';
import { Section, SectionOnly } from '../controls/section.js';
import { FinaleSettings, WheelSettings } from './show-settings.js';
import { RoomStartSettings } from './room-start-settings.js';
import { PartyFields } from './party-fields.js';
import { estimateMinutes, type Definition } from '../model.js';
import { useTexts } from '../../i18n/texts.js';
import { SETTINGS_TEXTS } from './settings.text.js';
import { Dropdown } from '../../ui/dropdown.js';

type Change = (next: Definition, group?: string) => void;
// The parts of Game settings (board EditorDialog), each one of the groups below by its `memory` name.
type Part = 'general' | 'teams' | 'music' | 'room' | 'host' | 'side' | 'party' | 'wheels' | 'awards';
const PARTS: { head: 'setGame' | 'setRoom' | 'setExtras'; parts: { key: Part; name: 'setGeneral' | 'setTeams' | 'setMusic' | 'setRoomPart' | 'setHost' | 'setSide' | 'setParty' | 'setWheels' | 'setAwards'; icon: IconName; group: string }[] }[] = [
  { head: 'setGame', parts: [{ key: 'general', name: 'setGeneral', icon: 'text', group: 'General' }, { key: 'teams', name: 'setTeams', icon: 'users', group: 'Teams' }, { key: 'music', name: 'setMusic', icon: 'volume-2', group: 'Music' }] },
  { head: 'setRoom', parts: [{ key: 'room', name: 'setRoomPart', icon: 'monitor', group: 'Room settings' }, { key: 'host', name: 'setHost', icon: 'clock', group: 'Host tools' }, { key: 'side', name: 'setSide', icon: 'gamepad-2', group: 'Side games & chips' }, { key: 'party', name: 'setParty', icon: 'smile', group: 'Reactions & sounds' }] },
  { head: 'setExtras', parts: [{ key: 'wheels', name: 'setWheels', icon: 'sparkles', group: 'Wheels of fortune' }, { key: 'awards', name: 'setAwards', icon: 'trophy', group: 'End-of-game awards' }] },
];
let lastPart: Part = 'general';

/** Teams are not a game setting: a game is solo unless it has Pick teams scenes. This only says which it is. */
function TeamsNote({ definition }: { definition: Definition }) {
  const t = useTexts(SETTINGS_TEXTS);
  const picks = definition.nodes.filter(node => node.stages.some(stage => stage.kind === 'teams'));
  return picks.length
    ? <p className="hint">{t(picks.length === 1 ? 'teamsInOne' : 'teamsInMany', { count: picks.length, scenes: picks.map(node => sceneName(definition, node.key)).join(', ') })}</p>
    : <p className="hint">{t('noTeams')}</p>;
}

/**
 * Everything about the whole game in one place, from the editor's top bar: its
 * name and start, teams and default play, wheels of fortune, the end-of-game
 * awards, and the way to its look. A scene's own settings stay in the scene panel.
 */
export function GameSettingsPanel({ definition, onChange, onLook, onClose, readOnly = false, problems = [], start }: { start?: Part | undefined; definition: Definition; onChange: Change; onLook: () => void; onClose: () => void; readOnly?: boolean; problems?: { message: string; path: string }[] }) {
  // Each problem shows in the group where it is fixed (by the setting it is about); anything else under General.
  const GROUP: Record<string, string> = { finale: 'awards', wheels: 'wheels', quickTimeSeconds: 'host', idleCloseMinutes: 'host', autoRevealSeconds: 'host', birthdayVote: 'host', room: 'room', sideGames: 'side', chips: 'side' };
  const problemsIn = (group: string) => problems.filter(problem => (GROUP[problem.path.split('.')[0] ?? ''] ?? 'general') === group).map(problem => problem.message);
  const heading = useRef<HTMLHeadingElement>(null); const t = useTexts(SETTINGS_TEXTS); const management = useTexts(ROOM_MANAGEMENT_TEXTS); const rounds = useTexts(ROUND_CONTROL_TEXTS);
  const phone = useTexts(PHONE_FEEDBACK_TEXTS);
  useEffect(() => { heading.current?.focus(); }, []);
  const b = useTexts(BAR_TEXTS); const [part, setPartState] = useState<Part>(() => start ?? PARTS.flatMap(group => group.parts).find(entry => problemsIn(entry.key).length)?.key ?? lastPart); const setPart = (next: Part) => { lastPart = next; setPartState(next); };
  const [translating, setTranslating] = useState(false);
  const all = PARTS.flatMap(group => group.parts); const current = all.find(entry => entry.key === part)!;
  const languages = gameLanguages(definition); const choices = definition.nodes.filter(node => node.stages.some(stage => stage.kind === 'route')).length;
  const counts: Partial<Record<Part, number>> = { music: (definition['music'] as { tracks?: unknown[] } | undefined)?.tracks?.length ?? 0, wheels: (definition['wheels'] as unknown[] | undefined)?.length ?? 0, awards: ((definition['finale'] as { awards?: unknown[] } | undefined)?.awards?.length ?? 0) };
  const teamGame = definition.nodes.some(node => node.stages.some(stage => stage.kind === 'teams'));
  // Under a part's name: what it holds, in a few words (boards EditorDialog, DlgRoom, DlgWheels…).
  const party = definition['party'] as { reactions?: unknown[]; sounds?: unknown[] } | undefined;
  const partSub = part === 'general' ? `${t('aboutMinutes', { minutes: estimateMinutes(definition) })} · ${b(definition.nodes.length === 1 ? 'sceneOne' : 'sceneMany', { count: definition.nodes.length })}`
    : part === 'teams' ? t(teamGame ? 'teamsMade' : 'everyone') : part === 'music' ? b('subMusic', { count: counts.music ?? 0 }) : part === 'room' ? b('subRoom') : part === 'host' ? b('subHost')
    : part === 'side' ? t(definition['sideGames'] === false ? 'noSide' : definition['chips'] === true ? 'sideChips' : 'sideFun') : part === 'party' ? b('subParty', { reactions: party?.reactions?.length ?? 0, sounds: party?.sounds?.length ?? 0 })
    : part === 'wheels' ? b('subWheels', { count: counts.wheels ?? 0 }) : b('subAwards', { count: counts.awards ?? 0 });
  const partKeys = (event: React.KeyboardEvent) => {
    const at = all.findIndex(entry => entry.key === part); const to = event.key === 'ArrowDown' ? at + 1 : event.key === 'ArrowUp' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? all.length - 1 : null;
    if (to === null) return; event.preventDefault(); const next = all[(to + all.length) % all.length]!; setPart(next.key); (event.currentTarget.querySelector(`[data-part="${next.key}"]`) as HTMLElement | null)?.focus();
  };
  return <div className="game-settings-layer">
    <div className="game-settings-outside" aria-hidden="true" onClick={onClose} />
    <section className="game-settings-panel" role="dialog" aria-modal="true" aria-labelledby="game-settings-heading" onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) onClose(); }}>
    <nav className="settings-nav" aria-label={t('gameSettings')}>
      <h2 id="game-settings-heading" ref={heading} tabIndex={-1}>{t('gameSettings')}</h2>
      <div role="tablist" aria-orientation="vertical" aria-label={t('gameSettings')} onKeyDown={partKeys}>{PARTS.map(group => [<p key={group.head} className="settings-nav-head" role="presentation">{b(group.head)}</p>,
        ...group.parts.map(entry => { const wrong = problemsIn(entry.key).length; return <button key={entry.key} type="button" role="tab" data-part={entry.key} aria-selected={part === entry.key} tabIndex={part === entry.key ? 0 : -1} aria-label={b(entry.name)} onClick={() => setPart(entry.key)}>
          <Icon name={entry.icon} size={16} /><span aria-hidden="true">{b(entry.name)}</span>
          {wrong > 0 ? <span className="settings-nav-count wrong" role="img" aria-label={b(wrong === 1 ? 'oneProblem' : 'manyProblems', { count: wrong })}>{wrong}</span> : (counts[entry.key] ?? 0) > 0 && <span className="settings-nav-count" aria-hidden="true">{counts[entry.key]}</span>}</button>; })])}</div>
    </nav>
    <div className="settings-main" role="tabpanel" aria-label={b(current.name)}>
    <div className="inspector-head settings-head"><div><h3>{b(current.name)}</h3><p>{partSub}</p></div>
      <button className="small-button icon-only settings-close" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button></div>
    <div className="settings-body">
    <SectionOnly.Provider value={[current.group]}>
    <fieldset className="view-lock" disabled={readOnly}>
    <Section title={t('general')} memory="General" summary={t('aboutMinutes', { minutes: estimateMinutes(definition) })} open problems={problemsIn('general')}>
      <label>{t('gameName')}<input value={definition.title} maxLength={160} onChange={event => onChange({ ...definition, title: event.target.value }, 'title')} /></label>
      <label>{t('startsWith')}<Dropdown value={definition.startNodeKey} onChange={startNodeKey => onChange({ ...definition, startNodeKey })}
        options={definition.nodes.map(node => ({ value: node.key, label: sceneName(definition, node.key) }))} /></label>
    </Section>
    <Section title={t('teams')} memory="Teams" summary={t(teamGame ? 'teamsMade' : 'everyone')}>
      <TeamsNote definition={definition} />
    </Section>
    {/* Only what differs from the defaults is stored: side games on, chips off. */}
    <Section title={t('side')} memory="Side games & chips" problems={problemsIn('side')} summary={t(definition['sideGames'] === false ? 'noSide' : definition['chips'] === true ? 'sideChips' : 'sideFun')}>
      <label className="choice"><input type="checkbox" checked={definition['sideGames'] !== false}
        onChange={event => { const next = { ...definition }; if (event.target.checked) delete next['sideGames']; else { next['sideGames'] = false; delete next['chips']; } onChange(next); }} />
        {t('sideOn')}</label>
      <label className="choice"><input type="checkbox" checked={definition['sideGames'] !== false && definition['chips'] === true} disabled={definition['sideGames'] === false}
        onChange={event => { const next = { ...definition }; if (event.target.checked) next['chips'] = true; else delete next['chips']; onChange(next); }} />
        {t('withChips')}</label>
      {/* Stored only when it differs from the standard 3. */}
      {definition['sideGames'] !== false && <label className="ed-inline">{t('openInvites')}<span className="ed-unit"><input type="number" inputMode="numeric" min={1} max={MAX_OPEN_INVITES} value={Number(definition['openInvites'] ?? OPEN_INVITES_DEFAULT)}
        onChange={event => { const value = Math.round(Number(event.target.value)); if (!(value >= 1 && value <= MAX_OPEN_INVITES)) return; const next = { ...definition }; if (value === OPEN_INVITES_DEFAULT) delete next['openInvites']; else next['openInvites'] = value; onChange(next); }} /></span></label>}
      <p className="hint">{t('sideHint', { count: Number(definition['openInvites'] ?? OPEN_INVITES_DEFAULT) })}</p>
    </Section>
    {/* Stored only when it differs from 30 seconds. */}
    <Section title={t('music')} memory="Music" summary={(() => { const count = (definition['music'] as { tracks?: unknown[] } | undefined)?.tracks?.length ?? 0; return count ? t(count === 1 ? 'songOne' : 'songMany', { count }) : t('noMusic'); })()}>
      <GameMusicFields definition={definition} onChange={onChange} />
    </Section>
    <PartyFields definition={definition} onChange={onChange} />
    <RoomStartSettings definition={definition} onChange={onChange} problems={problemsIn('room')} />
    <Section title={t('hostTools')} memory="Host tools" problems={problemsIn('host')} summary={t('quickTime', { seconds: Number(definition['quickTimeSeconds'] ?? 30) })}>
      <label>{t('quickTimeLabel')}<input type="number" inputMode="numeric" min={5} max={600} step={5} value={Number(definition['quickTimeSeconds'] ?? 30)}
        onChange={event => { const value = Math.round(Number(event.target.value)); if (!(value >= 5 && value <= 600)) return; const next = { ...definition }; if (value === 30) delete next['quickTimeSeconds']; else next['quickTimeSeconds'] = value; onChange(next); }} /></label>
      <p className="hint">{t('quickTimeHint')}</p>
      <label>{management('idleClose')}<input type="number" inputMode="numeric" min={0} max={MAX_IDLE_CLOSE_MINUTES} value={Number(definition['idleCloseMinutes'] ?? 0)}
        onChange={event => { const value = Number(event.target.value); if (Number.isInteger(value) && value >= 0 && value <= MAX_IDLE_CLOSE_MINUTES) onChange({ ...definition, idleCloseMinutes: value }); }} /></label>
      <p className="hint">{management('idleHelp')}</p>
      <label className="choice"><input type="checkbox" checked={typeof definition['autoRevealSeconds'] === 'number'} onChange={event => {
        const next = { ...definition }; if (event.target.checked) next['autoRevealSeconds'] = 0; else delete next['autoRevealSeconds']; onChange(next);
      }} />{rounds('autoReveal')}</label>
      {typeof definition['autoRevealSeconds'] === 'number' && <label>{rounds('delay')}<input type="number" min={0} max={120} value={definition['autoRevealSeconds']}
        onChange={event => { const value = Number(event.target.value); if (Number.isInteger(value) && value >= 0 && value <= 120) onChange({ ...definition, autoRevealSeconds: value }); }} /></label>}
      <p className="hint">{rounds('autoHelp')}</p>
      <label className="choice"><input type="checkbox" checked={definition['phoneEffects'] === true}
        onChange={event => onChange({ ...definition, phoneEffects: event.target.checked })} />{phone('enable')}</label>
      <label className="choice"><input type="checkbox" checked={definition['birthdayVote'] === true}
        onChange={event => onChange({ ...definition, birthdayVote: event.target.checked })} />{rounds('birthday')}</label>
    </Section>
    <WheelSettings definition={definition} onChange={onChange} problems={problemsIn('wheels')} />
    <FinaleSettings definition={definition} onChange={onChange} problems={problemsIn('awards')} />
    </fieldset>
    </SectionOnly.Provider>
    {part === 'general' && <>
      <div className="settings-stats"><p><strong>{definition.nodes.length}</strong>{b('statScenes')}</p><p><strong>~{estimateMinutes(definition)} min</strong>{b('statPlay')}</p><p><strong>{choices}</strong>{b('statChoices')}</p></div>
      <p className="settings-nav-head">{b('elsewhere')}</p>
      <div className="settings-link"><span className="settings-link-icon" aria-hidden="true"><Icon name="palette" size={18} /></span><span><strong>{t('look')}</strong><small>{t('lookSummary')}</small></span>
        <button type="button" className="ui-press" aria-label={t('openLook')} onClick={() => { onClose(); onLook(); }}>{b('open')}<Icon name="arrow-right" size={14} /></button></div>
      <div className="settings-link"><span className="settings-link-icon" aria-hidden="true"><Icon name="globe" size={18} /></span><span><strong>{b('languagesCard')}</strong><small>{languages.length ? languages.map(code => LANGUAGES[code]).join(', ') : b('noLanguages')}</small></span>
        <button type="button" className="ui-press" aria-label={b('translateGame')} onClick={() => setTranslating(true)}>{b('translate')}<Icon name="arrow-right" size={14} /></button></div>
    </>}
    </div>
    <p className="settings-foot"><Icon name="check" size={14} />{b('settingsFoot')}<span><kbd>Esc</kbd> {b('closes')}</span></p>
    </div>
    {translating && <TranslationsDialog definition={definition} onChange={onChange} readOnly={readOnly} onClose={() => setTranslating(false)} />}
    </section>
  </div>;
}
