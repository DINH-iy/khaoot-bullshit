import { SettingToggle } from './setting-toggle.js';
import { RoomChat } from './chat.js';
import { RoomWords } from './room-words.js';
import { CHAT_TEXTS } from './chat.text.js';
import { useState } from 'react';
import { MAX_OPEN_INVITES, REACTIONS, musicMixDefaults, type MusicMix, type PublicMusic, type RoomSnapshot } from '@party/contracts';
import { AUDIO_CONTROL_TEXTS, MixLevels, RoundSoundControls } from './audio-controls.js';
import { roomApi } from '../room/api.js';
import { useTexts } from '../i18n/texts.js';
import { ROUND_CONTROL_TEXTS } from '../room/round-control.text.js';
import { ROOM_MANAGEMENT_TEXTS } from '../room/room-management.text.js';
import { HOST_TEXTS } from '../room/host.text.js';
import './room-extras.css';

type Setting = 'showScores' | 'reactions' | 'soundboard' | 'eventSounds' | 'autoClose' | 'breakVotes' | 'confirmLooks' | 'saveOnTap';
const LABELS = { showScores: 'sShowScores', reactions: 'sReactions', soundboard: 'sSoundboard', eventSounds: 'sEventSounds', autoClose: 'sAutoClose', breakVotes: 'sBreakVotes', confirmLooks: 'sConfirmLooks', saveOnTap: 'sSaveOnTap' } as const satisfies Record<Setting, keyof typeof HOST_TEXTS.en>;

