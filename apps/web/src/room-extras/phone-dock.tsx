import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { formatRoomCode, playerNeeded, TEXT_DEFAULTS, type HeadToHeadKey, type PhoneMenuAction, type RoomSnapshot } from '@party/contracts';
import { useText } from '../presentation/look.js';
import { Avatar } from '../players/avatar.js';
import { PhoneFeedbackPanel } from './phone-feedback-panel.js';
import { biggerText, rumble, rumbleAvailable, rumbleOn, screenEffect, setPhoneFeedback } from './phone-feedback.js';
import { MicrophoneTest } from './microphone-test.js';
import { RoomChat } from './chat.js';
import { GifPicker } from './gif-picker.js';
import { CHAT_TEXTS } from './chat.text.js';
import { ReactionTray } from './reactions.js';
import { ChallengeAlert } from './challenge-alert.js';
import { recordSidePlay } from '../side-games/side-history.js';
import { setSound, soundOn, unlockSound } from './celebrate.js';
import { chooseLanguage, LANGUAGES, useLanguage, type Language } from '../i18n/language.js';
import { translate, useTexts } from '../i18n/texts.js';
import { PHONE_TEXTS } from '../room/phone.text.js';
import { openFeedback } from '../feedback/open-feedback.js';
import { ROUND_CONTROL_TEXTS } from '../room/round-control.text.js';
import { roomApi } from '../room/api.js';
import { EXTRAS_TEXTS } from '../room/extras.text.js';
import { Icon } from '../presentation/icons.js';
import { PhoneMenuIcon } from './phone-menu-icon.js';
import { DOCK_TEXTS } from './dock.text.js';
import { filterPlayers, HOST_LIST_SEARCH_FROM, PHONE_PLAYERS_SHOWN } from '../ui/growing-lists.js';
import { BottomSheet } from './bottom-sheet.js';
import { SideGamesSheet, sideGameShortName as sideGameLabel, type SideGame } from '../side-games/side-games.js';
import { Challenges } from '../side-games/challenges.js';
import { useSideWallet } from '../side-games/use-side-wallet.js';
import { useChallenges } from '../side-games/use-challenges.js';
import './room-extras.css';

const x = (key: keyof typeof EXTRAS_TEXTS.en, values?: Record<string, string | number>) => translate(EXTRAS_TEXTS, key, values);

