import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { playerNeeded, TEXT_DEFAULTS, type HeadToHeadKey, type PhoneMenuAction, type RoomSnapshot } from '@party/contracts';
import { useText } from '../presentation/look.js';
import { MicrophoneTest } from './microphone-test.js';
import { RoomChat } from './chat.js';
import { GifPicker } from './gif-picker.js';
import { ReactionTray } from './reactions.js';
import { ChallengeAlert } from './challenge-alert.js';
import { recordSidePlay } from '../side-games/side-history.js';
import { soundOn, unlockSound } from './celebrate.js';
import { translate, useTexts, type TextKeyOf } from '../i18n/texts.js';
import { roomApi } from '../room/api.js';
import { Icon } from '../presentation/icons.js';
import { PhoneMenuIcon } from './phone-menu-icon.js';
import { BottomSheet } from './bottom-sheet.js';
import { SideGamesSheet, type SideGame } from '../side-games/side-games.js';
import { Challenges } from '../side-games/challenges.js';
import { isMyTurn } from '../side-games/side-api.js';
import { useSideWallet } from '../side-games/use-side-wallet.js';
import { useChallenges } from '../side-games/use-challenges.js';
import { phoneSheets, usePhoneSheets, type PhoneSheet } from './phone-line.js';
import { useChatFeed, useChatUnread } from './chat-feed.js';
import { LeavePage, MenuHome, PlayersPage, ScoresPage } from './phone-menu.js';
import { ThisPhonePage, useBiggerText } from './this-phone.js';
import { SheetRow } from './sheet-parts.js';
import './room-extras.css';
import './phone-menu.css';

// Feedback loads only when someone opens it (as the feedback button does), so phones do not download it up front.
const FeedbackPanel = lazy(() => import('../feedback/feedback-panel.js').then(module => ({ default: module.FeedbackPanel })));

const x = (key: TextKeyOf<'room-extras'>, values?: Record<string, string | number>) => translate('room-extras', key, values);
const m = (key: TextKeyOf<'phone-menu'>) => translate('phone-menu', key);

/**
 * The phone keeps the round on screen and everything else in one sheet (canvas page 51): the menu, and under it Scores,
 * Players, Chat (with GIFs), React and Sounds, This phone (microphone, feedback) and Leave, each sliding in inside the same
 * sheet. The bar at the bottom is only in the lobby (page 50); during the game Menu and React sit in the line at the top
 * (phone-line.tsx), which opens the same sheet.
 */