/** Host: how the room behaves. Changes apply straight away for everyone. */
/** Which of the room's settings a tab holds (boards HostRoomSettings*): `all` is every one under each other, as before. */
export type RoomSettingsPart = 'game' | 'sound' | 'host' | 'room' | 'all';
const TOGGLES: Record<Exclude<RoomSettingsPart, 'all'>, Setting[]> = { game: ['showScores', 'saveOnTap', 'reactions', 'breakVotes', 'autoClose', 'confirmLooks'], sound: ['soundboard', 'eventSounds'], host: [], room: [] };
export function RoomSettings({ state, sessionId, onError, part = 'all', legend }: { state: RoomSnapshot; sessionId: string; onError: (message: string) => void; part?: RoomSettingsPart; legend?: string }) {
  const chat = useTexts(CHAT_TEXTS);
  const audio = useTexts(AUDIO_CONTROL_TEXTS);
  const [busy, setBusy] = useState(false); const h = useTexts(HOST_TEXTS); const management = useTexts(ROOM_MANAGEMENT_TEXTS); const rounds = useTexts(ROUND_CONTROL_TEXTS);
  const [limit, setLimit] = useState(state.settings.reactionLimit); const [volume, setVolume] = useState(state.settings.musicVolume);
  // A change shows at once and is confirmed by the server; if the server refuses, it goes back.
  const [pending, setPending] = useState<Partial<RoomSnapshot['settings']>>({});
  const shown = { ...state.settings, ...pending };
  // The game's own round-closing rule, once the game has started: shown, not changeable.
  const closeLocked = (state.settings.locked ?? []).includes('autoClose');
  const change = <K extends Setting | 'chat' | 'reactionLimit' | 'reactionChoices' | 'autoCloseSeconds' | 'breakPercent' | 'quickTimeSeconds' | 'music' | 'musicVolume' | 'lobbyMusicAutoplay' | 'musicMix' | 'eventCues' | 'keepOpen' | 'autoRevealSeconds'>(setting: K, value: RoomSnapshot['settings'][K]) => {
    setBusy(true); setPending(previous => ({ ...previous, [setting]: value }));
    void roomApi(`/api/rooms/${sessionId}/settings`, { [setting]: value }).catch(() => onError(h('settingFailed')))
      // The room update that follows carries the saved value; until then the chosen value stays visible.
      .finally(() => { setBusy(false); setTimeout(() => setPending(previous => { const { [setting]: _done, ...rest } = previous; return rest; }), 1500); });
  };
  const on = (name: Exclude<RoomSettingsPart, 'all'>) => part === 'all' || part === name;
  const toggles = part === 'all' ? Object.keys(LABELS) as Setting[] : TOGGLES[part];
  return <fieldset className="room-settings"><legend>{legend ?? h('duringGame')}</legend>
    {toggles.map(setting => <SettingToggle key={setting} label={h(LABELS[setting])}
      checked={shown[setting] ?? setting !== 'saveOnTap'} disabled={busy || (setting === 'autoClose' && closeLocked)} {...(setting === 'autoClose' && closeLocked ? { hint: h('setByGame') } : {})} onChange={value => change(setting, value)} />)}
    {on('sound') && state.role === 'host' && shown.eventSounds !== false && <RoundSoundControls value={shown.eventCues} oldReveal={shown.revealSound}
      disabled={busy} onChange={value => change('eventCues', value)} />}
    {on('host') && state.role === 'host' && <>
      <SettingToggle label={chat('enable')} checked={shown.chat === true} disabled={busy} onChange={value => change('chat', value)} />
      {state.settings.chat && <ChatModeration state={state} />}
    </>}
    {on('room') && Boolean(shown.idleCloseMinutes) && <SettingToggle label={management('keepOpen')} hint={`${shown.idleCloseMinutes} min`}
      checked={shown.keepOpen ?? false} disabled={busy} onChange={value => change('keepOpen', value)} />}
    {on('host') && <SettingToggle label={rounds('autoReveal')} checked={shown.autoRevealSeconds != null} disabled={busy}
      onChange={value => change('autoRevealSeconds', value ? 0 : null)} />}
    {on('host') && shown.autoRevealSeconds != null && <label className="inline-setting">{rounds('delay')}
      <input type="number" inputMode="numeric" min={0} max={120} key={shown.autoRevealSeconds} defaultValue={shown.autoRevealSeconds}
        onBlur={event => {
          const value = event.currentTarget.valueAsNumber;
          if (!Number.isInteger(value) || value < 0 || value > 120) event.currentTarget.value = String(shown.autoRevealSeconds);
          else if (value !== shown.autoRevealSeconds) change('autoRevealSeconds', value);
        }} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>}
    {on('game') && shown.autoClose && <label className="inline-setting">{h('waitSeconds')}
      <input type="number" inputMode="numeric" min={1} max={30} value={shown.autoCloseSeconds} disabled={closeLocked} onChange={event => { const value = Math.round(Number(event.target.value)); if (value >= 1 && value <= 30) change('autoCloseSeconds', value); }} /></label>}
    {on('host') && <label className="inline-setting">{h('quickTimeSeconds')}
      <input type="number" inputMode="numeric" min={5} max={600} step={5} value={shown.quickTimeSeconds} onChange={event => { const value = Math.round(Number(event.target.value)); if (value >= 5 && value <= 600) change('quickTimeSeconds', value); }} /></label>}
    {/* Only for a game with music: it plays on the shared screen (or this screen without one). */}
    {on('sound') && state.view.music && <div className="music-settings">
      <SettingToggle label={h('musicPlays')} checked={shown.music} disabled={busy} onChange={value => change('music', value)} />
      {state.role === 'host' && state.view.status === 'LOBBY' && <SettingToggle label={audio('lobbyAutoplay')} checked={shown.lobbyMusicAutoplay ?? true}
        disabled={busy || !shown.music} onChange={value => change('lobbyMusicAutoplay', value)} />}
      {shown.music && <p className="hint">{audio(state.displayConnected ? 'playsThere' : 'playsHere')}</p>}
      {shown.music && <label>{h('musicVolume', { volume })}
        <input type="range" min={0} max={100} step={5} value={volume} onChange={event => setVolume(Number(event.target.value))}
          onPointerUp={() => { if (volume !== state.settings.musicVolume) change('musicVolume', volume); }} onKeyUp={() => { if (volume !== state.settings.musicVolume) change('musicVolume', volume); }} /></label>}
      {shown.music && state.role === 'host' && state.view.stage && state.view.music.scene.mode !== 'stop' && <LiveMusicMix
        key={state.view.stage.id} music={state.view.music} current={shown.musicMix?.mix} busy={busy}
        onChange={mix => change('musicMix', { stageRunId: state.view.stage!.id, mix })} />}
    </div>}
    {on('game') && shown.breakVotes && <label className="inline-setting">{h('mustAgree')}
      <input type="number" inputMode="numeric" min={10} max={100} step={10} value={shown.breakPercent} onChange={event => { const value = Math.round(Number(event.target.value)); if (value >= 10 && value <= 100) change('breakPercent', value); }} /></label>}
    {on('game') && shown.reactions && <details className="reaction-settings"><summary>{h('allowedReactions')}</summary>
      <label>{h('reactionsPer', { count: limit })}
        <input type="range" min={1} max={30} value={limit} disabled={busy} onChange={event => setLimit(Number(event.target.value))}
          onPointerUp={() => { if (limit !== state.settings.reactionLimit) change('reactionLimit', limit); }} onKeyUp={() => { if (limit !== state.settings.reactionLimit) change('reactionLimit', limit); }} /></label>
      <div className="reaction-picks" role="group" aria-label={h('allowedReactions')}>{REACTIONS.map((value, index) => {
        const on = shown.reactionChoices.includes(index); const last = on && shown.reactionChoices.length === 1;
        return <button key={value} type="button" aria-pressed={on} disabled={last} aria-label={`${value}${h(on ? 'allowed' : 'notAllowed')}`}
          onClick={() => change('reactionChoices', on ? shown.reactionChoices.filter(entry => entry !== index) : [...shown.reactionChoices, index].sort((a, b) => a - b))}>{value}</button>;
      })}</div>
    </details>}
    {on('game') && !shown.showScores && <p className="hint">{h('scoresSecret')}</p>}
    {on('host') && state.role === 'host' && <RoomWords state={state} sessionId={sessionId} />}
  </fieldset>;
}