/** 1st, 2nd… / 2e / 2. / locul 2: a place in the phone's language. */
function place(n: number, language: Language) {
  if (language === 'nl') return `${n}e`; if (language === 'de') return `${n}.`; if (language === 'ro') return `locul ${n}`;
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${tail}`;
}
/** A setting of this phone as a row: icon, name and what it does, the switch on the right (canvas board DockSettings). */
function PhoneSwitch({ icon, label, hint, on, onChange }: { icon: Parameters<typeof Icon>[0]['name']; label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return <div className="phone-switch-row"><Icon name={icon} size={20} /><span className="phone-switch-text"><span id={id}>{label}</span><small>{hint}</small></span>
    <button type="button" role="switch" className="phone-switch" aria-checked={on} aria-labelledby={id} onClick={() => onChange(!on)} /></div>;
}

type Sheet = 'menu' | 'scores' | 'players' | 'react' | 'chat' | 'gifs' | 'settings' | 'mic' | 'games' | 'challenges' | 'language' | 'leave' | null;
/**
 * The phone keeps the round on screen and everything else one tap away: the
 * scoreboard (when the host allows it), the players, reactions to the big
 * screen, and sound on or off. Nothing to scroll for.
 */
export function PhoneDock({ state, scores, canSeeScores, onChangeLook, onReact, onBreak, challengeTick, onSound, soundUntil = 0, offset = 0, openGames = null }: {
  state: RoomSnapshot; scores: ReactNode; canSeeScores: boolean; onChangeLook: () => void; onReact: (reaction: number) => void; onBreak: (vote: boolean) => void; challengeTick: number;
  onSound?: (sound: number) => void; soundUntil?: number; offset?: number;
  /** A request from the lobby's “Your games”: open the side games at this game (null: the list). `at` makes each tap a new request. */
  openGames?: { game: SideGame | null; at: number } | null;
}) {
  // The soundboard shows while the host allows it and the game has sounds.
  const sounding = state.settings.soundboard !== false && (state.view.party?.sounds.length ?? 0) > 0;
  const t = useText(); const chat = useTexts(CHAT_TEXTS); const rounds = useTexts(ROUND_CONTROL_TEXTS); const d = useTexts(DOCK_TEXTS);
  const [birthdayError, setBirthdayError] = useState(false); const [birthdayBusy, setBirthdayBusy] = useState(false);
  const language = useLanguage(); const [sheet, setSheet] = useState<Sheet>(null); const [sound, setSoundState] = useState(soundOn);
  // A sheet opened from the menu (or from This phone) has a back arrow to where it came from.
  const [backTo, setBackTo] = useState<Sheet>(null);
  // A head-to-head game picked in the side games list opens a new challenge for it.
  const [challengeGame, setChallengeGame] = useState<HeadToHeadKey | null>(null);
  // Challenge in the Players sheet opens a new challenge against that player.
  const [challengeWho, setChallengeWho] = useState<string | null>(null);
  const [playerQuery, setPlayerQuery] = useState('');
  const open = (next: Sheet, from: Sheet = null) => { setBackTo(from); if (next !== 'challenges') { setChallengeGame(null); setChallengeWho(null); } setSheet(next); };
  const back = backTo ? <button type="button" className="sheet-back" aria-label={x('back')} title={x('back')} onClick={() => open(backTo, backTo === 'settings' ? 'menu' : null)}><Icon name="chevron-left" size={22} /></button> : undefined;
  // This phone: effects on or off (the chosen style is kept), bigger text for the round.
  const [effects, setEffects] = useState(() => screenEffect() !== 'plain');
  const [vibration, setVibration] = useState(rumbleOn);
  const [big, setBig] = useState(biggerText);
  useEffect(() => { document.documentElement.classList.toggle('phone-big-text', big); return () => document.documentElement.classList.remove('phone-big-text'); }, [big]);
  // Sound needs a first tap on phones; any tap in the dock (or an answer) prepares it.
  useEffect(() => { const prepare = () => unlockSound(); window.addEventListener('pointerdown', prepare, { once: true }); return () => window.removeEventListener('pointerdown', prepare); }, []);
  const [sideGame, setSideGameState] = useState<SideGame | null>(null);
  // Each game opened counts for the lobby's quick picks (kept on this phone).
  const setSideGame = (game: SideGame | null) => { if (game) recordSidePlay(game); setSideGameState(game); };
  const lobby = state.view.status === 'LOBBY';
  const breakMark = t('break.icon');
  const icon = (action: PhoneMenuAction) => <PhoneMenuIcon action={action} icons={state.view.presentation.phoneMenuIcons}
    muted={!sound} breakMark={action === 'break' && breakMark !== TEXT_DEFAULTS['break.icon'] ? breakMark : undefined} />;
  // Side games pause whenever the game needs this player: the sheet closes and a note says why.
  const needed = playerNeeded(state.view, state.selfPlayerId);
  const { sessionId } = state.view;
  const { sideGames, chips } = state.settings;
  const wallet = useSideWallet(sessionId, state.selfPlayerId, sideGames && (sheet === 'menu' || sheet === 'games'), chips);
  const challenges = useChallenges(sessionId, state.selfPlayerId, sideGames, chips, challengeTick);
  const close = () => {
    if (sheet === 'games') void challenges.refresh();
    setSheet(null);
  };
  useEffect(() => {
    if (!sideGames && (sheet === 'games' || sheet === 'challenges')) setSheet(null);
  }, [sideGames, sheet]);
  useEffect(() => {
    if (!openGames || !sideGames || needed) return;
    setSideGame(openGames.game); setSheet('games');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openGames]);
  const [pausedNote, setPausedNote] = useState(false);
  // A dot on Challenge when something changed (an invitation, a move) while the sheet was closed.
  const [seenTick, setSeenTick] = useState(challengeTick);
  useEffect(() => { if (sheet === 'challenges') setSeenTick(challengeTick); }, [sheet, challengeTick]);
  // The round comes first: when it starts needing this player, an open side game or challenge closes. Opened again during
  // the round, the side games show paused (board Side_paused) until the round is done with them.
  const wasNeeded = useRef(needed);
  useEffect(() => {
    const started = needed && !wasNeeded.current; wasNeeded.current = needed;
    if (!started || (sheet !== 'games' && sheet !== 'challenges')) return;
    setSheet(null); setPausedNote(true);
  }, [needed, sheet]);
  // Its own timer: closing the sheet above re-runs that effect, which must not cancel the hiding.
  useEffect(() => {
    if (!pausedNote) return;
    const hide = setTimeout(() => setPausedNote(false), 4000); return () => clearTimeout(hide);
  }, [pausedNote]);
  // Something changed in the challenges while they were closed: a dot on the Menu button.
  const news = state.settings.sideGames && challengeTick !== seenTick;
  // The menu's “you” card: place and points (when scores are shown) and the team.
  const me = state.players.find(player => player.id === state.selfPlayerId);
  const ranked = [...(state.view.standings ?? [])].sort((a, b) => Number(b.amountMilli) - Number(a.amountMilli));
  const at = ranked.findIndex(entry => entry.playerId === state.selfPlayerId);
  const team = state.view.teamStandings?.find(entry => entry.memberIds.includes(state.selfPlayerId ?? ''))?.name;
  const meLine = [canSeeScores && at >= 0 ? place(at + 1, language) : null, canSeeScores && at >= 0 ? x('pointsLine', { points: Math.round(Number(ranked[at]!.amountMilli) / 1000).toLocaleString() }) : null, team].filter(Boolean).join(' · ');
  // Under each name in Players: the team and, when scores are shown, the points (canvas board DockPlayers).
  const playerLine = (id: string) => { const entry = ranked.find(row => row.playerId === id);
    return [state.view.teamStandings?.find(row => row.memberIds.includes(id))?.name, canSeeScores && entry ? x('pointsLine', { points: Math.round(Number(entry.amountMilli) / 1000).toLocaleString() }) : null].filter(Boolean).join(' · '); };
  const myPoints = canSeeScores && at >= 0 ? Math.round(Number(ranked[at]!.amountMilli) / 1000) : 0;
  // In the lobby the head says where you are (board LobbyPhoneMore): the room and your points.
  const lobbyLine = [d('roomLine', { code: formatRoomCode(state.roomCode) }), canSeeScores ? d('points', { points: myPoints.toLocaleString() }) : null].filter(Boolean).join(' · ');
  // Players (board DockPlayers): search from the host list's size on, the first rows, then “and N more”.
  const searchable = state.players.length >= HOST_LIST_SEARCH_FROM;
  const found = searchable ? filterPlayers(state.players, playerQuery, 'all') : state.players;
  const shownPlayers = searchable && !playerQuery.trim() ? found.slice(0, PHONE_PLAYERS_SHOWN) : found;
  const canChallenge = sideGames && !needed && !state.arcade;
  const challengeTile = state.settings.sideGames && <button type="button" aria-disabled={needed} onClick={() => { if (!needed) open('challenges', 'menu'); }}>
    {icon('challenge')}<small>{x('challenge')}{challengeTick !== seenTick && <span className="dock-dot" aria-label={x('news')} />}</small></button>;
  const birthdayTile = state.birthdayVote && !state.birthdayVote.ready && <button type="button" disabled={birthdayBusy} aria-pressed={state.birthdayVote.voted} onClick={() => {
    setBirthdayBusy(true); setBirthdayError(false);
    void roomApi(`/api/rooms/${state.view.sessionId}/birthday-vote`, { vote: !state.birthdayVote?.voted })
      .catch(() => setBirthdayError(true)).finally(() => setBirthdayBusy(false));
  }}>{icon('birthday')}<small>{rounds(state.birthdayVote.voted ? 'unsing' : 'sing')}</small></button>;
  // Feedback lives in the menu on phones (the edge tab would lie over a round's answers, feedback.css): next to ✕ in a
  // round, at the end of the footer in the lobby, where the footer has room.
  const feedbackButton = <button type="button" className="menu-feedback" aria-label={d('feedback')} title={d('feedback')} onClick={() => { close(); openFeedback(); }}><Icon name="flag" size={18} /></button>;
  const languageName = (code: Language) => { try { return new Intl.DisplayNames([language], { type: 'language' }).of(code) ?? code; } catch { return code; } };
  return <>
    {state.birthdayVote?.ready && <p className="side-paused-note" role="status">{rounds('birthdayReady')}</p>}
    {pausedNote && <p className="side-paused-note" role="status">{x('sidePaused')}</p>}
    {/* Being challenged (or your move) shows at the top of the screen, no menu needed. */}
    {sideGames && <ChallengeAlert state={state} challenges={sheet === 'challenges' ? [] : challenges.data?.challenges ?? []} needed={needed} onOpen={() => setSheet('challenges')} />}
    {/* The dock (canvas page 21): always at the bottom, the same place in the lobby, between rounds and during a round.
        Between rounds the full bar; while this phone is needed (answering, playing) the slim one: Menu, React, Break. */}
    <nav className={`phone-dock-bar${needed ? ' slim' : ''}`} aria-label={x('dockLabel')}>
      <button type="button" className="dock-item dock-menu" aria-haspopup="dialog" aria-expanded={sheet === 'menu'} onClick={() => setSheet(sheet === 'menu' ? null : 'menu')}>
        <span className="dock-icon"><Icon name="menu" size={20} />{news && <span className="dock-dot" aria-label={x('news')} />}</span><small>{x('menu')}</small>
      </button>
      {!needed && canSeeScores && <button type="button" className="dock-item" aria-haspopup="dialog" aria-expanded={sheet === 'scores'} onClick={() => setSheet(sheet === 'scores' ? null : 'scores')}>
        <span className="dock-icon">{icon('scores')}</span><small>{x('dockScores')}</small></button>}
      {(state.settings.reactions || sounding) && <button type="button" className="dock-item dock-react" aria-haspopup="dialog" aria-expanded={sheet === 'react'}
        title={t('react.open')} onClick={() => setSheet(sheet === 'react' ? null : 'react')}>
        <span className="dock-icon">{icon('react')}</span><small>{x('react')}</small></button>}
      {!needed && state.settings.chat && <button type="button" className="dock-item" aria-haspopup="dialog" aria-expanded={sheet === 'chat'} onClick={() => setSheet(sheet === 'chat' ? null : 'chat')}>
        <span className="dock-icon">{icon('chat')}</span><small>{chat('title')}</small></button>}
      {lobby && sounding && <button type="button" className="dock-item" aria-haspopup="dialog" aria-expanded={sheet === 'react'} onClick={() => setSheet(sheet === 'react' ? null : 'react')}>
        <span className="dock-icon">{icon('sound')}</span><small>{x('dockSounds')}</small></button>}
      {state.settings.breakVotes && state.view.status === 'RUNNING' && <button type="button" className="dock-item" aria-pressed={state.break.voted} onClick={() => onBreak(!state.break.voted)}>
        <span className="dock-icon">{icon('break')}</span><small>{t('break.vote')} {state.break.votes}/{state.break.needed}</small></button>}
    </nav>
    {sheet === 'menu' && <BottomSheet key="menu" title={x('menu')} onClose={close} resizable headless={lobby} actions={lobby ? undefined : feedbackButton}>
      {/* You: place, points and team, and your look one tap away (boards DockMenu, LobbyPhoneMore). */}
      {me && <div className={`menu-me${lobby ? ' in-lobby' : ''}`}><Avatar look={me.look} size={lobby ? 40 : 44} /><span className="menu-me-text"><strong>{me.displayName}</strong>
        {(lobby ? lobbyLine : meLine) && <small>{lobby ? lobbyLine : meLine}</small>}</span>
        <button type="button" className="menu-me-look" onClick={() => { close(); onChangeLook(); }}>{lobby ? d('editLook') : x('changeLook')}</button></div>}
      {lobby ? <>
        {/* The lobby: what you can do during the game, then the side games (board LobbyPhoneMore). */}
        <h3 className="menu-group">{d('duringGame')}</h3>
        <nav className="phone-dock" aria-label={d('duringGame')}>
          {canSeeScores && <button type="button" onClick={() => open('scores', 'menu')}>{icon('scores')}<small>{x('dockScores')}</small></button>}
          <button type="button" onClick={() => open('players', 'menu')}>{icon('players')}<small>{x('dockPlayers')}</small></button>
          {state.settings.chat && <button type="button" onClick={() => open('chat', 'menu')}>{icon('chat')}<small>{chat('title')}</small></button>}
          {state.settings.reactions && <button type="button" onClick={() => open('react', 'menu')}>{icon('react')}<small>{x('react')}</small></button>}
          {sounding && <button type="button" onClick={() => open('react', 'menu')}>{icon('sound')}<small>{x('dockSounds')}</small></button>}
          <button type="button" onClick={() => open('mic', 'menu')}><span className="phone-menu-icon" aria-hidden="true"><Icon name="mic" size={22} /></span><small>{d('micTest')}</small></button>
          <button type="button" onClick={() => open('settings', 'menu')}><span className="phone-menu-icon" aria-hidden="true"><Icon name="sliders-horizontal" size={22} /></span><small>{d('settings')}</small></button>
          {birthdayTile}
        </nav>
        {state.settings.sideGames && <><h3 className="menu-group">{d('sideGames')}</h3>
          <nav className="phone-dock" aria-label={d('sideGames')}>
            {(['slots', 'blackjack', 'packs'] as const).map(game => <button key={game} type="button" onClick={() => { setSideGame(game); open('games', 'menu'); }}>{icon(game)}<small>{sideGameLabel(game)}</small></button>)}
            {challengeTile}
          </nav></>}
      </> : <nav className="phone-dock" aria-label={x('more')}>
        {canSeeScores && <button type="button" onClick={() => open('scores', 'menu')}>{icon('scores')}<small>{x('dockScores')}</small></button>}
        <button type="button" onClick={() => open('players', 'menu')}>{icon('players')}<small>{x('dockPlayers')}</small></button>
        {state.settings.chat && <button type="button" onClick={() => open('chat', 'menu')}>{icon('chat')}<small>{chat('title')}</small></button>}
        {(state.settings.reactions || sounding) && <button type="button" onClick={() => open('react', 'menu')}>{icon('react')}<small>{x('react')}</small></button>}
        {state.settings.breakVotes && state.view.status === 'RUNNING' && <button type="button" aria-pressed={state.break.voted} onClick={() => { onBreak(!state.break.voted); close(); }}>
          {icon('break')}<small>{t('break.vote')} {state.break.votes}/{state.break.needed}</small></button>}
        {state.settings.sideGames && <button type="button" onClick={() => open('games', 'menu')}>
          {icon('games')}<small>{d('sideGamesPausedTile')}</small></button>}
        {challengeTile}
        {birthdayTile}
      </nav>}
      {birthdayError && <p role="alert">{rounds('birthdayFailed')}</p>}
      {needed && state.settings.sideGames && <p className="menu-note">{x('sidePausedNote')}</p>}
      <div className={`phone-menu-footer${lobby ? ' in-lobby' : ''}`}>
        {!lobby && <button type="button" className="menu-settings" onClick={() => open('settings', 'menu')}>{icon('effects')}<small>{x('thisPhone')}</small></button>}
        <button type="button" className="menu-language" onClick={() => open('language', 'menu')}>{icon('language')}<small>{LANGUAGES[language]}</small></button>
        {!state.arcade && <button type="button" className="leave-room" aria-haspopup="dialog" onClick={() => open('leave', 'menu')}><small>{lobby ? d('leaveRoom') : x('leave')}</small></button>}
        {lobby && feedbackButton}
      </div>
    </BottomSheet>}
    {sheet === 'leave' && <BottomSheet title={d('leaveTitle')} onClose={close} leadingAction={back}>
      {/* Leaving keeps the seat (board DockLeave): the player joins again with the code and taps their name. */}
      <p className="leave-sheet-text">{myPoints > 0 ? d('leaveText', { points: myPoints.toLocaleString() }) : d('leaveTextNoPoints')}</p>
      <div className="leave-sheet-actions"><a className="leave-room leave-sheet-go" href="/">{d('leaveConfirm')}</a>
        <button type="button" className="leave-sheet-stay" onClick={() => (backTo ? open(backTo) : close())}>{d('stay')}</button></div>
    </BottomSheet>}
    {/* The phone's language: the game's standard texts follow it; what the game's author wrote stays as written. */}
    {sheet === 'language' && <BottomSheet title={translate(PHONE_TEXTS, 'languageTitle')} onClose={close} leadingAction={back}><div className="language-choices" role="group" aria-label={translate(PHONE_TEXTS, 'language')}>
      {(Object.keys(LANGUAGES) as Language[]).map(code => <button key={code} type="button" lang={code} aria-label={LANGUAGES[code]} aria-pressed={language === code} onClick={() => { chooseLanguage(code); close(); }}>
        <span className="language-names"><strong>{LANGUAGES[code]}</strong><small lang={language}>{languageName(code)}</small></span>{language === code && <Icon name="check" size={18} />}</button>)}</div>
      <p className="sheet-note">{x('languageNote')}</p></BottomSheet>}
    {sheet === 'settings' && <BottomSheet title={x('thisPhone')} onClose={close} leadingAction={back}>
      <div className="phone-switches">
        <PhoneSwitch icon="volume-2" label={x('sound')} hint={x('soundHint')} on={sound} onChange={next => { unlockSound(); setSound(next); setSoundState(next); }} />
        <PhoneSwitch icon="sparkles" label={x('effects')} hint={x('effectsHint')} on={effects} onChange={next => {
          setEffects(next); const chosen = screenEffect(); setPhoneFeedback('screen', next ? (chosen === 'plain' ? 'confetti' : chosen) : 'plain'); }} />
        {rumbleAvailable() && <PhoneSwitch icon="vibrate" label={x('vibrate')} hint={x('vibrateHint')} on={vibration} onChange={next => {
          setVibration(next); setPhoneFeedback('rumble', next ? 'on' : 'off'); if (next) rumble(80); else navigator.vibrate(0); }} />}
        <PhoneSwitch icon="type" label={x('biggerText')} hint={x('biggerTextHint')} on={big} onChange={next => { setBig(next); setPhoneFeedback('text', next ? 'big' : 'normal'); }} />
        {lobby && <button type="button" className="phone-switch-row phone-switch-link" onClick={() => open('mic', 'settings')}><Icon name="mic" size={20} />
          <span className="phone-switch-text"><span>{x('testMic')}</span><small>{x('testMicHint')}</small></span><Icon name="chevron-right" size={18} /></button>}
      </div>
      {/* The kind of sound and screen effect, where the game lets players choose (in the lobby). */}
      {lobby && state.view.phoneEffects === true && <section className="phone-settings-effects"><h3>{x('effectStyle')}</h3>
        <PhoneFeedbackPanel canCustomize microphone={false} vibration={false} />
      </section>}
    </BottomSheet>}
    {sheet === 'mic' && <BottomSheet title={x('micTitle')} onClose={close} leadingAction={back}><MicrophoneTest /></BottomSheet>}
    {sheet === 'scores' && <BottomSheet title={x('dockScores')} onClose={close} leadingAction={back}>{lobby && !state.view.standings?.length ? <p className="sheet-note">{d('scoresLater')}</p> : scores}</BottomSheet>}
    {sheet === 'players' && <BottomSheet title={t('players.title', { count: state.players.length })} onClose={close} leadingAction={back}>
      {/* Board DockPlayers: search (from the host list's size on), each player with team · points and Challenge. */}
      {searchable && <label className="sheet-search"><Icon name="search" size={16} /><input type="search" value={playerQuery} placeholder={d('findPlayer')} aria-label={d('findPlayer')}
        onChange={event => setPlayerQuery(event.target.value)} /></label>}
      <ul className="sheet-players">{shownPlayers.map(player => { const mine = player.id === state.selfPlayerId; const line = player.connected ? playerLine(player.id) : d('seatKept');
        return <li key={player.id}><span className="sheet-player-face"><Avatar look={player.look} size={36} />
          <span className={`dot ${player.connected ? 'on' : 'off'}`} role="img" aria-label={x(player.connected ? 'connected' : 'disconnected')} /></span>
          <span className="sheet-player-text"><span>{mine ? d('you', { name: player.displayName }) : player.displayName}</span>{line && <small>{line}</small>}</span>
          {canChallenge && !mine && player.connected && <button type="button" className="sheet-player-challenge" aria-label={d('challengeName', { name: player.displayName })}
            onClick={() => { setChallengeWho(player.id); setChallengeGame(null); setBackTo('players'); setSheet('challenges'); }}>{d('challenge')}</button>}
        </li>; })}</ul>
      {searchable && !playerQuery.trim() && found.length > shownPlayers.length && <p className="sheet-note">{d('morePlayers', { count: found.length - shownPlayers.length })}</p>}
      {searchable && playerQuery.trim() && !found.length && <p className="sheet-note">{d('noPlayer')}</p>}
    </BottomSheet>}
    {sheet === 'games' && sideGames && <SideGamesSheet title={x('sideGames')} onClose={close} sessionId={sessionId} selfId={state.selfPlayerId}
      selected={sideGame} onSelect={setSideGame} withChips={chips} icons={state.view.presentation.phoneMenuIcons} state={wallet} paused={needed} onChallenge={game => { if (!needed) { setChallengeGame(game); open('challenges', backTo); } }} />}
    {sheet === 'challenges' && sideGames && <Challenges title={x('challenges')} onClose={close}
      sessionId={sessionId} selfId={state.selfPlayerId} players={state.players} withChips={chips} state={challenges} offset={offset} startWith={challengeGame} against={challengeWho} />}
    {sheet === 'chat' && state.settings.chat && <BottomSheet title={chat('title')} onClose={close} leadingAction={back}><RoomChat state={state} onGifs={() => open('gifs', 'chat')} /></BottomSheet>}
    {sheet === 'gifs' && state.settings.chat && <BottomSheet title={chat('gifs')} onClose={close} leadingAction={back}><GifPicker sessionId={state.view.sessionId} onSent={() => open('chat')} /></BottomSheet>}
    {sheet === 'react' && <BottomSheet title={t('react.open')} onClose={close}><ReactionTray onSend={onReact} choices={state.settings.reactionChoices} limit={state.settings.reactionLimit}
      own={state.view.party?.reactions ?? []} reactions={state.settings.reactions} onSound={onSound}
      sounds={sounding ? { list: state.view.party?.sounds ?? [], waitUntil: soundUntil, offset } : undefined} /></BottomSheet>}
  </>;
}
