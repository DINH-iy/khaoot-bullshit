import { useId, useState, type ReactNode } from 'react';
import { sceneMediaUrl } from '@party/contracts';
import { MediaLibraryDialog } from '../scene/fields/media-field.js';
import { Icon } from '../controls/icons.js';
import type { GameRoomSettings } from '@party/contracts';
import { Section } from '../controls/section.js';
import type { Definition } from '../model.js';
import { useTexts } from '../../i18n/texts.js';
import { StepperRow } from '../../ui/stepper-row.js';

// The room's standard settings; the game stores only what differs from them (`room` in the definition).
export const ROOM_STANDARD = { showScores: true, reactions: true, reactionLimit: 10, soundboard: true, eventSounds: true, breakVotes: true, breakPercent: 50, autoClose: true, autoCloseSeconds: 3, saveOnTap: false, codeOnScreen: false, screenButtons: true, captainsHint: true };
type Key = keyof typeof ROOM_STANDARD;
type Toggle = 'showScores' | 'reactions' | 'soundboard' | 'eventSounds' | 'breakVotes' | 'autoClose' | 'saveOnTap' | 'codeOnScreen' | 'screenButtons' | 'captainsHint';

/** How many of the room's settings this game sets to something else than the standard. */
export const roomChanges = (definition: Definition) => Object.keys((definition['room'] ?? {}) as object).filter(key => key in ROOM_STANDARD || key === 'eventCues').length
  + (definition['phoneQuestion'] === true ? 1 : 0) + (definition['breakPicture'] ? 1 : 0);

/**
 * One setting (board DlgRoom): its name and a quiet line on the left, the switch on the right, *CHANGED* when it is not
 * the standard, and the setting's own fields indented under it while it is on.
 */
export function SettingRow({ label, hint, on, changed, onChange, children }: { label: string; hint?: string | undefined; on: boolean; changed: boolean; onChange: (on: boolean) => void; children?: ReactNode }) {
  const t = useTexts('editor-settings'); const labelId = useId(); const hintId = useId();
  return <div className="room-row">
    <div className="ui-control-row">
      <span className="ui-control-text">
        <span className="ui-control-label"><span id={labelId}>{label}</span>{changed && <span className="room-changed">{t('changed')}</span>}</span>
        {hint && <span id={hintId} className="ui-hint">{hint}</span>}
      </span>
      <button type="button" role="switch" className="ui-switch ui-press" aria-checked={on} aria-labelledby={labelId} aria-describedby={hint ? hintId : undefined} onClick={() => onChange(!on)} />
    </div>
    {on && children && <div className="room-row-more">{children}</div>}
  </div>;
}