function LiveMusicMix({ music, current, busy, onChange }: {
  music: PublicMusic; current: MusicMix | null | undefined; busy: boolean; onChange: (mix: MusicMix | null) => void;
}) {
  const t = useTexts(AUDIO_CONTROL_TEXTS);
  const [draft, setDraft] = useState<MusicMix>();
  const active = current ?? music.scene.mix ?? musicMixDefaults(music.scene.mode);
  return <details className="audio-advanced"><summary>{t('advanced')}</summary>
    <p className="hint">{t('live')}</p>
    <MixLevels mix={draft ?? active} playlist={music.playlist.length > 0} ownSong={Boolean(music.scene.track)} onChange={setDraft} />
    <div className="actions">
      <button type="button" className="small-button" disabled={busy || !draft} onClick={() => { if (draft) onChange(draft); setDraft(undefined); }}>{t('apply')}</button>
      <button type="button" className="small-button" disabled={busy || (!current && !draft)} onClick={() => { setDraft(undefined); if (current) onChange(null); }}>{t('reset')}</button>
    </div>
  </details>;
}

/**
 * The phones' extras, as two switches the host always sees (lobby and during the game). Side games
 * (slot machine, blackjack, packs, challenges) are on unless the game says otherwise; chips are an extra on
 * top, off unless the game says otherwise: without them every game is played just for fun.
 */
export function SideGamesSwitch({ state, sessionId, onError }: { state: RoomSnapshot; sessionId: string; onError: (message: string) => void }) {
  const [pending, setPending] = useState<{ sideGames?: boolean; chips?: boolean; openInvites?: number }>({}); const h = useTexts(HOST_TEXTS);
  const games = pending.sideGames ?? state.settings.sideGames; const chips = pending.chips ?? state.settings.chips; const invites = pending.openInvites ?? state.settings.openInvites;
  const change = (setting: 'sideGames' | 'chips' | 'openInvites', value: boolean | number) => {
    setPending(current => ({ ...current, [setting]: value }));
    void roomApi(`/api/rooms/${sessionId}/settings`, { [setting]: value }).catch(() => onError(h('switchFailed')))
      .finally(() => setTimeout(() => setPending(current => { const { [setting]: _done, ...rest } = current; return rest; }), 1500));
  };
  return <div className="side-switches" role="group" aria-label={h('phonesWaiting')}>
    <SettingToggle label={h('sideGames')} checked={games} onChange={value => change('sideGames', value)}
      hint={h(games ? 'sideGamesOn' : 'sideGamesOff')} />
    <SettingToggle label={h('chips')} checked={games && chips} disabled={!games} onChange={value => change('chips', value)}
      hint={h(!games ? 'chipsNeedGames' : chips ? 'chipsOn' : 'chipsOff')} />
    {games && <label className="inline-setting">{h('openInvites')}
      <input type="number" inputMode="numeric" min={1} max={MAX_OPEN_INVITES} value={invites} onChange={event => { const value = Math.round(Number(event.target.value)); if (value >= 1 && value <= MAX_OPEN_INVITES) change('openInvites', value); }} /></label>}
  </div>;
}

function ChatModeration({ state }: { state: RoomSnapshot }) {
  const [open, setOpen] = useState(false);
  const t = useTexts(CHAT_TEXTS);
  return <details className="chat-moderation" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t('moderate')}</summary>
    {open && <RoomChat state={state} />}
  </details>;
}
