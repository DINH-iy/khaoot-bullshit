import { SettingRow, SettingToggle, Stepper } from './setting-toggle.js';
import { RoomChat } from './chat.js';
import { RoomWords } from './room-words.js';
import { BeforeAnswers } from './before-answers.js';
import { Icon } from '../presentation/icons.js';
import { useState, type ReactNode } from 'react';
import { GET_READY_MAX, MAX_OPEN_INVITES, REACTIONS, formatRoomCode, musicMixDefaults, type MusicMix, type PublicMusic, type RoomSnapshot } from '@party/contracts';
import { MixLevels, RoundSoundControls } from './audio-controls.js';
import { roomApi } from '../room/api.js';
import { useTexts } from '../i18n/texts.js';
import { PaperToneSwitch } from '../ui/paper-tone.js';
import { HostPhonePicker } from '../room/host-player-list.js';
import { publicJoinUrl } from '../room/join-qr.js';
import './room-extras.css';

/** The six tabs of the room settings (boards HostRoomSettings*). */
export type RoomSettingsPart = 'game' | 'sound' | 'host' | 'waiting' | 'joining' | 'room';
type Settings = RoomSnapshot['settings'];
type Changeable = 'showScores' | 'reactions' | 'soundboard' | 'eventSounds' | 'autoClose' | 'breakVotes' | 'confirmLooks' | 'captainsHint' | 'codeOnScreen' | 'screenButtons' | 'saveOnTap' | 'chat' | 'reactionLimit'
  | 'reactionChoices' | 'autoCloseSeconds' | 'breakPercent' | 'quickTimeSeconds' | 'getReadySeconds' | 'music' | 'musicVolume' | 'lobbyMusicAutoplay' | 'musicMix' | 'eventCues' | 'keepOpen'
  | 'autoRevealSeconds' | 'paperTone' | 'sideGames' | 'chips' | 'openInvites' | 'signup' | 'reclaimApproval' | 'testBench';

/** What the This room and Joining tabs can do besides settings: these live in the room screen. */
export interface RoomActions { onInvite: () => void; benchHref?: string | undefined; hostHref?: string | undefined; onBackToLobby?: (() => void) | undefined; onCloseRoom?: (() => void) | undefined; busy?: boolean }

/**
 * One tab of the room settings, as rows: the name and a short line left, the switch or stepper right; settings that
 * belong to one are in an indented box under it while it is on. Every change applies to the room at once.
 */