/** Game settings → Room: what a room of this game starts with. The host can change them in the room (closing a round only in the lobby). */
export function RoomStartSettings({ definition, onChange, problems, onSounds }: { definition: Definition; onChange: (next: Definition) => void; problems: string[]; onSounds: () => void }) {
  const t = useTexts('editor-settings'); const h = useTexts('host'); const rs = useTexts('room-settings');
  const room = (definition['room'] ?? {}) as GameRoomSettings;
  const value = <K extends Key>(key: K) => (room[key] ?? ROOM_STANDARD[key]) as NonNullable<GameRoomSettings[K]>;
  const set = (key: Key, next: boolean | number) => {
    const changed: Record<string, unknown> = { ...room, [key]: next };
    if (next === ROOM_STANDARD[key]) delete changed[key];
    const copy = { ...definition };
    if (Object.keys(changed).length) copy['room'] = changed; else delete copy['room'];
    onChange(copy);
  };
  const differs = (...keys: Key[]) => keys.some(key => room[key] !== undefined && room[key] !== ROOM_STANDARD[key]);
  const row = (key: Toggle, label: string, hint?: string, children?: ReactNode, more: Key[] = []) =>
    <SettingRow label={label} hint={hint} on={value(key)} changed={differs(key, ...more)} onChange={next => set(key, next)}>{children}</SettingRow>;
  const number = (key: 'reactionLimit' | 'breakPercent' | 'autoCloseSeconds', label: string, min: number, max: number, step = 1, unit?: string) =>
    <StepperRow label={label} value={value(key)} min={min} max={max} step={step} {...(unit ? { unit } : {})} onChange={next => set(key, next)} />;
  return <Section title={t('room')} memory="Room settings" problems={problems} summary={t(Object.keys(room).length ? 'roomOwn' : 'roomStandard')}>
    <div className="room-rows">
      {row('showScores', h('sShowScores'))}
      {row('saveOnTap', t('rSaveOnTap'), t('rSaveOnTapHint'))}
      {/* Stored on the game itself (not a room setting the host changes): only when on. */}
      <SettingRow label={t('rPhoneQuestion')} hint={t('rPhoneQuestionHint')} on={definition['phoneQuestion'] === true} changed={definition['phoneQuestion'] === true}
        onChange={on => { const next = { ...definition }; if (on) next['phoneQuestion'] = true; else delete next['phoneQuestion']; onChange(next); }} />
      {row('reactions', t('rReactions'), undefined, <>
        {/* No limit (owner, 15 Dec 2026): players may send as many as they like; the room still shows at most 25 a second. */}
        <SettingRow label={t('reactionNoLimit')} on={value('reactionLimit') === 0} changed={false} onChange={on => set('reactionLimit', on ? 0 : ROOM_STANDARD.reactionLimit)} />
        {value('reactionLimit') > 0 && number('reactionLimit', t('reactionLimit'), 1, 30)}</>, ['reactionLimit'])}
      {row('soundboard', t('rSoundboard'), t('rSoundboardHint'))}
      {/* The sounds themselves are chosen in one place, Music & sounds → Moment sounds (owner, 15 Dec 2026). */}
      {row('eventSounds', t('rEventSounds'), t('rEventSoundsHint'), <button type="button" className="small-button with-icon" onClick={onSounds}><Icon name="bell" size={14} />{t('editMomentSounds')}</button>)}
      {row('breakVotes', h('sBreakVotes'), undefined, number('breakPercent', h('mustAgree'), 10, 100, 10, '%'), ['breakPercent'])}
      <BreakPictureRow definition={definition} onChange={onChange} />
      {row('autoClose', h('sAutoClose'), undefined, number('autoCloseSeconds', h('waitSeconds'), 1, 30, 1, 's'), ['autoCloseSeconds'])}
      {/* The shared screen, as the host's Room settings have them (owner, 16 Dec 2026: set beforehand too). */}
      {row('codeOnScreen', rs('codeOnScreen'), rs('codeOnScreenSub'))}
      {row('screenButtons', rs('screenButtons'), rs('screenButtonsSub'))}
      {row('captainsHint', rs('captainsHint'), rs('captainsHintSub'))}
    </div>
    <p className="hint">{t('roomHint')}</p>
  </Section>;
}

/** The break screen's graphic (owner, 14 Dec 2026): the drawn cigarette, or the game's own picture or GIF from the media library. */
function BreakPictureRow({ definition, onChange }: { definition: Definition; onChange: (next: Definition) => void }) {
  const t = useTexts('editor-settings'); const [choosing, setChoosing] = useState(false);
  const picture = definition['breakPicture'] as { id: string; kind: 'image' } | undefined;
  const set = (next: { id: string; kind: 'image' } | undefined) => { const copy = { ...definition }; if (next) copy['breakPicture'] = next; else delete copy['breakPicture']; onChange(copy); };
  return <div className="room-row break-picture-row">
    <div className="ui-control-row">
      {picture ? <img className="break-picture-thumb" src={sceneMediaUrl(picture.id)} alt="" /> : <span className="break-picture-thumb is-drawn" aria-hidden="true"><Icon name="cigarette" size={18} /></span>}
      <span className="ui-control-text">
        <span className="ui-control-label">{t('rBreakPicture')}{picture && <span className="room-changed">{t('changed')}</span>}</span>
        <span className="ui-hint">{t(picture ? 'rBreakPictureOwn' : 'rBreakPictureHint')}</span>
      </span>
      <button type="button" className="small-button" onClick={() => setChoosing(true)}>{t(picture ? 'rBreakPictureChange' : 'rBreakPictureChoose')}</button>
      {picture && <button type="button" className="icon-button danger-icon" aria-label={t('rBreakPictureRemove')} title={t('rBreakPictureRemove')} onClick={() => set(undefined)}><Icon name="trash-2" size={14} /></button>}
    </div>
    {choosing && <MediaLibraryDialog only="image" current={picture?.id} title={t('rBreakPictureChoose')}
      onPick={item => { set({ id: item.id, kind: 'image' }); setChoosing(false); }} onClose={() => setChoosing(false)} />}
  </div>;
}