export function PhoneDock({ state, canSeeScores, onChangeLook, onReact, onBreak, challengeTick, onSound, soundUntil = 0, offset = 0, openGames = null }: {
  state: RoomSnapshot; canSeeScores: boolean; onChangeLook: () => void; onReact: (reaction: number) => void; onBreak: (vote: boolean) => void; challengeTick: number;
  onSound?: (sound: number) => void; soundUntil?: number; offset?: number;
  /** A request from the lobby's “Your games”: open the side games at this game (null: the list). `at` makes each tap a new request. */
  openGames?: { game: SideGame | null; at: number } | null;
}) {
  // The soundboard shows while the host allows it and the game has sounds.
  const sounding = state.settings.soundboard !== false && (state.view.party?.sounds.length ?? 0) > 0;
  const t = useText(); const chat = useTexts('room-chat'); const rounds = useTexts('roundControls');
  const [birthdayError, setBirthdayError] = useState(false); const [birthdayBusy, setBirthdayBusy] = useState(false);
  const { sheet, motion, chat: chatStart } = usePhoneSheets();
  const [sound, setSoundState] = useState(soundOn);
  // The sheets belong to this room and player: none stays open into another (or after leaving).
  useEffect(() => () => phoneSheets.reset(), []);
  const go = (page: Exclude<PhoneSheet, null>) => phoneSheets.go(page);
  // A head-to-head game picked in the side games list opens a new challenge for it; Challenge in Players, one against that player.
  const [challengeGame, setChallengeGame] = useState<HeadToHeadKey | null>(null);
  const [challengeWho, setChallengeWho] = useState<string | null>(null);
  const [big, setBig] = useBiggerText();
  // Sound needs a first tap on phones; any tap in the dock (or an answer) prepares it.
  useEffect(() => { const prepare = () => unlockSound(); window.addEventListener('pointerdown', prepare, { once: true }); return () => window.removeEventListener('pointerdown', prepare); }, []);
  const [sideGame, setSideGameState] = useState<SideGame | null>(null);
  // Each game opened counts for the lobby's quick picks (kept on this phone).
  const setSideGame = (game: SideGame | null) => { if (game) recordSidePlay(game); setSideGameState(game); };
  const lobby = state.view.status === 'LOBBY';
  // The game starts: the bar slides down and out (360 ms) while the line's two buttons pop in at the top; back in the
  // lobby the bar comes back up (canvas page 50, How it moves). Reduced motion: it just switches (room-extras.css).
  const [leaving, setLeaving] = useState(false); const wasLobby = useRef(lobby); const [arriving, setArriving] = useState(false);
  useEffect(() => {
    if (wasLobby.current === lobby) return; wasLobby.current = lobby;
    if (lobby) { setArriving(true); const done = setTimeout(() => setArriving(false), 400); return () => clearTimeout(done); }
    setLeaving(true); document.documentElement.classList.add('phone-line-enter');
    const done = setTimeout(() => { setLeaving(false); document.documentElement.classList.remove('phone-line-enter'); }, 400);
    return () => { clearTimeout(done); document.documentElement.classList.remove('phone-line-enter'); };
  }, [lobby]);
  // The line's reactions close with ×, or once this phone answers (the answer is what the line is for then).
  const answered = state.view.ownSubmission ? `${state.view.stage?.id}:${JSON.stringify(state.view.ownSubmission.value)}` : null; const lastAnswer = useRef(answered);
  useEffect(() => { if (answered !== lastAnswer.current && answered) phoneSheets.strip(false); lastAnswer.current = answered; }, [answered]);
  // Reactions turned off by the host: the line's reactions close too.
  useEffect(() => { if (!state.settings.reactions) phoneSheets.strip(false); }, [state.settings.reactions]);
  const breakMark = t('break.icon');
  const icon = (action: PhoneMenuAction) => <PhoneMenuIcon action={action} icons={state.view.presentation.phoneMenuIcons}
    muted={!sound} breakMark={action === 'break' && breakMark !== TEXT_DEFAULTS['break.icon'] ? breakMark : undefined} />;
  // Side games pause whenever the game needs this player: the sheet closes and a note says why.
  const needed = playerNeeded(state.view, state.selfPlayerId);
  const { sessionId } = state.view;
  const { sideGames, chips } = state.settings;
  const wallet = useSideWallet(sessionId, state.selfPlayerId, sideGames && (sheet === 'menu' || sheet === 'games'), chips);
  const challenges = useChallenges(sessionId, state.selfPlayerId, sideGames, chips, challengeTick);
  // The chat: asked often while it is open, now and then otherwise, so the menu's card and dot know about new messages.
  const chatOn = Boolean(state.settings.chat);
  const chatPath = chatOn ? `/api/rooms/${sessionId}/chat` : null;
  const chatView = useChatFeed(chatPath, sheet === 'chat' ? 3000 : sheet === 'menu' ? 5000 : 15000);
  const unread = useChatUnread(chatOn ? chatView : undefined, sessionId, state.selfPlayerId);
  const close = useCallback(() => {
    if (phoneSheets.get().sheet === 'games') void challenges.refresh();
    phoneSheets.open(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const back = useCallback(() => phoneSheets.back(), []);
  useEffect(() => {
    if ((!sideGames && (sheet === 'games' || sheet === 'challenges')) || (!chatOn && (sheet === 'chat' || sheet === 'gifs'))) phoneSheets.open(null);
  }, [sideGames, chatOn, sheet]);
  useEffect(() => {
    if (!openGames || !sideGames || needed) return;
    setSideGame(openGames.game); phoneSheets.open('games');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openGames]);
  const [pausedNote, setPausedNote] = useState(false);
  // A dot on Menu when something changed in the challenges (an invitation, a move) while they were closed.
  const [seenTick, setSeenTick] = useState(challengeTick);
  useEffect(() => { if (sheet === 'challenges') setSeenTick(challengeTick); }, [sheet, challengeTick]);
  // The round comes first: when it starts needing this player, an open side game or challenge closes. Opened again during
  // the round, the side games show paused (board Side_paused) until the round is done with them.
  const wasNeeded = useRef(needed);
  useEffect(() => {
    const started = needed && !wasNeeded.current; wasNeeded.current = needed;
    if (!started || (sheet !== 'games' && sheet !== 'challenges')) return;
    phoneSheets.open(null); setPausedNote(true);
  }, [needed, sheet]);
  // Its own timer: closing the sheet above re-runs that effect, which must not cancel the hiding.
  useEffect(() => {
    if (!pausedNote) return;
    const hide = setTimeout(() => setPausedNote(false), 4000); return () => clearTimeout(hide);
  }, [pausedNote]);
  // Something new for the Menu's dot (here and in the line): a challenge or your move, or a chat message not read yet.
  const news = (state.settings.sideGames && challengeTick !== seenTick) || unread.total > 0;
  useEffect(() => { phoneSheets.news(Boolean(news)); }, [news]);
  // The number behind Challenges: invitations to you and games where it is your move.
  const waiting = (challenges.data?.challenges ?? []).filter(entry => (entry.status === 'INVITED' && entry.mine === 'opponent') || isMyTurn(entry)).length;
  const breakVotes = state.settings.breakVotes && state.view.status === 'RUNNING' ? { votes: state.break.votes, needed: state.break.needed, voted: state.break.voted } : null;
  const birthday = state.birthdayVote && !state.birthdayVote.ready ? <SheetRow icon={icon('birthday')} label={rounds('sing')} chevron={false}>
    <button type="button" className={`menu-break-ask${state.birthdayVote.voted ? ' is-voted' : ''}`} disabled={birthdayBusy} aria-pressed={state.birthdayVote.voted} onClick={() => {
      setBirthdayBusy(true); setBirthdayError(false);
      void roomApi(`/api/rooms/${state.view.sessionId}/birthday-vote`, { vote: !state.birthdayVote?.voted })
        .catch(() => setBirthdayError(true)).finally(() => setBirthdayBusy(false));
    }}>{m(state.birthdayVote.voted ? 'takeBack' : 'ask')}</button></SheetRow> : null;
  const [picking, setPicking] = useState(false);
  const me = state.players.find(player => player.id === state.selfPlayerId);
  const canChallenge = sideGames && !needed && !state.arcade;
  const titles: Record<Exclude<PhoneSheet, 'games' | 'challenges' | null>, string> = {
    menu: x('menu'), scores: x('dockScores'), players: x('dockPlayers'), chat: chat('title'), gifs: chat('gifs'), react: x('react'),
    settings: x('thisPhone'), mic: m('microphone'), feedback: m('fbSheet'), leave: translate('phone-dock', 'leaveTitle'),
  };
  const page = sheet && sheet !== 'games' && sheet !== 'challenges' ? sheet : null;
  return <>
    {state.birthdayVote?.ready && <p className="side-paused-note" role="status">{rounds('birthdayReady')}</p>}
    {pausedNote && <p className="side-paused-note" role="status">{x('sidePaused')}</p>}
    {birthdayError && <p className="side-paused-note" role="alert">{rounds('birthdayFailed')}</p>}
    {/* Being challenged (or your move) shows at the top of the screen, no menu needed. */}
    {sideGames && <ChallengeAlert state={state} challenges={sheet === 'challenges' ? [] : challenges.data?.challenges ?? []} needed={needed} onOpen={() => phoneSheets.open('challenges')} />}
    {/* The bar at the bottom is only in the lobby (canvas page 50): during the game Menu and React are in the line at the
        top (phone-line.tsx) and everything else in the menu. It slides out as the game starts. */}
    {(lobby || leaving) && <nav className={`phone-dock-bar${leaving ? ' is-leaving' : ''}${arriving ? ' is-arriving' : ''}`} aria-label={x('dockLabel')} inert={leaving || undefined}>
      <button type="button" className="dock-item dock-menu" aria-haspopup="dialog" aria-expanded={sheet === 'menu'} onClick={() => phoneSheets.open(sheet === 'menu' ? null : 'menu')}>
        <span className="dock-icon"><Icon name={sheet === 'menu' ? 'x' : 'menu'} size={20} />{news && <span className="dock-dot" aria-label={x('news')} />}</span><small>{x('menu')}</small>
      </button>
      {canSeeScores && <button type="button" className="dock-item" aria-haspopup="dialog" aria-expanded={sheet === 'scores'} onClick={() => phoneSheets.open(sheet === 'scores' ? null : 'scores')}>
        <span className="dock-icon">{icon('scores')}</span><small>{x('dockScores')}</small></button>}
      {(state.settings.reactions || sounding) && <button type="button" className="dock-item dock-react" aria-haspopup="dialog" aria-expanded={sheet === 'react'}
        title={t('react.open')} onClick={() => phoneSheets.open(sheet === 'react' ? null : 'react')}>
        <span className="dock-icon">{icon('react')}</span><small>{x('react')}</small></button>}
      {chatOn && <button type="button" className="dock-item" aria-haspopup="dialog" aria-expanded={sheet === 'chat'} onClick={() => phoneSheets.open(sheet === 'chat' ? null : 'chat')}>
        <span className="dock-icon">{icon('chat')}{unread.total > 0 && <span className="dock-dot" aria-label={x('news')} />}</span><small>{chat('title')}</small></button>}
      {sounding && <button type="button" className="dock-item" aria-haspopup="dialog" aria-expanded={sheet === 'react'} onClick={() => phoneSheets.open(sheet === 'react' ? null : 'react')}>
        <span className="dock-icon">{icon('sound')}</span><small>{x('dockSounds')}</small></button>}
    </nav>}
    {page && <BottomSheet title={titles[page]} onClose={close} onBack={phoneSheets.canGoBack() ? back : undefined} headless={page === 'menu'} page={page} motion={motion}
      className={`phone-menu-sheet is-${page}${picking ? ' is-picking' : ''}`}>
      {page === 'menu' && <MenuHome state={state} lobby={lobby} canSeeScores={canSeeScores} chatOn={chatOn} unread={unread} sideGames={sideGames}
        chips={chips && wallet.wallet ? wallet.wallet.balance : null} challengesWaiting={waiting} needed={needed} breakVotes={breakVotes} onBreak={onBreak} birthday={birthday}
        reacting={state.settings.reactions || sounding} icon={icon} onChangeLook={onChangeLook} onClose={close} go={target => {
          if (target === 'challenges') { setChallengeGame(null); setChallengeWho(null); } go(target); }} />}
      {page === 'scores' && canSeeScores && <ScoresPage state={state} lobby={lobby} />}
      {page === 'players' && <PlayersPage state={state} canChallenge={canChallenge} chatOn={chatOn}
        onMessage={id => phoneSheets.go('chat', { channel: 'private', partner: id })}
        onChallenge={id => { setChallengeWho(id); setChallengeGame(null); phoneSheets.open('challenges'); }} />}
      {page === 'chat' && chatOn && <RoomChat key={`${chatStart?.channel ?? 'room'}:${chatStart?.partner ?? ''}`} state={state}
        startChannel={chatStart?.channel} startPartner={chatStart?.partner} onGifs={() => go('gifs')} />}
      {page === 'gifs' && chatOn && <GifPicker sessionId={state.view.sessionId} onSent={back} />}
      {page === 'react' && <ReactionTray onSend={onReact} choices={state.settings.reactionChoices} limit={state.settings.reactionLimit} playerId={state.selfPlayerId}
        own={state.view.party?.reactions ?? []} reactions={state.settings.reactions} onSound={onSound}
        sounds={sounding ? { list: state.view.party?.sounds ?? [], waitUntil: soundUntil, offset } : undefined} />}
      {page === 'settings' && <ThisPhonePage lobby={lobby} effectsChoice={state.view.phoneEffects === true} big={big} onBig={setBig} onSound={setSoundState} onMic={() => go('mic')} onFeedback={() => go('feedback')} />}
      {page === 'mic' && <MicrophoneTest />}
      {page === 'feedback' && <Suspense fallback={null}><FeedbackPanel embedded knownName={me?.displayName} onClose={close} onPicking={setPicking} /></Suspense>}
      {page === 'leave' && <LeavePage state={state} onStay={back} />}
    </BottomSheet>}
    {sheet === 'games' && sideGames && <SideGamesSheet title={x('sideGames')} onClose={close} sessionId={sessionId} selfId={state.selfPlayerId}
      selected={sideGame} onSelect={setSideGame} withChips={chips} icons={state.view.presentation.phoneMenuIcons} state={wallet} paused={needed} onChallenge={game => { if (!needed) { setChallengeGame(game); phoneSheets.open('challenges'); } }} />}
    {sheet === 'challenges' && sideGames && <Challenges title={x('challenges')} onClose={close}
      sessionId={sessionId} selfId={state.selfPlayerId} players={state.players} withChips={chips} state={challenges} offset={offset} startWith={challengeGame} against={challengeWho}
      onChat={chatOn ? id => phoneSheets.go('chat', { channel: 'private', partner: id }) : undefined} />}
  </>;
}