export function RoomSettings({ state, sessionId, onError, onSaved, part, actions, disabled = false }: {
  state: RoomSnapshot; sessionId: string; onError: (message: string) => void; part: RoomSettingsPart; actions: RoomActions; disabled?: boolean;
  /** A change the room saved (the host's “Saved” toast, board HostRoomRevealed). */
  onSaved?: (() => void) | undefined;
}) {
  const t = useTexts('room-settings'); const h = useTexts('host'); const chat = useTexts('room-chat'); const audio = useTexts('audio-controls'); const management = useTexts('roomManagement');
  const [busy, setBusy] = useState(false);
  const [volume, setVolume] = useState(state.settings.musicVolume);
  // A change shows at once and is confirmed by the server; if the server refuses, it goes back.
  const [pending, setPending] = useState<Partial<Settings>>({});
  const shown = { ...state.settings, ...pending };
  const off = busy || disabled;
  const change = <K extends Changeable>(setting: K, value: Settings[K]) => {
    setBusy(true); setPending(previous => ({ ...previous, [setting]: value }));
    void roomApi(`/api/rooms/${sessionId}/settings`, { [setting]: value }).then(() => onSaved?.(), () => onError(h('settingFailed')))
      // The room update that follows carries the saved value; until then the chosen value stays visible.
      .finally(() => { setBusy(false); setTimeout(() => setPending(previous => { const { [setting]: _done, ...rest } = previous; return rest; }), 1500); });
  };
  const host = state.role === 'host';
  let rows: ReactNode = null;

  if (part === 'game') {
    // The game's own round-closing rule, once the game has started: shown, not changeable.
    const closeLocked = (shown.locked ?? []).includes('autoClose');
    rows = <>
      {/* Only a game in Paper has it: the shared screen, the phones and the host's preview change together; the game itself does not. */}
      {shown.paperTone && <SettingRow label={t('paperTone')} hint={t('paperToneSub')}><fieldset className="room-tone" disabled={off}><PaperToneSwitch full={false} value={shown.paperTone} onChange={value => change('paperTone', value)} /></fieldset></SettingRow>}
      <SettingToggle label={h('sShowScores')} hint={t('scoresSub')} checked={shown.showScores} disabled={off} onChange={value => change('showScores', value)} />
      <SettingToggle label={h('sSaveOnTap')} hint={t('saveOnTapSub')} checked={shown.saveOnTap ?? false} disabled={off} onChange={value => change('saveOnTap', value)} />
      <SettingToggle label={t('reactions')} checked={shown.reactions} disabled={off} onChange={value => change('reactions', value)}>
        <SettingRow sub label={t('reactionsNoLimit')}><button type="button" role="switch" className="ui-switch ui-press" aria-checked={shown.reactionLimit === 0} aria-label={t('reactionsNoLimit')} disabled={off} onClick={() => change('reactionLimit', shown.reactionLimit === 0 ? 10 : 0)} /></SettingRow>
        {shown.reactionLimit > 0 && <SettingRow sub label={t('reactionsEvery')}><Stepper small label={t('reactionsEvery')} value={shown.reactionLimit} min={1} max={30} disabled={off} onChange={value => change('reactionLimit', value)} /></SettingRow>}
        <div className="room-chips" role="group" aria-label={h('allowedReactions')}>{REACTIONS.map((value, index) => {
          const on = shown.reactionChoices.includes(index); const last = on && shown.reactionChoices.length === 1;
          return <button key={value} type="button" aria-pressed={on} disabled={last || off} aria-label={`${value}${h(on ? 'allowed' : 'notAllowed')}`}
            onClick={() => change('reactionChoices', on ? shown.reactionChoices.filter(entry => entry !== index) : [...shown.reactionChoices, index].sort((a, b) => a - b))}>{value}</button>;
        })}</div>
      </SettingToggle>
      <SettingToggle label={h('sBreakVotes')} hint={t('breakSub')} checked={shown.breakVotes} disabled={off} onChange={value => change('breakVotes', value)}>
        <SettingRow sub label={t('mustAgree')}><Stepper small label={t('mustAgree')} value={shown.breakPercent} unit="%" min={10} max={100} step={10} disabled={off} onChange={value => change('breakPercent', value)} /></SettingRow>
      </SettingToggle>
      <SettingToggle label={h('sAutoClose')} hint={closeLocked ? t('autoCloseLocked') : t('autoCloseSub')} locked={closeLocked} checked={shown.autoClose} disabled={off} onChange={value => change('autoClose', value)}>
        {!closeLocked && <SettingRow sub label={t('autoCloseWait')}><Stepper small label={t('autoCloseWait')} value={shown.autoCloseSeconds} unit="s" min={1} max={30} disabled={off} onChange={value => change('autoCloseSeconds', value)} /></SettingRow>}
      </SettingToggle>
      <SettingToggle label={t('looks')} hint={t('looksSub')} checked={shown.confirmLooks} disabled={off} onChange={value => change('confirmLooks', value)} />
      <SettingToggle label={t('captainsHint')} hint={t('captainsHintSub')} checked={shown.captainsHint !== false} disabled={off} onChange={value => change('captainsHint', value)} />
    </>;
  } else if (part === 'sound') {
    rows = <>
      {/* Only for a game with music: it plays on the shared screen (or this screen without one). */}
      {state.view.music && <SettingToggle label={t('music')} hint={audio(state.displayConnected ? 'playsThere' : 'playsHere')} checked={shown.music} disabled={off} onChange={value => change('music', value)}>
        <label className="room-slider"><span>{t('musicVolume')}</span>
          <input type="range" min={0} max={100} step={5} value={volume} aria-label={t('musicVolume')} onChange={event => setVolume(Number(event.target.value))}
            onPointerUp={() => { if (volume !== state.settings.musicVolume) change('musicVolume', volume); }} onKeyUp={() => { if (volume !== state.settings.musicVolume) change('musicVolume', volume); }} />
          <output>{volume}%</output></label>
        {host && state.view.status === 'LOBBY' && <SettingToggle label={audio('lobbyAutoplay')} checked={shown.lobbyMusicAutoplay ?? true} disabled={off} onChange={value => change('lobbyMusicAutoplay', value)} />}
        {host && state.view.stage && state.view.music.scene.mode !== 'stop' && <LiveMusicMix key={state.view.stage.id} music={state.view.music} current={shown.musicMix?.mix} busy={off}
          onChange={mix => change('musicMix', { stageRunId: state.view.stage!.id, mix })} />}
      </SettingToggle>}
      <SettingToggle label={t('soundboard')} hint={t('soundboardSub')} checked={shown.soundboard ?? true} disabled={off} onChange={value => change('soundboard', value)} />
      <SettingToggle label={t('events')} hint={t('eventsSub')} checked={shown.eventSounds ?? true} disabled={off} onChange={value => change('eventSounds', value)}>
        {host && <RoundSoundControls value={shown.eventCues} oldReveal={shown.revealSound} disabled={off} onChange={value => change('eventCues', value)} />}
      </SettingToggle>
    </>;
  } else if (part === 'host') {
    rows = <>
      <SettingRow label={t('quick')} hint={t('quickSub', { time: quickTime(shown.quickTimeSeconds) })}>
        <Stepper label={t('quick')} value={shown.quickTimeSeconds} unit="s" min={5} max={600} step={5} disabled={off} onChange={value => change('quickTimeSeconds', value)} /></SettingRow>
      <SettingRow label={t('getReady')} hint={t('getReadySub')}>
        <Stepper label={t('getReady')} value={shown.getReadySeconds ?? 0} unit="s" min={0} max={GET_READY_MAX} step={1} disabled={off} onChange={value => change('getReadySeconds', value)} /></SettingRow>
      <SettingToggle label={t('autoReveal')} hint={t('autoRevealSub')} checked={shown.autoRevealSeconds != null} disabled={off} onChange={value => change('autoRevealSeconds', value ? 0 : null)}>
        <SettingRow sub label={t('revealDelay')}><Stepper small label={t('revealDelay')} value={shown.autoRevealSeconds ?? 0} unit="s" min={0} max={120} disabled={off} onChange={value => change('autoRevealSeconds', value)} /></SettingRow>
      </SettingToggle>
      {host && <SettingRow label={t('hostPhone')} hint={t('hostPhoneSub')}><HostPhonePicker state={state} disabled={off} onError={onError} /></SettingRow>}
      {host && <SettingToggle label={chat('enable')} hint={t('chatSub')} checked={shown.chat === true} disabled={off} onChange={value => change('chat', value)}>
        {state.settings.chat && <ChatModeration state={state} />}
      </SettingToggle>}
      {host && <BeforeAnswers state={state} sessionId={sessionId} />}
      {host && <RoomWords state={state} sessionId={sessionId} />}
    </>;
  } else if (part === 'waiting') {
    rows = <>
      <SettingToggle label={t('side')} hint={t('sideSub')} checked={shown.sideGames} disabled={off} onChange={value => change('sideGames', value)} />
      <SettingToggle label={t('chips')} hint={shown.sideGames ? t('chipsSub') : t('chipsNeedGames')} checked={shown.sideGames && shown.chips} disabled={off || !shown.sideGames} onChange={value => change('chips', value)} />
      {shown.sideGames && <SettingRow label={t('invites')}><Stepper label={t('invites')} value={shown.openInvites} min={1} max={MAX_OPEN_INVITES} disabled={off} onChange={value => change('openInvites', value)} /></SettingRow>}
    </>;
  } else if (part === 'joining') {
    const url = publicJoinUrl(location.origin, state.roomCode);
    rows = <>
      <SettingRow label={t('invite')} hint={t('inviteSub', { host: location.host, code: formatRoomCode(state.roomCode) })}>
        <button type="button" className="room-action" onClick={actions.onInvite}>{t('showQr')}</button><CopyAction text={url} label={t('copyJoin')} done={t('copied')} /></SettingRow>
      <SettingToggle label={t('codeOnScreen')} hint={t('codeOnScreenSub')} checked={shown.codeOnScreen === true} disabled={off} onChange={value => change('codeOnScreen', value)} />
      <SettingToggle label={t('screenButtons')} hint={t('screenButtonsSub')} checked={shown.screenButtons !== false} disabled={off} onChange={value => change('screenButtons', value)} />
      <SettingToggle label={h('signupSetting')} hint={t('signupSub')} checked={shown.signup} disabled={off} onChange={value => change('signup', value)} />
      <SettingToggle label={h('seatApproval')} hint={t('seatSub')} checked={shown.reclaimApproval} disabled={off} onChange={value => change('reclaimApproval', value)} />
      <SettingToggle label={h('testBenchSetting')} hint={t('benchSub')} checked={shown.testBench} disabled={off} onChange={value => change('testBench', value)} />
      {actions.benchHref && <SettingRow label={t('testPhones')} hint={t('testPhonesSub')}><a className="room-action" href={actions.benchHref} target="_blank" rel="noreferrer">{t('openBench')}</a></SettingRow>}
    </>;
  } else {
    rows = <>
      <SettingRow label={t('screen')} hint={t(state.displayConnected ? 'screenSubOn' : 'screenSubOff')}><button type="button" className="room-action" onClick={actions.onInvite}>{t('screenOpen')}</button></SettingRow>
      {Boolean(shown.idleCloseMinutes) && <SettingToggle label={management('keepOpen')} hint={t('keepOpenSub', { minutes: shown.idleCloseMinutes ?? 0 })} checked={shown.keepOpen ?? false} disabled={off} onChange={value => change('keepOpen', value)} />}
      {actions.hostHref && <SettingRow label={t('hostMenu')} hint={t('hostMenuSub')}><a className="room-action" href={actions.hostHref}>{h('backToHostMenu')}</a></SettingRow>}
      {actions.onBackToLobby && <SettingRow label={t('backLobby')} hint={t('backLobbySub')}><button type="button" className="room-action" disabled={actions.busy} onClick={actions.onBackToLobby}>{t('backLobbyButton')}</button></SettingRow>}
      {actions.onCloseRoom && <SettingRow label={t('closeRoomTitle')} hint={t('closeRoomSub')}><button type="button" className="room-action is-danger" disabled={actions.busy} onClick={actions.onCloseRoom}>{management('closeRoom')}</button></SettingRow>}
    </>;
  }
  return <div className="room-settings-rows">{rows}</div>;
}

const quickTime = (seconds: number) => seconds < 60 ? `${seconds} s` : seconds % 60 === 0 ? `${seconds / 60} min` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function CopyAction({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return <button type="button" className="room-action is-primary" onClick={() => { void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }).catch(() => undefined); }}>
    <Icon name={copied ? 'check' : 'copy'} size={16} />{copied ? done : label}</button>;
}

function LiveMusicMix({ music, current, busy, onChange }: {
  music: PublicMusic; current: MusicMix | null | undefined; busy: boolean; onChange: (mix: MusicMix | null) => void;
}) {
  const t = useTexts('audio-controls');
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

function ChatModeration({ state }: { state: RoomSnapshot }) {
  const [open, setOpen] = useState(false);
  const t = useTexts('room-chat');
  return <details className="chat-moderation" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t('moderate')}</summary>
    {open && <RoomChat state={state} />}
  </details>;
}
