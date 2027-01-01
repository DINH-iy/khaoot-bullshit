import { ScreenCorner } from './screen-corner.js';
import { SlideAnswers, answerAccent } from '../presentation/slide-answers.js';
import { Countdown } from '../minigames/shared/countdown.js';
import { Loader } from '../ui/loader.js';
import { useToasts } from '../ui/toasts.js';
import { currentTheme, schemeStyle } from '../theme.js';
import { PoolAimContext } from '../head-to-head/eight-ball/live-aim.js';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { testSeat } from './test-seat.js';
import { isSharedPrediction, answerMark, choiceLayout, screenTileColumns, cleanRoomCode, formatRoomCode, GameCommandSchema, GameIdSchema, namesRevision, type MediaStatus, ROOM_CODE_LENGTH, RoomLookSchema, type MusicProgress, type RoomSnapshot, type TextKey } from '@party/contracts';
import { newId, roomApi } from './api.js';
import { useRoom } from './use-room.js';
import { isUnavailablePageError } from '../navigation.js';
import { BigCode, CopyIcon, JoinLink, JoinQr, publicJoinUrl } from './join-qr.js';
import { HostInviteCard, HostLobbyChecks } from './host-lobby.js';
import { StageTimer, useRemaining } from './stage-timer.js';
import { RoundBackdropLayer, RoundCard, RoundIntro, useRoundCard } from './round-card.js';
import { SceneStepCard, scoreboardStep, StepChips } from './scene-step.js';
import { TerritoryCard } from '../territory/territory-card.js';

const TERRITORY_STEP = { side: 'after', name: 'territory' } as const;
import { afterRevealSound, useRevealHold, useScoreHold } from '../room-extras/score-hold.js';
import { ConnectionMenu, FloatingScores, HostDialog, Popover, RoundBar } from './room-chrome.js';
import { Icon } from '../presentation/icons.js';
import { AnswerInput, draftValue, emptyDraft, SaveLabel } from './answer-input.js';
import { AnswerStatus, CaptainStatus, OwnAnswer } from './answer-status.js';
import { NumberScreen } from './number-input.js';
import { AnswerChecks } from './answer-checks.js';
import { JudgePanel, leaderLine, ResultShowPick, Scoreboard, StageResults } from './results.js';
import { VoteBallot } from './vote.js';
import { picturesVote, showName } from './showcase/entries.js';
import { PictureVoteScreen } from './showcase/screen.js';
import { CaptionField } from './showcase/caption-field.js';
import { Avatar } from '../players/avatar.js';
import { SeatReclaim, SeatRequests } from './seat-reclaim.js';
import { ExpectedPeople, NameRequests } from './room-people.js';
import { KeyLinkedPage, KeySignInPage, NewKeyPage } from '../people/key-pages.js';
import { PlayerLobby } from './lobby-phone.js';
import type { SideGame } from '../side-games/side-games.js';
import { TeamForming, TeamRevealOverlay, TeamSummary, captainAnswers, ownTeam } from './teams.js';
import { TeamStepper, teamStepLine } from './team-board.js';
import { entranceGraphic } from './round-entrance-audio.js';
import { useWarmRoundAudio } from './round-audio.js';
import { RouteChoice } from './route-choice.js';
import { drawChoice, DrawPickDialog, MinigameDraw } from './minigame-draw.js';
import { StageActionSlot } from './stage-action.js';
import { ExplainPanel } from './explain-panel.js';
import { ExplainScreen } from '../how-it-works/explain-screen.js';
import { HowPhone, HowPhoneName, HowPhoneTime } from '../how-it-works/how-phone.js';
import { howShown } from '../how-it-works/shown.js';
import { notePlaying } from '../results/fresh.js';
import { hasRoundResult, RoundResult } from '../results/round-result.js';
import { playsOnBoard } from '../while-playing/eligible.js';
import { PlayHostTools } from '../while-playing/host-tools.js';
import { besideOf } from '../while-playing/rounds.js';
import { PlayScreen } from '../while-playing/screen.js';
import { CountMoment } from '../small-moments/count-screen.js';
import { CountSounds } from '../small-moments/count-sounds.js';
import { RoundMoment } from '../small-moments/round-screen.js';
import { BeforeResults, beforeScreen } from '../before-results/screen.js';
import { useBefore } from '../before-results/moment.js';
import { waitingFor, WaitingScreen } from '../results/waiting.js';
import { useDuelDone } from '../results/duel-hold.js';
import { duelOver } from '../results/rounds/duel.js';
import { ScoresResult } from '../results/rounds/scores.js';
import { roomStage } from './result-cards.js';
import { useCardsDone } from './showcase/cards-done.js';
import { ScoreBubbles } from './score-bubbles.js';
import { longText } from '../how-it-works/long-text.js';
import { DuelPanel } from './duel.js';
import { MinigameStage } from '../minigames/shared/minigame-stage.js';
import { MinigameMoment, useMinigameMoment } from '../minigames/shared/frame/minigame-frame.js';
import { MinigamePhoneHead } from '../minigames/shared/frame/phone-frame.js';
import { teamNow as teamNowOf } from '../minigames/shared/frame/team-frame.js';
import { MinigameScreenHead } from '../minigames/shared/frame/screen-frame.js';
import { gameName } from '../presentation/game-names.js';
import { isDefaultGraphQuestion } from '../minigames/draw-the-graph/graph-question.js';
import { DrawingAnswer } from '../drawing/drawing-answer.js';
import { MediaUpload, MediaView } from './media-upload.js';
import { PhoneDock } from '../room-extras/phone-dock.js';
import { PhoneControlsContext, PhoneLine, phoneSheets, TeamMark, type PhoneControls } from '../room-extras/phone-line.js';
import { SoundPlayer } from '../room-extras/sound-player.js';
import { EventSounds } from '../room-extras/event-sounds.js';
import { TeamCelebrationShow } from './celebration.js';
import { ReactionsOverlay } from '../room-extras/reactions.js';
import { RoomSettings, type RoomSettingsPart } from '../room-extras/room-settings.js';
import { RoomSettingsDialog } from '../room-extras/room-settings-dialog.js';
import { PointsCelebration } from '../room-extras/celebrate.js';
import { BreakOverlay, FinaleShow, finaleShown, WheelBadge, WheelDisc, WheelOverlay } from '../room-extras/show-extras.js';
import { formatPoints } from './results.js';
import { RoomSessionContext } from '../players/avatar.js';
import { LookBuilder, rememberLook, savedLook } from '../players/look-builder.js';
import { useMe } from '../people/use-me.js';
import { JoinScreen, type JoinProblems } from './join-screen.js';
import { hostMenuHref, useHostAccess } from '../owner/use-host-access.js';
import { ArcadeLeaderMenu, ArcadeLeaderNext, useArcadeRound } from '../arcade/arcade-round.js';
import { ArcadeResult, arcadeResultShown, useArcadeRevealDone } from '../arcade/arcade-result.js';
import './room.css';
import { useGameFonts } from '../presentation/theme-fonts.js';
import { useWarmPictures } from './warm-pictures.js';
import { useGameMediaLoad } from './load-game-media.js';
import { LookContext, themeClass, useThemeStyle, useBuiltLook, useLook, useMoment, type LookInput } from '../presentation/look.js';
import { useSiteThemeState } from '../presentation/site-look.js';
import { LeaveRoom } from '../room-extras/leave-room.js';
import { AnswerOptionLabel, PlaceholderFillContext, PositionedSlideText, SceneTextBoxes, SlideTextLayer, SceneTextContent, sceneTextProps, usesSlideTypography, withoutMarks } from '../presentation/scene-text.js';
import { useScenePlaceAwards } from '../presentation/scene-place-awards.js';
import { SlideChip, SlideTimer } from '../presentation/slide-timer.js';
import { wheelCues } from '../room-extras/wheel-clicks.js';
import { WheelStill } from '../room-extras/wheel-still.js';
import { ScreenLetterbox } from './screen-letterbox.js';
import { NextSceneLayer } from '../next-scene/layer.js';
import { heldTime, useArriving } from '../next-scene/running.js';
import { useMusicDip } from '../room-extras/music-dip.js';
import { SlideImages } from '../presentation/slide-images.js';
import { SceneComposition } from '../presentation/scene-composition.js';
import { EyesOnScreen, MediaHostControls, StageMedia, StageYouTube, ZoomEyes, type MediaCommand, type MediaReport } from './stage-media.js';
import { RoundAbout } from './round-about.js';
import { ClipControls } from './host/clip-controls.js';
import { ConnectionButton, ConnectionPill, connectionQuality, type ConnectionInfo } from './phone-connection.js';
import { OfflineBanner, RoomGone, ScreenOffline, type FinalScores } from './room-gone.js';
import { effectiveMusicTransport, MusicPlayer } from './music-player.js';
import { HostMusicControls } from './host-music-controls.js';
import { translate, useTexts, type TextKeyOf } from '../i18n/texts.js';
import { useLanguage } from '../i18n/language.js';
import { asGameLanguage } from '../i18n/game-language.js';
import { withPhoneLook, phoneTextStyle } from '../presentation/phone-look.js';
import { localizeStage } from '../presentation/scene-translations.js';
import { GetReady, useGetReady } from './get-ready.js';
import { MinigamePaused } from '../minigames/shared/frame/phone-frame.js';
// The room's own words in this device's language (the game's texts are `t`, the host's controls `h`).
const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);
import { HostPlayerList } from './host-player-list.js';
import { previewEditorId } from '../navigation.js';
import { answerFit } from './answer-fit.js';
import { Mark } from '../presentation/mark-icons.js';
import { LobbySeats } from './lobby-seats.js';
import { hidesChip, AnsweredSeats, bettingDuel, captainRound, ChallengeCard, ChallengeClock, ScoreChips, isAuthoredSlide, isQuestionStage, LineBar, LineClock, kindMark, type LineTeam, progressKey, progressText, QuestionHead, questionLabel, ScreenHead, roundText, withRound } from './question-stage.js';
import { boardNow } from '../quiz-board/host.js';
import { QuizBoardPhone } from '../quiz-board/phone.js';
import { QuizBoardScreen } from '../quiz-board/screen.js';
import { ownTotal } from '../quiz-board/model.js';
import { pointsReveal, quizReveal } from './reveal-stage.js';
import { HostRoom } from './host/host-room.js';
import { canSkip, hostPrimaryStep, showsOnly } from './host/primary-step.js';
import { onSceneStep } from './host/step-list.js';
import { AnswersBoard } from './show-answers.js';
import { WhoWroteBoard, WhoWrotePhone } from './who-wrote.js';
import { AboutPlayerBoard, AboutPlayerPhone } from './about-player.js';
import { MostLikelyBoard, MostLikelyPhone } from './most-likely.js';
import { HostLobbyScreen } from './host/host-lobby-screen.js';
import { TvLobby } from './tv-lobby.js';
import type { MenuItem } from './host/round-tools.js';
import { MapRoundContext, preloadMap, retryMap } from '../maps/game-map.js';
import { useMapFiles, useReadySignal } from '../getting-ready/signal.js';
import { countReady, quarterShare } from '../getting-ready/host-ready.js';

const first = new URL(location.href);
// A host/display access token arrives once, in the first address; it is taken out of the address at once.
let pendingAccess = new URLSearchParams(first.hash.slice(1)).get('access');
if (pendingAccess) history.replaceState(null, '', `${first.pathname}${first.search}`);

// The room's music switched off: the player pauses (fading out) instead of going away.
const MUSIC_OFF = { paused: true } as const;

export function RoomScreen() {
  // The address when this screen opened: the arcade switches rooms without reloading the page (navigation.ts).
  const [{ initial, access }] = useState(() => { const taken = pendingAccess; pendingAccess = null; return { initial: new URL(location.href), access: taken }; });
  const [sessionId, setSessionId] = useState(() => GameIdSchema.safeParse(initial.searchParams.get('room')).data);
  const [roomCode, setRoomCode] = useState(cleanRoomCode(initial.searchParams.get('code') ?? '')); const [name, setName] = useState('');
  const [error, setError] = useState(''); const [closedMessage, setClosedMessage] = useState(''); const [busy, setBusy] = useState(Boolean(access)); const [ready, setReady] = useState(!access);
  const [claimDenied, setClaimDenied] = useState(false);
  const [localMusic, setLocalMusic] = useState<MusicProgress | null>(null);
  const [draft, setDraft] = useState(emptyDraft(null)); const [editingLook, setEditingLook] = useState(false); const [displayUrl, setDisplayUrl] = useState(''); const [timerSeconds, setTimerSeconds] = useState('30'); const [reclaiming, setReclaiming] = useState(false);
  const room = useRoom(ready ? sessionId : undefined, initial.searchParams.get('display') === '1'); const language = useLanguage();
  const snapshot = room.snapshot;
  const hostAccess = useHostAccess({ enabled: snapshot?.role === 'host', refreshOnFocus: true });
  const hostHref = hostMenuHref(hostAccess?.role);
  // A reveal waits for its sound (a drumroll before the answer): the screen shows the room as it was until then (score-hold.ts).
  const revealHold = useRevealHold(snapshot);
  const present = (from: RoomSnapshot | null | undefined) => {
    if (!from) return undefined;
    // The host's phone (Phone as remote) is a host screen that never plays the room's music, clips or sounds: they
    // stay with the laptop or the shared screen, so it acts as if the shared screen is elsewhere.
    const shown = afterRevealSound(from.remote ? { ...from, displayConnected: true } : from);
    if (!shown.view.stage) return shown;
    // A player's phone shows the scene's own phone title, size and colour (phone-look.ts).
    const localized = localizeStage(shown.view.stage, language); const stage = shown.role === 'player' ? withPhoneLook(localized) : localized;
    return stage === shown.view.stage ? shown : { ...shown, view: { ...shown.view, stage } };
  };
  const state = useMemo(() => present(revealHold.shown), [revealHold.shown, language]); // eslint-disable-line react-hooks/exhaustive-deps
  // The room's sounds follow the room as it is (the reveal's own sound plays as the reveal happens).
  const liveState = useMemo(() => revealHold.held ? present(snapshot) : state, [revealHold.held, snapshot, state]); // eslint-disable-line react-hooks/exhaustive-deps
  const account = useMe();
  // An arcade round: keeps this phone in its lobby and goes back there when the round ends.
  useArcadeRound(state);
  useEffect(() => {
    if (!access || !sessionId) return; let mounted = true;
    void roomApi(`/api/rooms/${sessionId}/claim`, { token: access }).then(() => { if (mounted) setReady(true); }).catch(cause => {
      if (!mounted) return;
      if (isUnavailablePageError(cause)) setClaimDenied(true);
      else setError(r('accessFailed'));
    }).finally(() => { if (mounted) setBusy(false); });
    return () => { mounted = false; };
  }, [sessionId]);
  // Each stage starts from its own blank answer (and its own item order).
  useEffect(() => { setDraft(emptyDraft(state?.view.stage?.input)); }, [state?.view.stage?.id]);
  // Back to the lobby: this room has ended and the game goes on in a fresh one. Phones and the shared screen
  // move over by themselves; a host tab enters it with the owner key.
  const moveTo = (next: string) => { const url = new URL(location.href); url.searchParams.set('room', next); url.hash = ''; history.replaceState(null, '', url); setSessionId(next); };
  // Only the snapshot of the room this screen is in counts (never a stale one from before a move).
  const nextRoom = state && state.view.sessionId === sessionId ? state.nextRoom : null; const myRole = state?.role; const remote = state?.remote === true;
  useEffect(() => {
    if (!nextRoom || !sessionId || !myRole) return; let mounted = true;
    // The owner's laptop enters with the owner's sign-in; the host's phone follows like a shared screen.
    const follow = myRole === 'host' && !remote ? roomApi(`/api/host/rooms/${nextRoom}/enter`, {}).then(() => nextRoom)
      : roomApi<{ sessionId: string }>(`/api/rooms/${sessionId}/follow`, { display: myRole === 'display' }).then(result => result.sessionId);
    void follow.then(next => { if (mounted) moveTo(next); }).catch(() => { if (mounted) setError(r('moved')); });
    return () => { mounted = false; };
  }, [nextRoom, sessionId, myRole, remote]);
  const roomRoot = useRef<HTMLElement>(null);
  const leaveClosedRoom = () => {
    const target = initial.searchParams.has('bench') ? window.top : window;
    (target ?? window).location.replace('/');
  };
  const roomUnavailable = claimDenied || room.denied || (state?.view.sessionId === sessionId && state?.roomClosed === true);
  // A phone says why its room ended (boards StRoomGone, StDenied) instead of jumping to the start page; the host and the screen still go.
  const lastSeen = useRef<{ role: string; code: string; title: string; scores: FinalScores } | null>(null);
  if (state) lastSeen.current = { role: state.role, code: state.roomCode, title: state.view.title, scores: { selfId: state.selfPlayerId ?? null,
    rows: state.view.standings.flatMap(row => { const player = state.players.find(entry => entry.id === row.playerId); return player ? [{ playerId: row.playerId, name: player.displayName, amountMilli: row.amountMilli }] : []; }) } };
  // Kept once known: the closed room's last snapshot may be followed by a refused reconnect.
  const goneRef = useRef<'seat' | 'closed' | null>(null);
  goneRef.current ??= room.seatTaken ? 'seat'
    : lastSeen.current?.role === 'player' && state?.view.sessionId === sessionId && state?.roomClosed === true ? 'closed' : null;
  const gone = goneRef.current;
  useEffect(() => { if (roomUnavailable && !gone) leaveClosedRoom(); }, [roomUnavailable, gone]);
  // The host panel's one open sheet (settings, invite, players, back to lobby), or none.
  const [sheet, setSheet] = useState<'settings' | 'invite' | 'players' | 'lobby' | null>(null);
  const backToLobby = () => {
    if (!sessionId) return; setSheet(null);
    void roomApi<{ sessionId: string }>(`/api/host/rooms/${sessionId}/restart`, { sessionId: newId(), commandId: newId() }).then(result => moveTo(result.sessionId))
      .catch(() => setError(h('lobbyFailed')));
  };
  // People in the room: make an account while joining (when allowed), then the new personal code is shown once before going in.
  const [makeAccount, setMakeAccount] = useState(false); const [newKey, setNewKey] = useState<{ name: string; key: string } | null>(null);
  // The personal-key page, and which “This phone now plays as …” the player has already moved on from.
  const [keyPage, setKeyPage] = useState(false); const [linkedSeen, setLinkedSeen] = useState<object | null>(null);
  const [returnFocus, setReturnFocus] = useState<'key' | 'seat' | null>(null);
  // The lobby's “Your games” asks the dock to open a side game.
  const [openGames, setOpenGames] = useState<{ game: SideGame | null; at: number } | null>(null);
  const [fieldProblems, setFieldProblems] = useState<JoinProblems>({});
  const join = async (displayName?: string) => {
    setBusy(true); setError(''); setFieldProblems({});
    try {
      if (makeAccount && !account.person && !displayName) {
        const made = await roomApi<{ name: string; key: string }>('/api/rooms/signup', { roomCode, name });
        await account.refresh(); setMakeAccount(false); setNewKey(made); return;
      }
      // Each test bench phone (seat) joins as its own player.
      const key = `party_join_${roomCode.trim().toUpperCase()}${testSeat ? `_seat${testSeat}` : ''}`; let joinId: string | null = null;
      try { joinId = localStorage.getItem(key); } catch { /* Online join can still work. */ }
      if (!joinId) { joinId = newId(); try { localStorage.setItem(key, joinId); } catch { /* optional recovery */ } }
      const look = savedLook();
      // A person joins under their own name (the server decides), with the look they had last time unless this phone has its own.
      const admission = { roomCode, displayName: displayName ?? account.person?.name ?? name, ...(look ? { look } : {}) };
      const result = await roomApi<{ sessionId: string }>('/api/rooms/join', { ...admission, joinId }).catch(cause => {
        // A host kick revokes the previous credential. An explicit join starts with a fresh one.
        if (!(cause instanceof Error) || !['UNAUTHORIZED', 'CREDENTIAL_EXPIRED'].includes(cause.message)) throw cause;
        const next = newId();
        try { localStorage.setItem(key, next); } catch { /* optional recovery */ }
        return roomApi<{ sessionId: string }>('/api/rooms/join', { ...admission, joinId: next });
      });
      history.replaceState(null, '', `/?room=${result.sessionId}`); setReady(true); setSessionId(result.sessionId); setNewKey(null);
    } catch (cause) {
      // A gone room or a taken name is said under its own field; anything else above the form.
      const code = cause instanceof Error ? cause.message : '';
      if (code === 'ROOM_NOT_AVAILABLE') setFieldProblems({ code: look.text('join.notFound') });
      // Under the name: “tap your name below” only when the people the host added are listed there.
      else if (code === 'NAME_TAKEN' && !displayName) setFieldProblems({ name: r(joinLook?.expected?.length && !account.person ? 'nameTakenBelow' : 'nameTakenOnly') });
      else setError(code === 'NAME_TAKEN' ? r('nameTaken') : code === 'SEAT_DENIED' ? management('banDenied') : r('joinFailed'));
    } finally { setBusy(false); }
  };
  // A test bench phone joins by itself under the name it was opened with (Player 1, Player 2…).
  const autoJoined = useRef(false);
  useEffect(() => {
    const preset = initial.searchParams.get('name')?.trim().slice(0, 40);
    if (!testSeat || !preset || sessionId || autoJoined.current || roomCode.length !== ROOM_CODE_LENGTH) return;
    autoJoined.current = true; setName(preset); void join(preset);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, sessionId]);
  const command = (type: string, extra: Record<string, unknown> = {}) => {
    if (!state) return; const base = { formatVersion: 1, commandId: newId(), sessionId: state.view.sessionId, type };
    room.send(GameCommandSchema.parse({ ...base, ...(namesRevision(type) ? { expectedRevision: state.view.revision } : {}), ...extra }));
  };
  const graphText = useTexts('draw-the-graph');
  const poolText = useTexts('hosted-pool'); const playText = useTexts('play');
  const [actionSlot, setActionSlot] = useState<HTMLElement | null>(null);
  const stage = state?.view.stage; const disabled = room.saving || Boolean(room.pending) || room.connection !== 'Connected' || revealHold.held;
  // A map round sends a dropped pin by itself (page 48: it counts when time is up). That quiet send must not grey the phone,
  // or Lock in would flicker after every drop; a later Lock in replaces it (use-room's quietPin).
  const pinSending = room.pending?.type === 'submission.submit' && room.pending.value.kind === 'minigame' && room.pending.value.open === true;
  const playDisabled = room.saving || (Boolean(room.pending) && !pinSending) || room.connection !== 'Connected' || revealHold.held;
  // Closing a spin returns a dedicated wheel scene to its idle view. On a
  // challenge the overlay must instead give way to the task underneath.
  const wheel = state?.view.wheel;
  const idleWheel = wheel?.ready ?? (stage?.info && wheel?.spin?.closed ? wheel.spin : null);
  // A step before the scene or after its reveal (scene-step.tsx): the scoreboard steps are the Scoreboard, the others a card of their own.
  const sceneStep = state && (state.view.status === 'RUNNING' || state.view.status === 'PAUSED') ? stage?.step : undefined;
  // Territory's step after a team round, and its end screen after the last scene (territory/territory-card.tsx).
  const territoryShown = Boolean(stage?.territory && state && (state.view.status === 'RUNNING' || state.view.status === 'PAUSED') && (sceneStep?.name === 'territory' || stage.territory.phase === 'end'));
  const cardsDone = useCardsDone(state, room.clockOffset); const duelDone = useDuelDone(stage);
  const stepCard = territoryShown ? sceneStep ?? TERRITORY_STEP : sceneStep && !scoreboardStep(sceneStep) ? sceneStep : undefined;
  const roundCard = useRoundCard(stage, room.clockOffset);
  // A Round scene in its graphic, or a show scene drawn in one without being a round (`plain`: no round number or name).
  // An explicit opening cue (including Off) takes precedence over the graphic's built-in score.
  const sceneOpen = state?.view.music?.scene.cues?.open;
  const openingCue = sceneOpen && sceneOpen !== 'default' ? sceneOpen : state?.settings.eventCues?.open;
  const roundIntro = Boolean(stage?.roundIntro && !stage.roundIntro.style && (stage.round || stage.roundIntro.plain));
  const closedPhase = useBefore(stage, room.clockOffset);
  // On the way to this scene (page 66): its own time stands still until the animation is over.
  const nextScene = state?.view.nextScene; const arriving = useArriving(nextScene, room.clockOffset);
  const remaining = heldTime(useRemaining(stage, room.clockOffset), nextScene, room.clockOffset); const timeUp = remaining === 0 && stage?.pausedRemainingMs === null;
  // A minigame in the game kit's frame (canvas page 22): its moment (How to play, 3-2-1, Play, Done, Result, Paused).
  const kitMoment = useMinigameMoment(state, stage, room.clockOffset);
  // An arcade round's own reveal (a map round's last answer, page 49) gives way to the result page a few seconds later.
  const revealDone = useArcadeRevealDone(state);
  // A party choice that draws a minigame shows the same draw as a one-scene draw (step 5.2): the kit's frame, its Draw moment.
  const mgMoment = stage?.kind === 'route' && stage.route?.method === 'draw' && (state?.view.status === 'RUNNING' || state?.view.status === 'PAUSED') ? 'draw' as const : sceneStep ? null : kitMoment;
  // A map round in the game: the map (library, tile settings, country shapes) loads in the lobby already, or at the latest
  // when the scene comes on (How to play, 3-2-1; an older server does not say), so the globe is there when play starts.
  // The minigame tryout's game holds every minigame: there only the map game itself counts.
  const mapRound = Boolean(state?.mapRound && !state.tryout) || stage?.minigame?.game === 'where-in-the-world' || Boolean(stage?.territory);
  const mapLanguage = asGameLanguage(language) ?? 'en';
  useEffect(() => { if (mapRound) preloadMap(mapLanguage); }, [mapRound, mapLanguage]);
  // The round entrance sounds are downloaded ahead on the screens that play them, so the first one is not cut short.
  useWarmRoundAudio((state?.role === 'display' || state?.role === 'host') && state.settings.eventSounds !== false, [entranceGraphic(stage)]);
  // A result moves only on a screen that saw its round being played (results/fresh.ts).
  useEffect(() => { if (stage && !stage.revealed) notePlaying(stage.id); }, [stage?.id, stage?.revealed]);
  // Getting ready (page 56): this device's own ring, and what it tells the host's screens (again after a reconnect).
  const mapFilesNow = useMapFiles(); const { signal: readySignal, report: filesReport } = useReadySignal(room.connection === 'Connected', state?.role === 'display' ? 1000 : undefined);
  const tellsFiles = mapRound && (state?.role === 'player' || state?.role === 'display'); const filesKey = filesReport ? `${filesReport.state}:${filesReport.quarter}` : '';
  useEffect(() => { if (tellsFiles && filesReport && room.connection === 'Connected') room.sendFiles(filesReport); }, [tellsFiles, filesKey, room.connection]);
  // Time is up with an answer chosen or typed but not sent (a choice, text, an order, an upload, a route vote): send it
  // anyway; the server still takes it during its short grace period. Drawings do the same in DrawingAnswer.
  useEffect(() => {
    if (!timeUp || state?.role !== 'player' || !stage?.input || stage.status !== 'ACTIVE' || state.view.ownSubmission || stage.input.kind === 'drawing') return;
    if (stage.route && !stage.route.canVote) return;
    if (stage.teams) { const mine = ownTeam(stage.teams); if (stage.teams.forming || !mine || (captainAnswers(stage.teams) && mine.captainId !== state.selfPlayerId)) return; }
    const value = draftValue(stage.input, draft);
    if (value) command('submission.submit', { stageRunId: stage.id, value });
  }, [timeUp]);
  // A choice tapped but not sent yet (no Save on tap): the server keeps it, so it still counts when the host closes the
  // round first. Sent again once the previous command is confirmed, so the last tap is the one kept.
  const sentPick = useRef('');
  useEffect(() => {
    if (state?.role !== 'player' || stage?.kind !== 'collect' || stage.input?.kind !== 'choice' || stage.status !== 'ACTIVE' || state.settings.saveOnTap || state.view.ownSubmission || room.pending) return;
    const pick = draft.text ? `${stage.id}:${draft.text}` : '';
    if (!pick || pick === sentPick.current) return;
    sentPick.current = pick; command('submission.pick', { stageRunId: stage.id, choiceKey: draft.text });
  }, [draft.text, stage?.id, stage?.status, room.pending]);
  // The game's look: from the room once joined, or (on the join screen) the look of the room whose code was entered.
  const [roomLook, setRoomLook] = useState<{ code: string; look: typeof RoomLookSchema['_output'] | null; missing?: boolean }>();
  // A code from a QR link (or a shared link): the join screen then only asks for a name.
  const [linkCode] = useState(roomCode);
  const firstCode = useRef(/^[A-Z2-9]{6}$/.test(roomCode) ? roomCode : null);
  const joinLook = roomLook?.code === roomCode ? roomLook.look : null;
  useEffect(() => {
    if (sessionId || !/^[A-Z2-9]{6}$/.test(roomCode)) return;
    const code = roomCode;
    let mounted = true;
    const fetchLook = () => { void roomApi(`/api/rooms/look/${code}`).then(data => {
      if (mounted) { firstCode.current = null; setRoomLook({ code, look: RoomLookSchema.safeParse(data).data ?? null }); }
    }).catch((cause: unknown) => {
      // Only "no open room" counts as a wrong code; a network hiccup keeps what was known.
      const missing = cause instanceof Error && cause.message === 'ROOM_NOT_AVAILABLE';
      if (mounted) { firstCode.current = null; setRoomLook(previous => missing ? { code, look: null, missing } : previous?.code === code ? previous : { code, look: null }); }
    }); };
    // Looked at again now and then: the host may add people (or allow accounts) while someone waits on this screen.
    fetchLook(); const again = setInterval(fetchLook, 10_000);
    return () => { mounted = false; clearInterval(again); };
  }, [roomCode, sessionId]);
  // Before a room is known, the join screen wears the site's look (Admin → Join screen); a room code typed in
  // shows that room's game look, and in the room the game's look applies.
  // The arcade wears the site's look too: an arcade round's own look (its texts) goes on top of it.
  const siteLook = useSiteThemeState();
  const siteTheme = siteLook?.theme; const presentation = state?.view.presentation; const inArcade = Boolean(state?.arcade);
  // The scene's intro and results can have their own look (owner, 14 Dec 2026): its background goes over the scene's.
  const screenLook = stage ? (stage.explain && (!stage.teams?.forming || stage.step?.side === 'before') ? stage.screens?.intro : stage.revealed ? stage.screens?.results : undefined) : undefined;
  const screenTheme = useMemo(() => screenLook && (screenLook.background || screenLook.backgroundMotion || screenLook.colors)
    ? { ...(screenLook.background ? { background: screenLook.background } : {}), ...(screenLook.backgroundMotion ? { backgroundMotion: screenLook.backgroundMotion } : {}), ...(screenLook.colors ? { colors: screenLook.colors } : {}) } : undefined, [screenLook]);
  const lookInput = useMemo<LookInput | undefined>(() => {
    if (presentation && screenTheme) return { ...presentation, themes: [...(inArcade && siteTheme ? [siteTheme] : []), ...(presentation.themes ?? []), screenTheme] };
    if (presentation) return inArcade && siteTheme ? { ...presentation, themes: [siteTheme, ...(presentation.themes ?? [])] } : presentation;
    return joinLook?.presentation ?? (siteTheme ? { themes: [siteTheme] } : undefined);
  }, [presentation, inArcade, siteTheme, joinLook, screenTheme]);
  const look = useBuiltLook(lookInput); const t = look.text;
  // The end screen's drumroll and fanfare lower the music for a moment (music-dip.ts).
  const musicDipped = useMusicDip();
  // The host's own controls follow the language chosen in this browser; players' words stay the game's texts (t).
  const fromEditor = previewEditorId(initial.search);
  const h = useTexts('host'); const hr = useTexts('host-room'); const hl = useTexts('host-lobby'); const rs = useTexts('room-settings'); const [settingsTab, setSettingsTab] = useState<SettingsTab>('game'); const management = useTexts('roomManagement'); const rounds = useTexts('roundControls');
  const lookStyle = useThemeStyle(look.theme); const lookClass = themeClass(look.theme);
  // Every font the game's looks use, from the lobby on; the host's screen and the shared screen also ready the pictures of the scene Next brings.
  useGameFonts(state?.fonts); useWarmPictures(state?.nextPictures);
  // The whole game's files (pictures, songs, videos) load into the cache from the lobby on, on the shared screen, and on the
  // host's screen when it is the room's only screen (pictures only beside a shared screen); one at a time once a game plays.
  const screenLoads = state?.role === 'display' ? state.gameMedia : state?.role === 'host' && !state.hostPhone ? (state.displayConnected ? state.gameMedia?.filter(file => file.kind === 'image') : state.gameMedia) : undefined;
  const mediaReady = useGameMediaLoad(screenLoads, state?.view.status !== 'LOBBY');
  const mediaKey = mediaReady ? `${mediaReady.done}/${mediaReady.total}/${mediaReady.failed}` : '';
  useEffect(() => { if (state?.role === 'display' && mediaReady && room.connection === 'Connected') room.sendMediaReady(mediaReady); }, [state?.role, mediaKey, room.connection]); // eslint-disable-line react-hooks/exhaustive-deps -- told again on each change and reconnect
  // Animation moments.
  const stageRef = useRef<HTMLElement>(null); const answersRef = useRef<HTMLDivElement>(null); const savedRef = useRef<HTMLParagraphElement & HTMLDivElement>(null);
  const timerRef = useRef<HTMLDivElement>(null); const resultsRef = useRef<HTMLDivElement>(null); const scoresRef = useRef<HTMLDivElement>(null); const playersRef = useRef<HTMLUListElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  // A host without a shared screen plays the clip in its own (untouchable) preview and runs it from the same clip controls.
  // About this round, open for one round (the id), so it closes when the next round starts.
  const [aboutOpen, setAboutOpen] = useState<string | null>(null);
  const [localClip, setLocalClip] = useState<MediaCommand>(null); const [localClipStatus, setLocalClipStatus] = useState<MediaStatus | null>(null);
  const teamMomentRef = useRef<HTMLDivElement>(null);
  const explanationRef = useRef<HTMLDivElement>(null);
  const ballotRef = useRef<HTMLDivElement>(null);
  const miniRef = useRef<HTMLDivElement>(null);
  const routeRef = useRef<HTMLDivElement>(null);
  // The draw whose *Choose it myself* is open (its stage run).
  const [picking, setPicking] = useState<string | null>(null);
  const duelRef = useRef<HTMLDivElement>(null);
  const finaleRef = useRef<HTMLDivElement>(null);
  const choosingTeams = Boolean(stage?.teams?.forming);
  const explainingScene = !choosingTeams && Boolean(stage?.explain) && !sceneStep;
  const placeText = useScenePlaceAwards(stage?.boxPlaceAwards);
  const showingScene = !choosingTeams && !explainingScene;
  useMoment(mediaRef, 'mediaEnter', showingScene && (stage?.media || stage?.youtube) ? stage.id : null, {}, look);
  useMoment(teamMomentRef, 'teamsEnter', stage?.teams ? `${stage.id}:${choosingTeams}` : null, {}, look);
  useMoment(explanationRef, 'explanationEnter', explainingScene ? stage?.id : null, {}, look);
  useMoment(ballotRef, 'voteEnter', showingScene && stage?.kind === 'vote' && !stage.revealed ? stage.id : null, { staggerChildren: true }, look);
  // In the game kit the controls appear when play starts (after the Ready and countdown moments), not when the scene opens.
  useMoment(miniRef, 'minigameEnter', showingScene && stage?.kind === 'minigame' && !stage.revealed && (!mgMoment || mgMoment === 'play' || mgMoment === 'done') ? stage.id : null, {}, look);
  useMoment(routeRef, 'routeEnter', showingScene && stage?.kind === 'route' ? stage.id : null, {}, look);
  useMoment(duelRef, 'duelEnter', showingScene && stage?.kind === 'duel' && stage.status === 'CLOSED' ? stage.id : null, {}, look);
  useMoment(finaleRef, 'finaleEnter', state?.view.status === 'FINISHED' ? state.view.sessionId : null, {}, look);
  // A Round scene in a round graphic arrives in the graphic's own way; the look's scene entry would zoom a full-screen picture.
  // An animation to the next scene (page 66) comes in the place of the scene's own start.
  useMoment(stageRef, stage?.kind === 'info' ? 'cutscene' : 'sceneEnter', roundIntro || nextScene ? null : stage?.id, {}, look);
  useMoment(answersRef, 'answersEnter', stage?.status === 'ACTIVE' && stage.input ? stage.id : null, { staggerChildren: true }, look);
  useMoment(savedRef, 'answerSaved', state?.view.ownSubmission?.id, {}, look);
  useMoment(timerRef, 'timerEnding', remaining !== null && remaining > 0 && remaining <= 5000 && stage?.pausedRemainingMs === null ? `${stage?.id}:ending` : null, {}, look);
  useMoment(resultsRef, 'reveal', stage?.revealed ? stage.id : null, { staggerChildren: true }, look);
  useMoment(scoresRef, 'scoreboard', stage?.scoreboard ? stage.id : state?.view.status === 'FINISHED' ? 'finished' : null, { staggerChildren: true }, look);
  useMoment(playersRef, 'lobbyJoin', state?.view.status === 'LOBBY' && state.players.length ? state.players.length : null, {}, look);
  // The host's own toasts (canvas page 16): Undo after Close answers, Reveal or Next; Saved after a setting; “Not confirmed yet”.
  const hostToasts = useToasts(); const hr0 = useTexts('host-room');
  const commandRef = useRef(command); commandRef.current = command;
  const undoOffer = state?.role === 'host' ? state.undo ?? null : null;
  useEffect(() => {
    if (!undoOffer) { hostToasts.dismiss('undo'); return; }
    // Shown for what is left of the room's window (a moment less than 6 s when the step was confirmed late).
    const left = Date.parse(undoOffer.until) - (Date.now() + room.clockOffset);
    if (left < 800) return;
    hostToasts.show({ id: 'undo', tone: 'info', text: hr0(({ close: 'undoClose', reveal: 'undoReveal', next: 'undoNext' } as const)[undoOffer.step]), stayMs: Math.min(left, 6000),
      undo: () => commandRef.current('stage.undo', { stepCommandId: undoOffer.commandId }) });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undoOffer?.commandId]);
  const hostLate = state?.role === 'host' && room.late;
  useEffect(() => {
    if (hostLate) hostToasts.show({ id: 'retry', tone: 'warn', text: hr0('notConfirmedKept'), action: { label: hr0('checkAgain'), run: room.retry } });
    else hostToasts.dismiss('retry');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostLate]);
  // Start pressed while phones still get the map: the game just starts, and a note says they will catch up (page 56).
  const statusBefore = useRef<string | undefined>(undefined); const statusNow = state?.view.status;
  useEffect(() => {
    const started = statusBefore.current === 'LOBBY' && statusNow === 'RUNNING'; statusBefore.current = statusNow;
    if (!started || state?.role !== 'host' || !room.roomFiles) return;
    const { waiting } = countReady(state.players, room.roomFiles); if (!waiting.length) return;
    hostToasts.show({ id: 'getting-ready', tone: 'info', stayMs: 5000, ring: waiting.reduce((sum, player) => sum + quarterShare(room.roomFiles!.players[player.id]!), 0) / waiting.length,
      text: translate('getting-ready', waiting.length === 1 ? 'noteOne' : 'noteMany', { count: waiting.length }) });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusNow]);
  const settingSaved = () => hostToasts.show({ id: 'saved', tone: 'ok', text: hr0('saved') });
  // The host's own screens wear the app's colours, light or dark as chosen in the app (not the game's look).
  const [appScheme] = useState(() => schemeStyle(currentTheme()));

  const waitingForRoomLook = firstCode.current === roomCode && roomLook?.code !== roomCode;
  // Hooks before the early returns below.
  // The host put the scores on screen between rounds (decision 14): the scoreboard instead of the round, until Next.
  const scoresNow = Boolean(state?.settings.scoresShown && (state.view.status === 'RUNNING' || state.view.status === 'PAUSED')) || (scoreboardStep(sceneStep) && !territoryShown);
  // …and when they come off again, the round fades back in (the scoreboard fades in by itself).
  // A sound before the scoreboard (the Scoreboard moment): the scoreboard waits until it has built up (score-hold.ts).
  const scoresHeld = useScoreHold(state);
  const [scoresBack, setScoresBack] = useState(false); const hadScores = useRef(scoresNow);
  useEffect(() => {
    const left = hadScores.current && !scoresNow; hadScores.current = scoresNow; setScoresBack(left);
    if (!left) return; const timer = setTimeout(() => setScoresBack(false), 400); return () => clearTimeout(timer);
  }, [scoresNow]);
  // On the way to the next scene the count waits: a phone already has it, at its first number, over a question nobody may answer yet.
  const readyIn = useGetReady(stage?.kind === 'collect' && stage.status === 'ACTIVE' && state?.view.status === 'RUNNING' && (!arriving || state?.role === 'player') ? stage.countdownUntil : undefined, room.clockOffset);
  const readyLeft = arriving && state?.settings.getReadySeconds ? Math.min(readyIn, state.settings.getReadySeconds * 1000) : readyIn;
  if (gone) return <RoomGone reason={gone} game={lastSeen.current?.title} code={lastSeen.current?.code} scores={lastSeen.current?.scores} />;
  if (roomUnavailable) return null;
  if (sessionId && !state && !error && !room.message) return <Loader full className="join-startup" label={r('connecting')} />;
  if (!sessionId && (waitingForRoomLook || (!joinLook && !siteLook))) return <Loader full className="join-startup" label={r('connecting')} />;
  const onJoined = (id: string) => { history.replaceState(null, '', `/?room=${id}`); setReady(true); setSessionId(id); };
  if (!sessionId && reclaiming) return <SeatReclaim style={lookStyle} className={lookClass} roomCode={roomCode.trim().toUpperCase()} roomTitle={joinLook?.title} onCancel={() => { setReclaiming(false); setReturnFocus('seat'); }} onJoined={onJoined} />;
  if (!sessionId && newKey) return <NewKeyPage style={lookStyle} className={lookClass} name={newKey.name} personalKey={newKey.key} busy={busy} error={error} onContinue={() => { void join(newKey.name); }} />;
  if (!sessionId && keyPage) return <KeySignInPage style={lookStyle} className={lookClass} onBack={() => { setKeyPage(false); setReturnFocus('key'); }} onSignIn={key => account.signIn(key).then(() => setKeyPage(false))} />;
  if (!sessionId && account.linked?.name && account.person && account.linked !== linkedSeen) return <KeyLinkedPage style={lookStyle} className={lookClass} name={account.person.name} stats={account.stats} onContinue={() => setLinkedSeen(account.linked)} />;
  if (!sessionId) return <LookContext.Provider value={look}><JoinScreen style={lookStyle} className={lookClass} roomCode={roomCode}
    room={joinLook ? { title: joinLook.title, players: joinLook.players, started: Boolean(joinLook.started) } : null} roomMissing={roomLook?.code === roomCode && Boolean(roomLook.missing)}
    fromLink={linkCode.length === ROOM_CODE_LENGTH && roomCode === linkCode} fieldProblems={fieldProblems} onFieldEdited={field => setFieldProblems(({ [field]: _gone, ...rest }) => rest)} setRoomCode={setRoomCode} name={name} setName={setName} busy={busy} error={error} onJoin={() => { void join(); }} onReclaim={() => { setError(''); setReturnFocus(null); setReclaiming(true); }}
    person={account.person} linked={account.linked} onForget={() => { void account.forget().catch(() => setError(r('signOutFailed'))); }} onKey={() => { setError(''); setReturnFocus(null); setKeyPage(true); }} returnFocus={returnFocus}
    site={joinLook ? undefined : siteLook?.site} signup={Boolean(joinLook?.signup)} makeAccount={makeAccount} setMakeAccount={setMakeAccount} expected={joinLook?.expected ?? []} onPicked={picked => { void account.refresh().then(() => join(picked)); }} /></LookContext.Provider>;

  const sorted = [...room.samples].sort((a, b) => a - b); const p95 = sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)];
  const seconds = Number(timerSeconds); const validSeconds = Number.isInteger(seconds) && seconds >= 1 && seconds <= 3600;
  // In a team round: nobody answers while teams are being made, players outside a team sit out, and a captain may answer for the team.
  const myTeam = stage ? ownTeam(stage.teams) : undefined;
  // Only while the vote is actually open: a paused room makes nobody a late joiner.
  const routeBlock = stage?.route && !stage.route.canVote && !state?.view.ownSubmission && stage.status === 'ACTIVE' && state?.view.status === 'RUNNING'
    ? stage.route.method === 'draw' || stage.route.method === 'random' || stage.route.method === 'host' ? null : stage.teams && !stage.teams.forming && myTeam && captainAnswers(stage.teams) ? null : t('wait.lateVoter') : null;
  const answerBlock = routeBlock ?? (!stage?.teams ? null : stage.teams.forming ? t('wait.forming')
    : !myTeam ? t('wait.sitOut') : captainAnswers(stage.teams) && myTeam.captainId !== state?.selfPlayerId ? t('wait.captain', { captain: state?.players.find(player => player.id === myTeam.captainId)?.displayName ?? '', team: myTeam.name }) : null);
  // Scenes that ask nothing: info, scoreboard, and a Pick teams scene once its teams are confirmed.
  const showOnly = showsOnly(stage);
  const timer = (change: Record<string, unknown>) => { if (stage) command('stage.timer', { stageRunId: stage.id, change }); };
  const role = state?.role ?? (initial.searchParams.get('display') === '1' ? 'display' : 'player');
  const host = role === 'host'; const running = state?.view.status === 'RUNNING';
  // The host's screen during a game (canvas page 16): the shared screen in a frame with the tools around it (host/host-room.tsx).
  // Inside the frame the stage is drawn as the shared screen draws it.
  const hostLayout = Boolean(host && state && state.view.status !== 'LOBBY' && !state.tryout && !state.arcade);
  // The host's own screens (the controls and the host lobby): app colours and the host's toasts.
  const hostOwn = hostLayout || Boolean(host && state && state.view.status === 'LOBBY' && !state.tryout && !state.arcade);
  // The clip's controls: the shared screen reports how its clip is doing to the host; a host alone plays and reports it here.
  const clipHere = hostLayout && !state?.displayConnected;
  const reportMedia: MediaReport | undefined = stage && (state?.role === 'display' || clipHere)
    ? (clipState, position, duration) => { const status = { stageRunId: stage.id, state: clipState, position, duration };
      if (clipHere) setLocalClipStatus(status); else room.sendMediaStatus(status); } : undefined;
  const clipControl = clipHere ? (localClip?.stageRunId === stage?.id ? localClip : null) : room.mediaControl?.stageRunId === stage?.id ? room.mediaControl : null;
  const screenLike = role === 'display' || hostLayout;
  const changeAutoReveal = (seconds: number | null) => {
    void roomApi(`/api/rooms/${sessionId}/settings`, { autoRevealSeconds: seconds }).catch(() => setError(h('settingFailed')));
  };
  // Shown with a few seconds' grace (use-room.ts); `disabled` above uses the exact state.
  const connected = room.shownConnection === 'Connected' || (room.connection === 'Connected');
  // Lost after being connected (not the first connect): the phone's banner (board StOffline).
  const lostConnection = room.shownConnection === 'Disconnected — reconnecting' || room.shownConnection === 'Connection unavailable';
  const me = state?.players.find(player => player.id === state.selfPlayerId);
  const poolAim = { store: room.poolAims, send: room.sendPoolAim };
  const minigameLive = { go: room.go, progress: room.progress, sendTaps: room.sendTaps, strokes: room.liveStrokes, sendStroke: room.sendStroke, points: room.points, sendPoint: room.sendPoint, connected,
    look: room.look, sendLook: room.sendLook, streetFails: room.streetFails, sendStreetFail: room.sendStreetFail, probes: room.probes, sendProbe: room.sendProbe, together: { lines: room.togetherLines, send: room.sendTogether, sync: room.syncTogether, connected } };
  const saved = stage?.kind === 'duel' ? translate('social', 'betPlaced') : t((stage?.kind === 'vote' || stage?.kind === 'route' ? (captainAnswers(stage?.teams ?? null) ? 'vote.savedTeam' : 'vote.saved') : captainAnswers(stage?.teams ?? null) ? 'answer.savedTeam' : 'answer.saved') as TextKey);

  // The one big button the host needs right now, plus the less frequent ones.
  // The quiz board while it is played (quiz-board/): its own screens in place of the round's card.
  const quizBoard = state && !scoresNow && (state.view.status === 'RUNNING' || state.view.status === 'PAUSED') ? boardNow(stage) : null; const boardPhone = role === 'player' && Boolean(quizBoard);
  // The clip on the shared screen: the scene's own, or that of the board's open question.
  const boardShows = quizBoard?.phase === 'shown' ? undefined : quizBoard?.question ?? quizBoard?.last; const clipStage = stage && quizBoard ? { ...stage, media: boardShows?.media ?? null, youtube: boardShows?.youtube } as typeof stage : stage;
  const poolDuel = stage?.duel?.contest.kind === 'game' && stage.duel.contest.game === 'eight-ball';
  const primary = hostPrimaryStep(state, { t, h, poolText, playText }, command);
  const draw = host ? drawChoice(stage) : null;
  // What is happening now, in a word or two, above the round.
  const forming = Boolean(stage?.teams?.forming);
  const stageHeading = stage && (!forming && !mgMoment && stage.explain && (role !== 'host' || hostLayout) && !(stage.explain.screenOnly && role === 'player') && state?.view.status !== 'FINISHED' ? stage.explain.heading ?? t('explain.title') : bettingDuel(stage) && showingScene ? translate('social', stage.duel!.duelistIds!.includes(state?.selfPlayerId ?? '') ? 'getReady' : 'whoWins') : forming ? (role !== 'host' || hostLayout ? translate('social', stage.teams?.formation === 'players' ? 'joinTeam' : 'teamsTitle') : t('phase.teams')) : stage.info?.title ?? (stage.scoreboard && !stage.promptStyle ? r('scoreboard')
    // A vote on pictures: the phone asks the same everywhere (page 41), the shared screen too.
    : role === 'player' && stage.kind === 'vote' && !stage.revealed && picturesVote(stage) ? translate('showcase', 'phoneVoteTitle')
    : stage.minigame?.graph && !stage.promptStyle && isDefaultGraphQuestion(stage.prompt)
      ? graphText(state.tryout || stage.minigame.graph.chart.yLabel === 'Books lent (thousands)' ? 'sampleQuestion' : 'trendQuestion')
      : stage.prompt));
  const headingStyle = stageHeading === stage?.prompt ? stage?.promptStyle : withoutMarks(stage?.promptStyle);
  // The answer revealed (canvas page 20): a phone shows your own result first for a question with a right answer; the shared
  // screen shows the answers as tiles with their share (also for a poll).
  const revealed = state?.view.status !== 'FINISHED' && showingScene ? quizReveal(stage) : null;
  const numberShown = Boolean(showingScene && state?.view.status !== 'FINISHED' && stage?.revealed && stage.reveal?.answer?.kind === 'number' && stage.reveal.answer.answer !== null);
  // The results are never laid out by hand: a slide laid out by hand also gets the results board, and its placed
  // question, pictures and text boxes step aside meanwhile (they would sit over the results).
  const revealScreen = screenLike && (Boolean(revealed) || numberShown) && Boolean(stage);
  // A results screen with its own look shows its own pictures and text boxes instead of the scene's.
  // Any other round's results (a challenge, an upload or drawing gallery, a minigame's list) push the slide aside the same way.
  const resultsShown = Boolean(stage?.revealed && stage.kind !== 'info');
  // Teams are made first; then the explanation; then the round itself.
  const explaining = !forming && Boolean(stage?.explain) && !mgMoment && !sceneStep;
  const phase = !stage || showOnly ? null : state?.view.status === 'PAUSED' ? t('phase.paused') : forming ? t('phase.teams') : explaining ? stage?.explain?.heading ?? t('explain.title')
    : stage.route?.method === 'draw' ? playText('drawPhase') : stage.revealed ? t('phase.results') : stage.kind === 'duel' ? (stage.status === 'CLOSED' ? t('phase.duelOn') : t('phase.duel')) : stage.status === 'CLOSED' ? t('phase.locked')
    : stage.kind === 'challenge' ? t('phase.challenge') : stage.kind === 'minigame' ? t('phase.minigame') : stage.kind === 'route' ? t('phase.route') : stage.kind === 'vote' ? t('phase.vote')
    : stage.eligibleCount > 0 && stage.submittedCount >= stage.eligibleCount ? t('phase.allIn') : t('phase.answer');
  // Scores: the host always; phones and the shared screen when the host allows it, and always at a scoreboard scene and the end.
  const scoreMoment = state?.view.status === 'FINISHED' || (stage?.kind === 'scoreboard' && stage.status === 'ACTIVE') || scoresNow;
  const canSeeScores = Boolean(state && (host || state.settings.showScores || scoreMoment));
  // The dock's scores wait for a drumroll too (the end screen's, a scoreboard's): only what the room already showed stays one tap away.
  const dockScores = scoresHeld ? Boolean(state?.view.status !== 'FINISHED' && state?.settings.showScores) : canSeeScores;
  const scoreBubbles = scoreMoment && canSeeScores && (state?.view.status === 'FINISHED' || stage?.scoreboard?.show !== 'teams');
  const ownPoints = role === 'player' && stage?.revealed && state ? stage.reveal?.awards.find(award => award.playerId === state.selfPlayerId)?.amountMilli ?? null : null;
  const nextAlso = canSkip(state, primary, t('host.next'));

  if (role === 'display' && state && poolDuel && !(duelDone && stage?.revealed) && stage?.status === 'CLOSED' && stage.duel?.contest.kind === 'game' &&
      stage.duel.contest.view && state.view.status !== 'FINISHED') {
    return <LookContext.Provider value={look}><PoolAimContext.Provider value={poolAim}><ScreenLetterbox lookClass={lookClass} lookStyle={lookStyle}><main ref={roomRoot} className={`room room-display pool-tv ${lookClass}`} style={lookStyle}>
      <DuelPanel key={stage.id} state={state} stage={stage} disabled send={command} hold={stage.revealed && duelOver(stage)} />
      <div className="pool-tv-clock"><StageTimer stage={stage} remaining={remaining} /></div>
    </main></ScreenLetterbox></PoolAimContext.Provider></LookContext.Provider>;
  }

  // A player in a team: the page's top stripe is the team's colour (this round's team, else the game's).
  const myTeamColor = role === 'player' && state ? (stage?.teams?.teams.find(team => team.index === stage.teams!.ownTeamIndex)?.color
    ?? state.view.teamStandings.find(team => team.memberIds.includes(state.selfPlayerId ?? ''))?.color) : undefined;
  // A question round (canvas page 17): a phone gets one quiet line with a time bar instead of the room bar; the shared
  // screen the board's layout, unless the author laid the slide out by hand.
  const question = state?.view.status !== 'FINISHED' && state?.view.status !== 'LOBBY' && isQuestionStage(stage, showingScene) ? stage : null;
  // Teams being made (boards SPhone_teams, STv_teams): the same quiet head and board layout; the host keeps its tools.
  // …and after the host confirmed them, the team scene keeps that layout (read-only) until the round starts.
  const teamBoard = Boolean(stage?.teams && (stage.teams.forming || stage.kind === 'teams') && state?.view.status !== 'FINISHED');
  const teamPhone = role === 'player' && teamBoard; const teamScreen = screenLike && teamBoard;
  // The intro before a round (boards SPhone_explain, STv_explain): quiet head on phones, the board layout on the shared screen.
  const explainBoard = Boolean(!teamBoard && !mgMoment && !sceneStep && stage?.explain && state?.view.status !== 'FINISHED' && !(stage.explain.screenOnly && role === 'player'));
  // The minigame frame: its own head on phones and the shared screen (boards MgPhone*, MgTv*).
  const mgPhone = role === 'player' && Boolean(mgMoment); const mgScreen = screenLike && Boolean(mgMoment);
  // The scene's own question stays in view while playing when it says more than the game's name (Draw the graph's question…).
  // Not for a map round: its clue card on the map already says it (pages 42 and 49: the map fills the space under the bar).
  const mgAsks = Boolean(mgMoment && ['play', 'done', 'result'].includes(mgMoment) && stage?.minigame && stage.minigame.game !== 'where-in-the-world' && stage.prompt.trim().toLocaleLowerCase() !== gameName(stage.minigame.game).toLocaleLowerCase());
  const explainPhone = role === 'player' && explainBoard; const explainScreen = screenLike && explainBoard;
  // How it works (page 58) fills the shared screen; on a phone it takes the round's place under the line.
  // A revealed minigame on the shared screen: everyone stands in the game (results/, page 60). Draw together has its own reveal.
  const resultScreen = mgScreen && Boolean(stage?.revealed && stage.reveal?.answer?.kind === 'minigame' && stage.reveal.answer.game !== 'draw-together');
  // Every other revealed round the same way (results/round-result.tsx), once its winner and cards are through.
  const roundStage = stage && role === 'host' ? roomStage(stage) : stage; const roundResult = screenLike && showingScene && state && !stepCard && hasRoundResult(state, roundStage, stage?.kind === 'duel' ? duelDone : cardsDone) ? roundStage : null;
  // Too few players, or teams that wait for the host (page 60): a screen of its own.
  const waits = screenLike && showingScene && state && !stepCard && state.view.status !== 'FINISHED' ? waitingFor(stage) : null;
  // A decided duel's last move is still on the shared screen; its result comes after it.
  const duelHeld = Boolean(screenLike && !roundResult && stage?.kind === 'duel' && stage.revealed && duelOver(stage) && state?.view.status !== 'FINISHED');
  // Between a game and its results (page 63): the stamp on the game that closed, then one question until the result.
  const beforePhase = screenLike && showingScene && state && !stepCard && !scoresNow && !waits && state.view.status !== 'FINISHED' && stage && !stage.revealed && beforeScreen(stage) ? closedPhase : null; const beforeStage = beforePhase && stage ? stage : null; const question63 = beforePhase === 'question' || beforePhase === 'nobody';
  // The round while people play it (page 64), for a round whose slide the maker did not lay out by hand; it stays under the stamp.
  const playing = screenLike && showingScene && state && stage && !stepCard && !scoresNow && !waits && !question63 && !roundIntro && !sceneStep && (state.view.status === 'RUNNING' || state.view.status === 'PAUSED')
    && (stage.kind !== 'minigame' || !mgMoment || mgMoment === 'play' || mgMoment === 'done') && playsOnBoard(stage, room.clockOffset) ? stage : null;
  const howScreen = screenLike && (mgMoment === 'intro' || explainScreen);
  const how = state && stage && role === 'player' && (mgMoment === 'intro' || (explainPhone && !stage.explain?.screenOnly)) ? howShown(state, stage) : null;
  // A step before or after the scene on a phone (board ST_parts): the round's quiet head, the step's own layout.
  const stepPhone = role === 'player' && Boolean(stepCard);
  // A cutscene on the shared screen is the author's slide on the whole screen, as the editor's canvas draws it (board
  // SceneTypeInfo; owner, 13 Dec 2026): no room bar, card or time chip around it.
  const slideScreen = Boolean(screenLike && stage?.kind === 'info' && showingScene && !roundIntro && (state?.view.status === 'RUNNING' || state?.view.status === 'PAUSED'));
  // "Get ready" before an answer round (boards MPhone_ready, MTv_timer): the count covers phones and the shared screen.
  const readyTotal = Math.max((state?.settings.getReadySeconds ?? 0) * 1000, Math.ceil(readyLeft / 1000) * 1000);
  // A zoom-out picture (boards MTv_zoom, MPhone_zoom) follows the round's own clock, so a pause holds it too.
  const zoomLeft = stage?.timerMs ? (stage.status === 'ACTIVE' ? Math.min(1, (remaining ?? stage.timerMs) / stage.timerMs) : 0) : null;
  const quietHead = role === 'player' && question && !stepPhone;
  // Who wrote this, a quiz about a player, most likely to, and a party choice without votes or once shown (step 10.9): no board of their own; the phone gets page 53's
  // layout (no card around the round, no phase chip), the round shows its own count and question.
  // Show answers and showing off on the phone (page 41, step 10.9): what is on the big screen and the reactions, without a card around them.
  const showPhone = role === 'player' && Boolean(stage && (stage.kind === 'answers' || (stage.revealed && stage.resultCards && !stage.resultWinner && !cardsDone && state?.screenConnected)) && showingScene && state?.view.status !== 'FINISHED');
  // A pool match's watchers bet on the same two cards as every other duel; a decided duel shows its winner (step 10.9).
  const duelPhone = role === 'player' && Boolean(stage?.kind === 'duel' && stage.duel && !stage.duel.teamIds && stage.duel.pick !== 'teams' && showingScene && state?.view.status !== 'FINISHED'
    && ((stage.status === 'ACTIVE' && stage.duel.duelistIds && !stage.duel.winnerId && !stage.duel.tie && stage.duel.contest.kind === 'game' && stage.duel.contest.game === 'eight-ball')
      || ((stage.duel.winnerId || stage.duel.tie) && !stage.duel.poolTie)
      // …and while the two play a game: the Against someone line, or for 8-ball's watchers “Look at the big screen”.
      || (stage.status === 'CLOSED' && stage.duel.contest.kind === 'game' && Boolean(stage.duel.contest.view) && !stage.revealed)));
  const cardPhone = role === 'player' && Boolean(stage && (['whowrote', 'aboutplayer', 'mostlikely'].includes(stage.kind) || (stage.kind === 'route' && (stage.revealed || stage.route?.method === 'host' || stage.route?.method === 'random'))) && showingScene && !stage.explain && !sceneStep && state?.view.status !== 'FINISHED');
  // A teammate in a captain's team round (boards QPhone_member, QPhone_memberIn): sees the tiles and the captain's pick, cannot tap.
  const teamCaptain = stage && myTeam ? state?.players.find(player => player.id === myTeam.captainId) : undefined;
  const memberOfCaptain = Boolean(quietHead && stage && captainRound(stage) && myTeam && myTeam.captainId !== state?.selfPlayerId);
  const ownChoice = state?.view.ownSubmission?.value.kind === 'choice' ? state.view.ownSubmission.value.choiceKey : null;
  const ownText = state?.view.ownSubmission?.value.kind === 'text' ? state.view.ownSubmission.value.text : null;
  // The phone's own sent upload, while this visit still has it (the answer names only the file, not its kind).
  // A sent upload; while a replacement is being sent, the new one (the phone already shows it).
  const ownMedia = (submitted => submitted?.kind === 'media' && draft.media ? draft.media : null)(state?.view.ownSubmission?.value);
  // The player's own line with a sent picture, video or drawing (page 41).
  const ownCaption = (submitted => submitted?.kind === 'media' || submitted?.kind === 'drawing' ? submitted.caption ?? null : null)(state?.view.ownSubmission?.value);
  // Inside a writing round's card (board QPhone_text): that answers go to a vote without names, else the game's own label.
  const textNote = stage?.revealAfterVote ? translate('question', 'withoutNames') : look.text('answer.legend');
  const ownNumber = state?.view.ownSubmission?.value.kind === 'number' ? state.view.ownSubmission.value.value : null;
  const captainPick = memberOfCaptain && stage?.input?.kind === 'choice' ? stage.input.options.find(option => option.key === ownChoice)?.label : undefined;
  const memberSaved = memberOfCaptain && myTeam ? translate('social', captainPick ? 'captainAnswered' : 'captainAnsweredPlain', { name: teamCaptain?.displayName ?? '…', answer: captainPick ?? '', team: myTeam.name }) : null; const boardScreen = screenLike && question ? question : null;
  // The shared screen's line in a captains' round (the host can turn it off in the room settings).
  // Its words are a game text (Look & feel › Texts); moved on the canvas, it sits where the author put it (owner, 16 Dec 2026).
  // Not on a challenge: nobody answers on a phone there (as the editor's canvas and Chips tab; owner, 17 Dec 2026).
  const captainsShown = boardScreen && stage && stage.kind !== 'challenge' && captainRound(stage) && state?.settings.captainsHint !== false && !hidesChip(stage, 'captains');
  const captainsHint = <p className="q-captains-hint"><Icon name="crown" size={16} />{look.text('answer.captainsOnly')}</p>;
  const captainsLine = captainsShown && !stage.captainsPlacement ? captainsHint : null;
  // Save on tap (a room setting): a tapped choice is saved at once and can be changed while the round is open.
  const choiceRound = stage?.kind === 'collect' && stage.input?.kind === 'choice';
  // A quiz or poll question is on the shared screen; a phone shows only the answers unless the game asks for the
  // question there too (Game settings, owner 11 Dec 2026). Screen readers still read it.
  // A scene can show its question on the phones or not (its Phone settings), or give them a title of their own, which they always show.
  const questionOffPhone = role === 'player' && choiceRound && !stage.revealed && !stage.phone?.title && (stage.phone?.question ?? state?.view.phoneQuestion) !== true;
  // The scene's On phones: only its title, or nothing but “Look at the screen”. Answers, votes and games stay; screen readers still read the title.
  const phoneShows = role === 'player' && showingScene ? stage?.phoneShows : undefined;
  // A map result fills a phone with your own map; the place's picture is on the shared screen then (page 74).
  const mapResult = role === 'player' && Boolean(stage && state?.displayConnected && stage.revealed && stage.reveal?.answer?.kind === 'minigame' && stage.reveal.answer.game === 'where-in-the-world');
  const tapSaves = Boolean(choiceRound && state?.settings.saveOnTap);
  const answering = Boolean(stage && stage.status === 'ACTIVE' && running && !timeUp);
  // The status row once this phone has answered (page 53): in, locked once the round closes, or waiting for the connection.
  const answerState = stage?.status === 'CLOSED' ? 'locked' as const : lostConnection ? 'offline' as const : 'in' as const;
  // A scoreboard scene that shows the players (boards RTv_scores, RTv_scores40, RPhone_scores): the list is the screen.
  const scoreScene = Boolean(stage && state?.view.status !== 'FINISHED' && stage.kind === 'scoreboard' && stage.status === 'ACTIVE' && stage.scoreboard && stage.scoreboard.show !== 'both' && showingScene
    && !isAuthoredSlide(stage) && !stage.media && !stage.youtube && state && state.players.length > 0);
  // The totals on the shared screen: a lane per player or team (results/rounds/scores.tsx, page 60). Points this round keeps its list, and so does a scoreboard on a slide the author laid out.
  const boardScene = stage?.kind === 'scoreboard' && stage.status === 'ACTIVE' && stage.scoreboard && !stage.scoreboard.round && showingScene && !isAuthoredSlide(stage) && !stage.media && !stage.youtube ? stage.scoreboard : null;
  const scoresResult = screenLike && state?.view.status !== 'FINISHED' && canSeeScores && !scoresHeld && state?.players.length ? scoresNow ? { show: 'players' as const } : boardScene : null;
  const scoreScreen = screenLike && (scoreScene || (scoresNow && Boolean(state?.players.length))); const scorePhone = role === 'player' && scoreScene && stage?.scoreboard?.show === 'players';
  const verdictPhone = role === 'player' && (revealed?.correctChoiceKey != null
    // A picture or video round, revealed: your own upload first, the same way (reveal-stage.tsx, PhoneUpload).
    || Boolean(showingScene && state?.view.status !== 'FINISHED' && stage?.revealed && stage.reveal?.answer?.kind === 'media')
    // Ordering, writing, drawing, a vote or a challenge, revealed: your points first (reveal-stage.tsx, PhonePoints).
    || Boolean(showingScene && state?.view.status !== 'FINISHED' && pointsReveal(stage))); // Guess the number, revealed: the right number and the closest guesses fill the screen too.
  // Results shown one card at a time (board RTv_cards): drawings, uploads and voted answers, each filling the shared screen.
  const cardKind = stage?.revealed && !cardsDone && state?.view.status !== 'FINISHED' && showingScene ? (kind => stage.resultCards || kind === 'drawing' || kind === 'media' || (kind === 'vote' && (stage.resultWinner || picturesVote(stage))) ? kind : undefined)(stage.reveal?.answer?.kind) : undefined;
  // Page 41: while the cards show one by one (or a vote's winner), reactions float up beside the picture instead of the corner.
  const showFloats = Boolean(cardKind && (stage?.resultCards || stage?.resultWinner));
  const cardScreen = !roundResult && (screenLike && Boolean(stage) && (cardKind === 'drawing' || cardKind === 'media' || cardKind === 'vote')
    && (stage!.reveal!.answer as { entries: unknown[] }).entries.length > 0
    // Show answers: its cards fill the shared screen the same way (one at a time, or all of them as a wall).
    // Who wrote this?: its card fills the shared screen as well, while guessing and once revealed.
    || (screenLike && Boolean(stage) && (stage!.kind === 'whowrote' || stage!.kind === 'aboutplayer' || stage!.kind === 'mostlikely') && showingScene && !isAuthoredSlide(stage!) && !stage!.media && !stage!.youtube)
    // A vote on pictures: its numbered wall fills the shared screen while the phones vote (page 41).
    || (screenLike && Boolean(stage) && stage!.kind === 'vote' && !stage!.revealed && showingScene && picturesVote(stage!))
    || (screenLike && Boolean(stage) && stage!.kind === 'answers' && showingScene && !isAuthoredSlide(stage!) && !stage!.media && !stage!.youtube && (stage!.answers?.entries.some(card => !card.skipped) ?? false)));
  // Any other round on a phone (a vote, a minigame, a slide): the round's own quiet line instead of the tall room bar.
  // A zoom-out picture with nothing to answer (board MPhone_zoom): the round's quiet head and the eyes, the question stays on the screen.
  // A slide or a round graphic set to show nothing on phones (owner, 16 Dec 2026): “Eyes on the screen” (board MPhone_zoom) in its quiet layout.
  // A phone with nothing to do (a cutscene, a challenge the host judges) and On phones › Nothing: only the eyes, in the middle (owner, 16 Dec 2026).
  // Once a challenge's results are out the phone shows its points instead (owner, 17 Dec 2026).
  const eyesPhone = Boolean(role === 'player' && (stage?.kind === 'info' || (stage?.kind === 'challenge' && !(stage.revealed && stage.reveal))) && phoneShows === 'nothing' && (state?.view.status === 'RUNNING' || state?.view.status === 'PAUSED'));
  const zoomPhone = Boolean(role === 'player' && ((stage?.zoomOut && !stage.revealed && !question) || eyesPhone) && showingScene && (state?.view.status === 'RUNNING' || state?.view.status === 'PAUSED'));
  const roundPhone = Boolean(role === 'player' && stage && state && (state.view.status === 'RUNNING' || state.view.status === 'PAUSED')
    && !quietHead && !boardPhone && !zoomPhone && !teamPhone && !explainPhone && !stepPhone && !verdictPhone && !scorePhone && !mgPhone && !state.hostPhone);
  // The scene's own layout (its placed question, title, timer, pictures and text boxes) shows on its own slide only. Every
  // other screen of the scene has the screen to itself, and the layout steps aside: teams being made, How it works, a
  // minigame's moments, who gets a prize (page 63), too few players, a scene step, the scores, the results and their cards.
  const slideAside = Boolean(stepCard || scoresNow || waits || question63 || roundResult || teamScreen || explainScreen || mgScreen || cardScreen || (state && finaleShown(state)));
  const sharedSlide = showingScene && role !== 'player' && !revealScreen && !resultsShown && !screenLook && !slideAside;
  const timerPlacement = sharedSlide && !stage?.revealed && (stage?.deadlineAt || stage?.pausedRemainingMs != null) ? stage?.timerPlacement : undefined;
  const titlePlacement = sharedSlide && stage?.info ? stage.titlePlacement : undefined;
  const promptPlacement = sharedSlide ? stage?.promptPlacement : undefined;
  const positionedHeading = Boolean(titlePlacement || (!stage?.info && promptPlacement));
  const screenClasses = screenLike && stepCard ? ' t-screen' : roundResult || (screenLike && quizBoard) || scoresResult || waits || question63 ? ' q-screen res-on' : mgScreen && mgMoment === 'countdown' ? ' q-screen res-on' : playing ? ` q-screen res-on play-on beside-${besideOf(playing)}${state!.view.status === 'PAUSED' ? ' is-held' : ''}${beforePhase === 'stamp' ? ' is-stamped' : ''}` : `${boardScreen || teamScreen || explainScreen || mgScreen || slideScreen || (screenLike && roundIntro) ? ' q-screen' : ''}${mgScreen ? ` kit-screen${mgAsks ? ' mg-asks' : ''}` : ''}${revealScreen ? ' r-screen' : ''}${cardScreen ? ' r-screen c-screen' : ''}${scoreScreen ? ' s-screen' : ''}${howScreen ? ' how-on' : ''}${resultScreen ? ' res-on' : ''}${screenLike && scoresBack ? ' s-back' : ''}${screenLike && state && finaleShown(state) ? ' f-screen' : ''}${beforePhase === 'stamp' ? ' is-stamped' : ''}`;
  const connectionMenu = <ConnectionMenu status={room.shownConnection} ok={connected} slow={slowConnection(room.samples) || (hostOwn && room.late)} busy={busy} saving={room.saving} onReconnect={room.reconnect} details={<details className="conn-details"><summary>{r('details')}</summary>
          <dl className="metrics"><div><dt>{r('latest')}</dt><dd>{room.samples.length ? `${Math.round(room.samples.at(-1)!)} ms` : r('measuring')}</dd></div>
            <div><dt>{r('p95', { count: room.samples.length })}</dt><dd>{p95 === undefined ? r('measuring') : `${Math.round(p95)} ms`}</dd></div><div><dt>{r('reconnects')}</dt><dd>{room.reconnects}</dd></div><div><dt>{r('lastSaved')}</dt><dd>{room.confirmMs === null ? '—' : `${room.confirmMs} ms`}</dd></div></dl>
          <p>{r('roundTripNote')}</p></details>} />;
  const connInfo: ConnectionInfo = { quality: connectionQuality(connected, slowConnection(room.samples)), ms: room.samples.length ? Math.round(room.samples.at(-1)!) : null,
    dropped: room.reconnects, savedAt: room.savedAt, busy, kept: Boolean(room.pending), onReconnect: room.reconnect,
    simpleMap: mapRound && mapFilesNow.phase === 'simple' ? { retry: mapFilesNow.retry ? retryMap : null } : undefined };
  const roomHeading = state && <h2 id="room-heading" className="room-code"><span className="visually-hidden">Room </span>{formatRoomCode(state.roomCode)}</h2>;
  const pageHeading = <h1 className="visually-hidden">{state ? r(role === 'host' ? 'hostScreen' : role === 'display' ? 'sharedScreen' : 'yourPhone', { title: state.view.title }) : r('partyRoom')}</h1>;
  // A phone (page 53, 40): in the lobby the game, its code and the connection's bars; after that no bar at all, the connection
  // only shows when it is gone (the pill in the toasts).
  const roomBar = role === 'player' && state ? (state.view.status === 'LOBBY'
    ? <header className="room-bar session-bar pc-lobby-line">{pageHeading}<div><p className="room-game">{state.view.title}</p>{roomHeading}</div><ConnectionButton info={connInfo} /></header>
    : <header className="room-bar pc-hidden-bar">{pageHeading}{roomHeading}</header>) : <>
      <header className="room-bar session-bar">
        <h1 className="visually-hidden">{state ? r(role === 'host' ? 'hostScreen' : role === 'display' ? 'sharedScreen' : 'yourPhone', { title: state.view.title }) : r('partyRoom')}</h1>
        <p className="brand">party<span>.</span></p>
        <div>
          <p className="room-game">{state?.view.title ?? r('connecting')}{state ? ` · ${t(state.view.status === 'LOBBY' ? 'status.waiting' : state.view.status === 'PAUSED' ? 'status.paused' : state.view.status === 'FINISHED' ? 'status.finished' : 'status.playing')}` : ''}</p>
          {state && <h2 id="room-heading" className="room-code">Room {formatRoomCode(state.roomCode)}</h2>}
        </div>
        {/* A phone in a round has the menu in its round head; one Connection region per page. */}
        {!roundPhone && connectionMenu}
      </header>
  </>;
  // The arcade leader's tools (Shared screen, Leader tools) sit in every round head, the how-to-play one too.
  const leaderTools = state?.arcade?.leader ? <ArcadeLeaderMenu state={state} disabled={disabled} /> : undefined;
  // Your team in the phone's line (page 50): its mark, and under the name who answers (captains), its place and score while
  // it's live (a minigame everyone plays), or just its name.
  const teamNow = teamNowOf(stage, state?.selfPlayerId ?? null, mgMoment === 'play' && stage && room.progress?.stageRunId === stage.id ? room.progress.counts : undefined);
  const lineTeam: LineTeam | undefined = role === 'player' && state && stage && myTeam && !forming ? {
    mark: <TeamMark team={myTeam} />, color: myTeam.color, crown: captainRound(stage) && Boolean(myTeam.captainId),
    sub: captainRound(stage) && myTeam.captainId ? (myTeam.captainId === state.selfPlayerId ? translate('room-extras', 'lineYouAnswer') : translate('room-extras', 'lineAnswers', { name: teamCaptain?.displayName ?? '…' }))
      : teamNow ?? myTeam.name } : undefined;
  const voteBreak = (vote: boolean) => { void roomApi(`/api/rooms/${sessionId}/break`, { vote }).catch(() => setError(r('voteFailed'))); };
  // Talk it over with your team while the captain chooses (page 50); no button when chat is off.
  const teamChat = state?.settings.chat ? () => phoneSheets.open('chat', { channel: 'team' }) : undefined;
  // The line on every phone screen of the game (page 50: Menu, React, the round, the break votes, the time), the results and the end too.
  const phoneLine = role === 'player' && state && state.view.status !== 'LOBBY';
  const plainLine = (name: string, extra?: { sub?: string | undefined; time?: ReactNode; bar?: ReactNode; mark?: ReactNode }) => <PhoneLine name={name} mark={lineTeam?.mark ?? extra?.mark} sub={extra?.sub ?? lineTeam?.sub} crown={!extra?.sub && lineTeam?.crown}
    tools={leaderTools} time={extra?.time}>{extra?.bar}</PhoneLine>;
  const roundHead = <>
      {stage && state && (quietHead || zoomPhone) && aboutOpen === stage.id && <RoundAbout stage={stage} title={state.view.title} players={state.players.length}
        connection={{ ok: connected, slow: slowConnection(room.samples), ms: room.samples.length ? Math.round(room.samples.at(-1)!) : null }}
        captain={captainRound(stage) && myTeam?.captainId ? { team: myTeam.name, name: myTeam.captainId === state.selfPlayerId ? translate('phone-menu', 'you') : teamCaptain?.displayName ?? '…' } : null} onClose={() => setAboutOpen(null)} />}
      {phoneLine && !stage && plainLine(state.view.title)}
      {stage && state && (quietHead || zoomPhone ? <QuestionHead stage={stage} title={state.view.title} remaining={remaining} timerRef={timerRef}
          team={lineTeam} tools={leaderTools} onAbout={() => setAboutOpen(stage.id)}
          clip={state.displayConnected && stage.input && !stage.revealed && (stage.youtube || (stage.media && stage.media.kind !== 'image')) ? (stage.media?.kind === 'audio' ? 'song' : 'video') : undefined} />
        : mgPhone && mgMoment === 'draw' ? plainLine(questionLabel(stage, state.view.title))
        : how ? <PhoneLine name={<HowPhoneName name={how.name} />} mark={lineTeam?.mark} sub={lineTeam?.sub} crown={lineTeam?.crown} tools={leaderTools} time={<HowPhoneTime stage={stage} />} />
        : mgPhone && mgMoment ? <MinigamePhoneHead stage={stage} moment={mgMoment} remaining={remaining} tools={leaderTools} shownAs={state.arcade?.game === 'territory' ? 'territory' : undefined} team={lineTeam} />
        : explainPhone ? plainLine(questionLabel(stage, state.view.title))
        // The quiz board: its name (or your team) and your own points.
        : boardPhone && quizBoard ? plainLine(quizBoard.last ? translate('quiz-board', 'last') : withRound(stage, stage.prompt.trim() || translate('quiz-board', 'name')), { time: ownTotal(state, quizBoard) })
        // Teams being made: the round's name, the step under it (*Set up · 2 of 3*) or how many play; once set, your team.
        : teamPhone ? <>{plainLine(stage.kind === 'teams' && stage.prompt.trim() ? stage.prompt : translate('social', 'teamsRound'), {
            sub: stage.teams?.forming || !lineTeam ? (stage.kind === 'teams' && stage.teams ? teamStepLine(stage.teams, stage.teamScreen) : translate('social', state.players.length === 1 ? 'playerOne' : 'playersN', { count: state.players.length })) : undefined })}
            {/* Once the teams are set: the (i) with your team mates, as in the rounds. */}
            {!stage.teams?.forming && !roundIntro && <RoundBar state={state} stage={stage} phase={null} remaining={remaining} timerRef={timerRef} positionedTimer />}</>
        // Your result (page 53): a question's names the game; every other round its own question, with the round's mark.
        : verdictPhone ? (revealed?.correctChoiceKey != null ? plainLine(withRound(stage, state.view.title)) : plainLine(withRound(stage, stage.prompt || state.view.title), { mark: kindMark(stage)?.mark }))
        // A scoreboard scene (page 53, 27): its name with the trophy.
        : scorePhone ? plainLine(stage.prompt || state.view.title, { mark: kindMark(stage)?.mark })
        : <>{phoneLine && plainLine(state.view.status === 'FINISHED' ? state.view.title : questionLabel(stage, state.view.title), roundPhone ? { time: <LineClock stage={stage} remaining={remaining} />, bar: <LineBar stage={stage} remaining={remaining} /> } : undefined)}
          {!roundResult && !scoresResult && !quizBoard && !boardScreen && !teamScreen && !explainScreen && !revealScreen && !scoreScreen && !cardScreen && !mgScreen && !slideScreen && !roundIntro && !(phoneLine && state.view.status === 'FINISHED') && <RoundBar state={state} stage={stage} phase={phase} remaining={remaining} timerRef={timerRef} positionedTimer={Boolean(timerPlacement) || Boolean(phoneLine)} tools={state.arcade?.leader && role === 'player' && !phoneLine ? <ArcadeLeaderMenu state={state} disabled={disabled} /> : undefined} />}</>)}
  </>;
  const stamp = beforePhase === 'stamp' && beforeStage && state && <BeforeResults key={beforeStage.closing!.at} state={state} stage={beforeStage} phase="stamp" offset={room.clockOffset} over={Boolean(playing)} />;
  const toasts = <>
      {role === 'player' && (state ? <ConnectionPill info={connInfo} /> : lostConnection && <OfflineBanner kept={Boolean(room.pending)} />)}
      {role === 'display' && lostConnection && state && <ScreenOffline roomCode={state.roomCode} attempt={room.attempt} />}
      <div className="room-toasts">
        {error && <p role="alert" className="error room-toast">{error}</p>}
        {/* The banner already says an unsent answer is kept. */}
        {/* On the host's screen an action not confirmed yet has its own toast (board HostRoomRetry), and is sent again by itself. */}
        {room.message && room.message !== closedMessage && !(role === 'player' && lostConnection) && !(hostOwn && room.pending) && <div className="room-toast"><p role="status" aria-label={r('actionStatus')}>{room.message}</p>
          <button type="button" className="toast-close" aria-label={r('closeMessage')} onClick={() => setClosedMessage(room.message)}>×</button></div>}
        {room.pending && !room.saving && !hostOwn && <div className="room-toast pending" role="region" aria-label={r('unconfirmed')}><p role="status">{r('notConfirmedYet')}</p>
          <div className="actions"><button onClick={room.retry}>{r('retry')}</button><button className="ghost" onClick={room.discard}>{r('discard')}</button></div></div>}
      </div>
  </>;
  const miniStage = state && stage?.kind === 'minigame' && <MinigameStage framed={Boolean(mgMoment)} state={state} stage={stage} offset={room.clockOffset}
        disabled={playDisabled || (timeUp && (stage.minigame?.game === 'cut-the-line' || stage.minigame?.game === 'match-the-angle' || stage.minigame?.game === 'where-in-the-world'
          || stage.minigame?.game === 'count-the-dots' || stage.minigame?.game === 'draw-the-graph' || isSharedPrediction(stage.minigame?.game ?? '')))}
        canPlay={role === 'player' && !answerBlock && stage.status === 'ACTIVE' && running}
        onResult={result => command('submission.submit', { stageRunId: stage.id, value: { kind: 'minigame', ...result } })}
        live={minigameLive} onPart={(turn, assetId) => command('minigame.part', { stageRunId: stage.id, turn, assetId })}
        onMove={(step, option, decide) => command('minigame.move', { stageRunId: stage.id, step, option, ...(decide ? { decide: true } : {}) })}
        onUndercover={(action, round, extra) => command('undercover.act', { stageRunId: stage.id, action, round, ...extra })}
        onTogether={(action, extra) => command('together.act', { stageRunId: stage.id, action, ...extra })} remaining={remaining} />;
  const mainContent = state && <>
    {state.arcade && role === 'player' && <ArcadeLeaderNext state={state} disabled={disabled} />}
    {state.view.status === 'LOBBY' && !state.arcade && <section className={role === 'player' && me ? 'lobby lobby-phone' : 'lobby'} aria-labelledby="lobby-heading">
      {role === 'player' ? (me ? <PlayerLobby state={state} me={me} signal={readySignal} onChangeLook={() => setEditingLook(true)} onOpenGames={game => setOpenGames({ game, at: Date.now() })} />
        : <><h2 id="lobby-heading">{t('lobby.playerTitle', { name: '' })}</h2><p>{t('lobby.playerText')}</p></>)
        // The host's own screen (board LobbyHost): the players, each with their tools; joining is in the panel on the right.
        : role === 'host' && !onBench ? <div className="host-lobby host-sheet players">
          <h2 id="lobby-heading">{t('players.title', { count: state.players.length })}</h2>
          <HostPlayerList state={state} disabled={disabled} send={command} onError={setError} listRef={playersRef} />
          <p className="host-lobby-hint">{hl('hint')}</p>
          <ExpectedPeople state={state} sessionId={state.view.sessionId} onError={setError} />
        </div>
        : role === 'display' && !onBench ? <TvLobby state={state} signal={readySignal} media={mediaReady} listRef={playersRef} />
        : <>{/* Like a party game's lobby: how to join across the top, then a stage of seats that fill up as people join. */}
          {/* On the test bench the phones are added with its + and the room code is in its bar: no join strip there. */}
          {!onBench && <div className="lobby-band">
            <div className="lobby-band-text"><div className="lobby-band-head"><h2 id="lobby-heading">{t('lobby.screenTitle')}</h2>
                {role !== 'display' && <CopyIcon text={publicJoinUrl(location.origin, state.roomCode)} label={h('copyJoinLink')} icon="link" />}</div>
              <p className="lobby-go">{t('lobby.screenGo', { host: location.host })}</p><BigCode roomCode={state.roomCode} copy={role !== 'display'} /></div>
            <JoinQr origin={location.origin} roomCode={state.roomCode} link={false} />
          </div>}
          <div className="lobby-stage">
            <p className="lobby-count" aria-label={`${state.players.length} ${state.players.length === 1 ? 'player' : 'players'} joined`}><Icon name="users" /> {state.players.length}</p>
            <LobbySeats players={state.players} listRef={playersRef} label={r('playersJoined')} />
          </div></>}
    </section>}
    {stage && stepCard && territoryShown && stage.territory && <TerritoryCard state={state} stage={stage} view={stage.territory} screen={screenLike} remaining={remaining} disabled={disabled} send={command} />}
    {stage && stepCard && !territoryShown && <SceneStepCard state={state} stage={stage} step={stepCard} screen={screenLike}
      backdrop={screenLook?.graphic && (screenLike || role === 'player') ? <RoundBackdropLayer graphic={screenLook.graphic === 'beams' ? undefined : screenLook.graphic} /> : null} />}
    {stage && quizBoard && (screenLike ? <div className="results-slot"><QuizBoardScreen key={stage.id} state={state} stage={stage} view={quizBoard} offset={room.clockOffset} clip={{ role: role === 'host' ? 'host' : 'display', control: clipControl, report: reportMedia }} /></div>
      : role === 'player' && <QuizBoardPhone key={stage.id} state={state} stage={stage} view={quizBoard} offset={room.clockOffset} disabled={disabled || !running} send={command} />)}
    {stage && !scoresNow && !stepCard && !quizBoard && <section ref={stageRef} className={`stage-card kind-${stage.kind}${stage.minigame?.graph ? ' round-graph' : stage.minigame?.dots ? ' round-dots' : ''}`} aria-labelledby="stage-heading">
      {/* A new round (page 65): on the shared screen it lies over everything (below); the host's picture of that screen has it here. */}
      {roundCard && stage.round && (role === 'player' ? <RoundCard round={stage.round} /> : hostLayout && <div className="results-slot"><div className="round-moment"><RoundMoment round={stage.round} game={state.view.title} /></div></div>)}
      {sharedSlide && stage.roundIntro?.style === 'own' && stage.roundIntro.backdrop && <RoundBackdropLayer graphic={stage.roundIntro.graphic} />}
      {screenLike && screenLook?.graphic && <RoundBackdropLayer graphic={screenLook.graphic === 'beams' ? undefined : screenLook.graphic} />}
      {teamScreen && stage.teams && <div className="q-screen-head q-team-head"><p className="q-screen-chip">{withRound(stage, stage.kind === 'teams' && stage.prompt.trim() ? stage.prompt : translate('social', 'teamsRound'))}</p>
        {/* Pick teams: its three steps on the right (boards TM_*); a team round that makes its own teams: who is in a team. */}
        {stage.kind === 'teams' ? <TeamStepper teams={stage.teams} own={stage.teamScreen} /> : <div className="q-screen-answered"><span className="q-screen-faces" aria-hidden="true">{state.players.filter(player => !stage.teams!.unassignedIds.includes(player.id)).slice(-9).map(player => <Avatar key={player.id} look={player.look} size={34} />)}</span>
          <p className="progress-line">{translate('social', 'inTeam', { count: state.players.length - stage.teams.unassignedIds.length, total: state.players.length })}</p></div>}</div>}
      {boardScreen && !playing && <ScreenHead stage={stage} title={state.view.title} players={state.players} remaining={remaining} timerRef={timerRef} placedTimer={Boolean(timerPlacement)} counter={state.questionNumber} />}
      {scoreScreen && <div className="q-screen-head"><p className="q-screen-chip">{roundText(stage) ?? state.view.title}</p><p className="s-count">{r(state.players.length === 1 ? 'playersOne' : 'playersN', { count: state.players.length })}</p></div>}
      {revealScreen && <div className="q-screen-head"><p className="q-screen-chip">{questionLabel(stage, state.view.title)}</p></div>}
      {slideScreen && roundText(stage) && <div className="q-screen-head slide-round-head"><p className="q-screen-chip">{roundText(stage)}</p></div>}
      {mgMoment === 'draw' && stage.kind === 'minigame' && <div ref={routeRef} className="draw-slot"><MinigameDraw state={state} stage={stage} offset={room.clockOffset} /></div>}
      {mgScreen && mgMoment && mgMoment !== 'draw' && mgMoment !== 'intro' && mgMoment !== 'countdown' && !resultScreen && !question63 && !playing && !(stage.minigame?.game === 'draw-together' && (mgMoment === 'play' || mgMoment === 'result')) && <MinigameScreenHead state={state} stage={stage} moment={mgMoment} remaining={remaining} />}
      {mgMoment && <MinigameMoment state={state} stage={stage} moment={mgMoment} offset={room.clockOffset} remaining={remaining} screen={mgScreen} disabled={disabled}
        onReady={() => command('stage.understood', { stageRunId: stage.id })} />}
      {sharedSlide && <SlideImages images={stage.slideImages} />}
      {/* The intro's or the results' own pictures and text boxes, over that screen. */}
      {screenLike && screenLook && <SlideImages images={screenLook.slideImages} />}
      {screenLike && screenLook && <SlideTextLayer boxes={screenLook.textBoxes} placeText={placeText} />}
      {sharedSlide && <SlideTextLayer boxes={stage.textBoxes} placeText={placeText}>
        {titlePlacement && stage.info && !roundIntro && <PositionedSlideText position={titlePlacement} text={stage.info.title} format={stage.titleStyle}
          size="heading" rotation={titlePlacement.rotation ?? 0} as="h2" id="stage-heading" />}
        {promptPlacement && !roundIntro && <PositionedSlideText position={promptPlacement} text={stage.info ? stage.prompt : stageHeading ?? ''}
          format={stage.info ? stage.promptStyle : headingStyle} rotation={promptPlacement.rotation ?? 0}
          {...(stage.info ? {} : { as: 'h2' as const, id: 'stage-heading' })} after={captainsLine} />}
      </SlideTextLayer>}
      {timerPlacement && <SlideTimer placement={timerPlacement} timerRef={timerRef}><StageTimer stage={stage} remaining={remaining} /></SlideTimer>}
      {/* How the scene scores (owner, 15 Dec 2026), where the author put it or at the bottom middle: always on the screen
          (16 Dec 2026). A challenge has it in its own strip. */}
      {boardScreen && stage.kind !== 'challenge' && !stage.revealed && stage.scoreChip && (!playing || stage.chipPlacement) && <SlideChip placement={stage.chipPlacement}><ScoreChips chip={stage.scoreChip} /></SlideChip>}
      {captainsShown && stage.captainsPlacement && <SlideChip placement={stage.captainsPlacement}>{captainsHint}</SlideChip>}
      {showingScene && role !== 'player' && !stage.revealed && stage.input?.kind === 'choice' &&
        <SlideAnswers options={stage.input.options} theme={look.theme} label={r('answers')} />}
      {/* A Round scene in the standard graphic: the round's intro is the whole scene. */}
      {eyesPhone ? <EyesOnScreen text={stage.round && roundIntro ? r('eyesRound', { number: stage.round.number }) : r('eyesText')} /> : roundIntro ? <RoundIntro key={`${stage.id}:${stage.roundIntro?.replay ?? 0}`} sound={running && state.settings.eventSounds !== false && (!openingCue || openingCue === 'default')
        && (role === 'display' || (role === 'host' && !state.displayConnected))} round={stage.roundIntro!.plain ? { number: 1 } : stage.round!} intro={stage.roundIntro!} title={stage.info?.title ?? ''} text={stage.prompt} volume={(state.settings.entranceVolume ?? 100) / 100} /> :
      <SceneComposition layout={stage.mediaLayout} media={showingScene && !phoneShows && !mapResult && (stage.youtube || stage.media || (stage.zoomOut && !stage.revealed)) ? <div ref={mediaRef}>
        {stage.zoomOut && !stage.revealed && !stage.media && <ZoomEyes left={zoomLeft} speed={stage.zoomOut.speed} />}
        {stage.youtube ? <StageYouTube key={stage.id} clip={stage.youtube} role={role} displayConnected={Boolean(state.displayConnected)} label={stage.info?.title ?? stage.prompt} paused={state.view.status === 'PAUSED' || state.view.status === 'FINISHED'}
            control={clipControl} report={reportMedia} answering={Boolean(stage.input) && !stage.revealed} />
          : stage.media ? <StageMedia key={stage.id} media={stage.media} zoom={stage.media.zoomOut && !stage.revealed && stage.timerMs ? { left: zoomLeft ?? 1, seconds: stage.timerMs / 1000 } : undefined} role={role} displayConnected={Boolean(state.displayConnected)} label={stage.info?.title ?? stage.prompt} paused={state.view.status === 'PAUSED' || state.view.status === 'FINISHED'}
            control={clipControl} report={reportMedia} answering={Boolean(stage.input) && !stage.revealed} /> : null}
        {/* The host runs the shared screen's video, song or clip from here. */}
        {role === 'host' && !hostLayout && state.displayConnected && (stage.youtube || (stage.media && stage.media.kind !== 'image')) && state.view.status === 'RUNNING'
          && <MediaHostControls onControl={action => room.sendMediaControl(stage.id, action)} />
        }
      </div> : null}>
        {stage.info && !titlePlacement && phoneShows !== 'nothing' && <p {...sceneTextProps(stage.titleStyle, 'heading')}><SceneTextContent text={stage.info.title} format={stage.titleStyle} /></p>}
        {/* While teams are picked, the round's question waits: one thing at a time. */}
        {/* The title, with the round's main action (such as Send) next to it when the round puts one there. */}
        <div className="stage-heading-row">{!positionedHeading && <h2 id="stage-heading" {...(stage.info || questionOffPhone || phoneShows === 'nothing' || teamBoard ? { className: 'visually-hidden' }
          : !forming && (headingStyle || usesSlideTypography(stage.kind)) ? sceneTextProps(headingStyle) : {})}
          // A quiz question fits on one line as in the editor; other texts keep the author's own wrapping, and shrink
          // when that is taller than the heading's room (never over the text boxes under it).
          {...(!stage.info ? { 'data-fit-text': question?.kind === 'collect' ? 'line' : 'wrap', ...(question?.kind === 'collect' ? { 'data-fit-larger': '' } : {}) } : {})}>
          <SceneTextContent text={stageHeading ?? ''} format={headingStyle} />
        </h2>}
        {/* A question placed by hand floats over the board layout; its usual place stays, so the answers keep theirs (as on the editor's canvas). */}
        {positionedHeading && boardScreen && !stage.info && <p {...sceneTextProps({ ...(headingStyle?.size ? { size: headingStyle.size } : {}), ...(headingStyle?.scale ? { scale: headingStyle.scale } : {}) })}
          aria-hidden="true" data-spacer="" data-fit-text="line">{stageHeading}</p>}
        <div ref={setActionSlot} className="stage-action-slot" /></div>
        {role === 'player' && showingScene && stage.phone?.text && phoneShows !== 'nothing' && <p {...sceneTextProps(phoneTextStyle(undefined, stage.phone, true))} data-phone-text="">{stage.phone.text}</p>}
        {stage.info && !promptPlacement && !phoneShows && <p {...sceneTextProps(stage.promptStyle)}><SceneTextContent text={stage.prompt} format={stage.promptStyle} /></p>}
        {showingScene && !phoneShows && !revealScreen && <SceneTextBoxes boxes={stage.textBoxes} responsive={role === 'player'} placeText={placeText} phoneColumns={stage.textBoxPhoneColumns} />}
      </SceneComposition>}
      {/* The stationary wheel between spins, as shown in the editor. */}
      {(role === 'display' || hostLayout) && idleWheel && idleWheel.entries.length > 1 && <WheelStill>
        <WheelDisc entries={idleWheel.entries} index={0} seconds={0} spinKey="still" colors={idleWheel.colors} still /></WheelStill>}
      {forming && role === 'player' && !teamPhone && <p className="wait-note">{t('wait.forming')}</p>}
      {stage.teams && <div ref={teamMomentRef}>
        <TeamForming state={state} stage={stage} disabled={disabled} send={command} asScreen={hostLayout} />
        {(role !== 'host' || hostLayout) && <TeamRevealOverlay state={state} stage={stage} />}
        {/* In the game kit's frame the minigame shows its teams itself (team race, the bus's rows, the pencil's columns). */}
        {!boardScreen && !teamScreen && !teamPhone && !mgScreen && <TeamSummary state={state} stage={stage} />}
      </div>}
      {/* How it works as a scene's last step before the question keeps the side chip and step dots (page 37, note 7). */}
      {explainScreen && stage.sceneSteps && <div className="st st-chips-over is-screen"><StepChips stage={stage} screen fallback={state.view.title} sideOnly /></div>}
      {/* How it works' own pictures and text boxes, over the shared screen's intro (StepOwnSchema). */}
      {explaining && explainScreen && <ExplainScreen state={state} stage={stage} remaining={remaining} offset={room.clockOffset} />}
      {(explaining || mgMoment === 'intro') && howScreen && <><SlideImages images={stage.explain?.slideImages} /><SlideTextLayer boxes={stage.explain?.textBoxes} placeText={placeText} /></>}
      {explaining && how && <HowPhone state={state} stage={stage} how={how} remaining={remaining} longText={longText(t, stage)} disabled={disabled} onReady={() => command('stage.understood', { stageRunId: stage.id })} />}
      {explaining && !explainScreen && !how && <div ref={explanationRef}><ExplainPanel state={state} stage={stage} disabled={disabled} send={command} board={explainPhone} /></div>}
      {/* A question placed by hand carries the line in its own box (it floats over the board, and would cover it here). */}
      {!(promptPlacement && !roundIntro) && captainsLine}
      {!forming && !explaining && <><div ref={answersRef} className="answers-slot">{role !== 'player' && stage.input?.kind === 'number' && !stage.revealed && <NumberScreen input={stage.input} />}{role !== 'player' && stage.input && stage.input.kind !== 'text' && stage.input.kind !== 'media' && stage.input.kind !== 'number' && !stage.revealed && <OptionsBoard input={stage.input} route={stage.kind === 'route'} counts={stage.route?.counts ?? null} fit={Boolean(question)} />}
      {boardScreen && stage.input?.kind === 'order' && <p className="q-seats-hint">{r('orderHint')}</p>}
      {boardScreen && stage.input?.kind === 'number' && <p className="q-seats-hint">{translate('question', 'screenNumberHint')}</p>}
      {boardScreen && stage.input && ['text', 'media', 'drawing'].includes(stage.input.kind) && <AnsweredSeats stage={stage} players={state.players} hint={r(stage.input.kind === 'text' ? 'writeHint' : stage.input.kind === 'drawing' ? 'drawHint' : 'uploadHint')} />}
      {question && stage.kind === 'challenge' && !eyesPhone && <ChallengeCard stage={stage} screen={screenLike} />}
      {question && stage.kind === 'challenge' && !eyesPhone && stage.hostClock && (screenLike || role === 'player') && <ChallengeClock stage={stage} remaining={remaining} screen={screenLike} />}
      {stage.kind === 'answers' && <div className="answers-slot-show"><AnswersBoard state={state} stage={stage} board={screenLike} /></div>}
      {playing && <div className="results-slot"><PlayScreen key={stage.id} state={state} stage={playing} offset={room.clockOffset} remaining={remaining} timerRef={timerRef} captains={Boolean(captainsLine)} live={miniStage || null} probes={room.probes} strokes={room.liveStrokes}
        goAt={stage.minigame?.goAt ?? (room.go?.stageRunId === stage.id ? room.go.goAt : null)} taps={room.progress?.stageRunId === stage.id ? room.progress.counts : []} tools={host ? <PlayHostTools state={state} stage={stage} disabled={disabled} send={command} /> : null} /></div>}
      {waits && <div className="results-slot"><WaitingScreen what={waits} state={state} stage={stage} /></div>}
      {question63 && beforeStage && <div className="results-slot"><BeforeResults key={beforeStage.closing!.at} state={state} stage={beforeStage} phase={beforePhase!} offset={room.clockOffset} live={miniStage || null} probes={room.probes} /></div>}
      {roundResult && <div className="results-slot"><RoundResult state={state} stage={roundResult} /></div>}
      {stage.kind === 'whowrote' && !explaining && !roundResult && !question63 && !playing && <div className="answers-slot-show">{screenLike ? <WhoWroteBoard state={state} stage={stage} timer={<StageTimer stage={stage} remaining={remaining} />} />
        : role === 'player' ? <WhoWrotePhone key={stage.id} state={state} stage={stage} disabled={disabled || timeUp} send={command}
          canGuess={!state.view.ownSubmission && stage.status === 'ACTIVE' && running && !timeUp} /> : null}</div>}
      {stage.kind === 'mostlikely' && !explaining && !roundResult && !question63 && !playing && <div className="answers-slot-show">{screenLike ? <MostLikelyBoard state={state} stage={stage} timer={<StageTimer stage={stage} remaining={remaining} />} />
        : role === 'player' ? <MostLikelyPhone key={stage.id} state={state} stage={stage} disabled={disabled || timeUp} send={command}
          canVote={!state.view.ownSubmission && stage.status === 'ACTIVE' && running && !timeUp} /> : null}</div>}
      {stage.kind === 'aboutplayer' && !explaining && !roundResult && !question63 && !playing && <div className="answers-slot-show">{screenLike ? <AboutPlayerBoard state={state} stage={stage} timer={<StageTimer stage={stage} remaining={remaining} />} />
        : role === 'player' ? <AboutPlayerPhone key={stage.id} state={state} stage={stage} disabled={disabled || timeUp} send={command}
          canGuess={!state.view.ownSubmission && stage.status === 'ACTIVE' && running && !timeUp} /> : null}</div>}
      {stage.kind === 'vote' && !stage.revealed && !question63 && !playing && screenLike && picturesVote(stage) && <div className="results-slot"><PictureVoteScreen state={state} stage={stage} title={showName(stage, state.view.title)} /></div>}
      {stage.kind === 'vote' && !stage.revealed && !question63 && !playing && !(screenLike && picturesVote(stage)) && <div ref={ballotRef} className="ballot-slot"><VoteBallot key={stage.id} state={state} stage={stage} disabled={disabled || timeUp} canVote={role === 'player' && !answerBlock && !state.view.ownSubmission && stage.status === 'ACTIVE' && running}
        onVote={value => command('submission.submit', { stageRunId: stage.id, value })} />{boardScreen && <p className="q-seats-hint">{translate('social', 'screenVoteHint')}</p>}</div>}
      {/* Phones see the count in the top bar (x/y); the host and the shared screen keep the line. */}
      {stage.kind !== 'challenge' && stage.kind !== 'route' && stage.kind !== 'duel' && role !== 'player' && !showOnly && !stage.revealed && !boardScreen && !mgScreen && <p className="progress-line">{t(stage.kind === 'vote' ? 'progress.voted' : 'progress.answered', { count: stage.submittedCount, total: stage.eligibleCount })}{stage.status === 'CLOSED' ? ` · ${t('progress.locked')}` : ''}</p>}
      {host && !hostLayout && stage.kind === 'challenge' && stage.status === 'CLOSED' && !stage.revealed && running && <JudgePanel state={state} stage={stage} disabled={disabled} send={command} />}
      {stage.countdownUntil && role !== 'player' && <Countdown startsAt={stage.countdownUntil} offset={room.clockOffset}>{null}</Countdown>}
      {stage.kind === 'minigame' && !stage.revealed && !waits && !question63 && !playing && (!mgMoment || mgMoment === 'play' || mgMoment === 'done') && <div ref={miniRef}>{miniStage}</div>}
      {stage.kind === 'route' && !playing && <div ref={routeRef} className={stage.route?.method === 'draw' ? 'draw-slot' : undefined}>{stage.route?.method === 'draw' ? <MinigameDraw state={state} stage={stage} offset={room.clockOffset} />
        : <RouteChoice state={state} stage={stage} disabled={disabled} send={command} quiet={Boolean(question)} />}</div>}
      {stage.kind === 'duel' && !explaining && !roundResult && !waits && !question63 && !playing && <div ref={duelRef}><DuelPanel key={stage.id} state={state} stage={stage} disabled={disabled || (poolDuel && stage.status === 'CLOSED' && timeUp && Boolean(stage.deadlineAt))} send={command} quiet={Boolean(question)} preview={hostLayout} hold={duelHeld} /></div>}
      {!roundResult && !duelHeld && !waits && stage.kind !== 'route' && stage.kind !== 'whowrote' && stage.kind !== 'aboutplayer' && stage.kind !== 'mostlikely' && stage.revealed && !(duelPhone && (stage.duel?.winnerId || stage.duel?.tie)) && (!poolDuel || ((role !== 'player' || !state.screenConnected) && stage.duel?.pick !== 'teams' && stage.reveal?.awards.length)) && <div ref={resultsRef} className="results-slot"><StageResults state={state} stage={stage} board={cardScreen || mgScreen} cardTitle={questionLabel(stage, state.view.title)} offset={room.clockOffset} onNext={() => command('stage.nextResult', { stageRunId: stage.id })}
        show={{ reactions: state.settings.reactions ? room.reactions : undefined, onReact: room.sendReaction, ...(role === 'display' ? { onCardFailed: (cardId: string) => room.sendCardFailed(stage.id, cardId) } : {}) }}
        onGraphPlayback={action => command('stage.graphPlayback', { stageRunId: stage.id, action })} mapTurn={{ turn: room.turn, send: room.sendTurn }} disabled={disabled} /></div>}
      {((host && !hostLayout) || state.hostPhone) && running && <ResultShowPick stage={stage} disabled={disabled} send={command} />}
      {/* A writing, upload or drawing round with host points: the host gives them under the shown answers. */}
      {/* A revealed quiz or ordering round: the host can overrule it on one answer. */}
      {host && !hostLayout && stage.revealed && <AnswerChecks state={state} stage={stage} disabled={disabled} send={command} />}
      {host && !hostLayout && stage.kind === 'collect' && stage.challenge && stage.revealed && running && <JudgePanel state={state} stage={stage} disabled={disabled} send={command} />}
      {stage.status === 'CLOSED' && !stage.revealed && stage.revealAfterVote && <p>{stage.guessAfter ? translate('who-wrote', 'guessAfterClosed') : r('shownWithoutNames')}</p>}
      {stage.kind === 'whowrote' || stage.kind === 'aboutplayer' || stage.kind === 'mostlikely' ? null
        // A party choice the host or chance decides has nothing to answer; once shown, the route says it all (step 10.9).
        : role === 'player' && stage.kind === 'route' && (stage.revealed || stage.route?.method === 'host' || stage.route?.method === 'random') ? null : stage.kind === 'minigame' ? (role === 'player' && answerBlock && stage.status === 'ACTIVE' ? <p className="wait-note">{answerBlock}</p> : null)
        // A saved choice stays on the phone with the others dimmed (board QPhone_tilesSaved); with Save on tap it can still be changed.
        : role === 'player' && choiceRound && ownChoice && stage.input && !stage.revealed ? <form className="answer-form" onSubmit={event => event.preventDefault()}>
          <AnswerInput sessionId={state.view.sessionId} input={stage.input} saved locked={disabled || !tapSaves || !answering || Boolean(answerBlock)}
            pickedBy={memberOfCaptain && teamCaptain ? translate('social', 'pickedThis', { name: teamCaptain.displayName }) : undefined}
            draft={{ ...draft, text: tapSaves && (room.saving || room.pending) && draft.text ? draft.text : ownChoice }} onChange={setDraft}
            onPick={key => { if (key !== ownChoice) command('submission.submit', { stageRunId: stage.id, value: { kind: 'choice', choiceKey: key } }); }} />
          <AnswerStatus barRef={savedRef} stage={stage} players={state.players} state={answerState} title={memberSaved ?? saved} sub={`${progressText(stage, t)}${tapSaves && answering && (!answerBlock || memberOfCaptain) ? ` · ${memberOfCaptain ? translate('social', 'canStillChange') : r('canChange')}` : ''}`} /></form>
        // A party choice stays on the phone with the chosen route marked (board SPhone_route, saved).
        : role === 'player' && question && stage.kind === 'route' && ownChoice && stage.input ? <form className="answer-form" onSubmit={event => event.preventDefault()}>
          <AnswerInput sessionId={state.view.sessionId} input={stage.input} saved locked route legend={t('vote.legend')} draft={{ ...draft, text: ownChoice }} onChange={() => {}} />
          <AnswerStatus barRef={savedRef} stage={stage} players={state.players} state={answerState} title={saved} sub={t(progressKey(stage), { count: stage.submittedCount, total: stage.eligibleCount })} /></form>
        // A written answer stays on the phone, read-only, over the saved bar (board QPhone_textSaved; it cannot be changed once sent).
        : role === 'player' && question && stage.input?.kind === 'text' && ownText !== null && !stage.revealed && !verdictPhone ? <form className="answer-form" onSubmit={event => event.preventDefault()}>
          {stage.revealAfterVote && <p className="q-text-hint">{translate(stage.guessAfter ? 'who-wrote' : 'question', stage.guessAfter ? 'guessAfter' : 'voteAfter')}</p>}
          <AnswerInput sessionId={state.view.sessionId} input={stage.input} locked saved draft={{ ...draft, text: ownText }} onChange={() => {}} card={{ note: textNote }} />
          <AnswerStatus barRef={savedRef} stage={stage} players={state.players} state={answerState} title={memberSaved ?? saved} sub={progressText(stage, t)} /></form>
        // A guess stays on the phone, locked, over the saved bar (as a written answer).
        : role === 'player' && question && stage.input?.kind === 'number' && ownNumber !== null && !stage.revealed && !verdictPhone ? <form className="answer-form" onSubmit={event => event.preventDefault()}>
          <AnswerInput sessionId={state.view.sessionId} input={stage.input} locked saved draft={{ ...draft, number: ownNumber }} onChange={() => {}} />
          <AnswerStatus barRef={savedRef} stage={stage} players={state.players} state={answerState} title={memberSaved ?? saved} sub={progressText(stage, t)} /></form>
        // A sent upload stays on the phone over the saved bar (board QPhone_uploadSaved); it is answered once, as a written answer.
        : role === 'player' && question && stage.input?.kind === 'media' && ownMedia && !stage.revealed && !verdictPhone ? <div className="answer-form q-upload-saved">
          {/* While the round is open the picture can still be replaced (owner, 15 Dec 2026): the new one is sent at once. */}
          {stage.status === 'ACTIVE' && running && !timeUp ? <MediaUpload replaceOnly sessionId={state.view.sessionId} accept={stage.input.accept} value={ownMedia}
            onChange={media => { if (!media) return; setDraft({ ...draft, media }); command('submission.submit', { stageRunId: stage.id, value: { kind: 'media', assetId: media.assetId, ...(media.durationMs ? { durationMs: media.durationMs } : {}) } }); }} />
            : <div className="mu-card"><MediaView sessionId={state.view.sessionId} media={ownMedia} label={saved} /></div>}
          {running && <CaptionField saved={ownCaption} disabled={disabled} onSave={caption => command('submission.caption', { stageRunId: stage.id, caption })} />}
          <AnswerStatus barRef={savedRef} stage={stage} players={state.players} state={answerState} title={memberSaved ?? saved} sub={progressText(stage, t)} /></div>
        // (Once the verdict is on the phone, “your answer is in” has nothing left to say.)
        : verdictPhone ? null
        // A decided duel's phone is its winner and your bet (duel.tsx, DuelVerdict).
        : duelPhone && (stage.duel?.winnerId || stage.duel?.tie || stage.status === 'CLOSED') ? null
        // What was sent stays on the phone (an order, a drawing; a vote stays lit on its ballot above), with the status row (page 53).
        : role === 'player' && state.view.ownSubmission ? <div className="answer-form as-own">
          {!stage.revealed && <OwnAnswer sessionId={state.view.sessionId} input={stage.input} value={state.view.ownSubmission.value} label={memberSaved ?? saved} />}
          {state.view.ownSubmission.value.kind === 'drawing' && !stage.revealed && running
            && <div className="so-caption-under"><CaptionField saved={ownCaption} disabled={disabled} onSave={caption => command('submission.caption', { stageRunId: stage.id, caption })} /></div>}
          <AnswerStatus barRef={savedRef} stage={stage} players={state.players} state={answerState} title={memberSaved ?? saved} sub={progressText(stage, t)} /></div>
        // The captain has not answered yet: the tiles stay in view, locked, with who is choosing.
        : memberOfCaptain && stage.status === 'ACTIVE' ? (choiceRound && stage.input ? <form className="answer-form q-member" onSubmit={event => event.preventDefault()}>
          <AnswerInput sessionId={state.view.sessionId} input={stage.input} locked draft={{ ...draft, text: '' }} onChange={() => {}} />
          <CaptainStatus captain={teamCaptain} team={myTeam?.name ?? ''} onChat={teamChat} /></form> : <div className="answer-form q-member"><CaptainStatus captain={teamCaptain} team={myTeam?.name ?? ''} onChat={teamChat} /></div>)
        : role === 'player' && answerBlock && stage.status === 'ACTIVE' ? <p className="wait-note">{answerBlock}</p>
        : role === 'player' && stage.input?.kind === 'drawing' && stage.status === 'ACTIVE' && running ? <Countdown startsAt={stage.countdownUntil} offset={room.clockOffset}><DrawingAnswer sessionId={state.view.sessionId} stageRunId={stage.id} input={stage.input} disabled={disabled} timeUp={timeUp} pinned={Boolean(quietHead)}
          onSubmit={assetId => command('submission.submit', { stageRunId: stage.id, value: { kind: 'drawing', assetId } })} /></Countdown>
        : role === 'player' && stage.input && stage.status === 'ACTIVE' && running ? <form className="answer-form" onSubmit={event => {
          event.preventDefault(); const value = stage.input && draftValue(stage.input, draft); if (value && !tapSaves) command('submission.submit', { stageRunId: stage.id, value });
        }}>
          {question && stage.input.kind === 'text' && stage.revealAfterVote && <p className="q-text-hint">{translate(stage.guessAfter ? 'who-wrote' : 'question', stage.guessAfter ? 'guessAfter' : 'voteAfter')}</p>}
          <AnswerInput sessionId={state.view.sessionId} input={stage.input} draft={draft} onChange={setDraft} legend={stage.kind === 'route' ? t('vote.legend') : t('answer.legend')} route={stage.kind === 'route'}
            card={question && stage.input.kind === 'text' ? { note: textNote } : undefined}
            locked={tapSaves && (disabled || timeUp)} onPick={tapSaves ? key => command('submission.submit', { stageRunId: stage.id, value: { kind: 'choice', choiceKey: key } }) : undefined} />
          {/* With Save on tap there is nothing to press: the tap is the answer. A guess says what is locked in (board QPhone_number). */}
          {timeUp && question ? <AnswerStatus stage={stage} players={state.players} state="late" title={translate('room', 'statusTooLate')} />
          : !tapSaves && <button className="primary q-save" disabled={disabled || !draftValue(stage.input, draft) || timeUp}>{timeUp ? t('timer.up') : stage.kind === 'route' ? t('vote.submit')
            : <SaveLabel kind={stage.input.kind} />}</button>}</form>
        // Too late: the round closed without this phone's answer. The answers stay, greyed, with what was chosen (board QPhone_listLate).
        : role === 'player' && question && stage.input && stage.status === 'CLOSED' && !memberOfCaptain && !answerBlock && (stage.input.kind === 'choice' || stage.input.kind === 'text' || stage.input.kind === 'order' || stage.input.kind === 'number') ? <form className="answer-form q-late" onSubmit={event => event.preventDefault()}>
          <AnswerInput sessionId={state.view.sessionId} input={stage.input} draft={draft} onChange={() => {}} locked legend={t('answer.legend')} card={stage.input.kind === 'text' ? { note: textNote } : undefined} />
          <AnswerStatus stage={stage} players={state.players} state="late" title={translate('room', 'statusTooLate')} /></form>
        : role === 'player' && !poolDuel ? <p className="wait-note">{stage.kind === 'challenge' ? (question ? '' : t('wait.challenge')) : stage.kind === 'vote' || showOnly || (stage.kind === 'duel' && (!state.screenConnected || question)) ? '' : t('wait.screen')}</p> : null}</div></>}
      {showingScene && role === 'player' && <SlideImages images={stage.slideImages} responsive />}
    </section>}
    {role !== 'display' && <WheelBadge wheel={state.view.wheel} />}
    {/* The room code in a corner of the shared screen during the game, when the host turns it on (the lobby shows it big). */}
    {role === 'display' && state.settings.codeOnScreen && state.view.status !== 'LOBBY' && <p className="code-corner"><span className="visually-hidden">{translate('room', 'codeCornerLabel', { code: formatRoomCode(state.roomCode) })}</span>
      <span aria-hidden="true">{location.host}</span><strong aria-hidden="true">{formatRoomCode(state.roomCode)}</strong></p>}
    {role === 'display' && state.settings.screenButtons !== false && <ScreenCorner roomCode={state.roomCode} />}
    {state.view.status === 'FINISHED' && !scoresHeld && <div ref={finaleRef}><FinaleShow state={state} clockOffset={room.clockOffset} /></div>}
    {/* Phones keep the scores one tap away (the dock). The shared screen shows them with the results of a round, at scoreboard scenes and at the end: nothing it does not need. */}
    {/* At the end a phone shows its own result and the awards (board RPhone_finale); the final scores are behind Scores in the dock. */}
    {screenLike && stage && scoreboardStep(sceneStep) && <div className="st st-chips-over is-screen"><StepChips stage={stage} screen fallback={state.view.title} sideOnly /></div>}
    {/* The Scoreboard step's own pictures and text boxes over the scoreboard (StepOwnSchema). */}
    {screenLike && stage && scoreboardStep(sceneStep) && <><SlideImages images={sceneStep?.own?.slideImages} /><SlideTextLayer boxes={sceneStep?.own?.textBoxes} placeText={placeText} /></>}
    {scoresHeld && (state.view.status === 'FINISHED' || (scoreMoment && canSeeScores)) && <div className="score-hold" role="status"><span className="score-hold-drum" aria-hidden="true"><Icon name="drum" /></span>
      <p>{translate('room-extras', state.view.status === 'FINISHED' ? 'winnerHold' : 'scoreHold')}</p></div>}
    {scoreMoment && canSeeScores && !scoresHeld && !(role === 'player' && finaleShown(state) && !state.arcade) && <div ref={scoresRef}>{scoresResult ? <ScoreBubbles store={scoreBubbles && state.settings.reactions ? room.reactions : undefined}>{extra => <ScoresResult key={`${stage?.id}:${scoresResult.show}`} id={stage?.id ?? ''} state={state} show={scoresResult.show} extra={extra}
      heading={withRound(stage, (scoreboardStep(sceneStep) ? sceneStep?.own?.heading : boardScene && !scoresNow ? stage?.prompt : undefined) || t('scores.title'))} />}</ScoreBubbles> : <Scoreboard state={state} disabled={disabled} send={command}
      onScreen={screenLike && scoresNow} correct={!hostLayout} heading={scoreboardStep(sceneStep) ? sceneStep?.own?.heading : undefined}
      reactions={scoreBubbles && role !== 'player' && state.settings.reactions ? room.reactions : undefined} />}</div>}
    {/* Your result at the end (page 53, 28) has Photos and Awards at its foot; Leave is in the menu. */}
    {state.view.status === 'FINISHED' && role === 'player' && !state.arcade && !finaleShown(state) && <div className="actions"><LeaveRoom /></div>}
  </>;
  const benchHref = `/?bench=${sessionId}${fromEditor ? `&fromEditor=${fromEditor}` : ''}`;
  const settingsDialog = state && sheet === 'settings' && <RoomSettingsDialog portal={roomRoot.current} state={state} tab={settingsTab} onTab={setSettingsTab} onClose={() => setSheet(null)}>
    <RoomSettings key={settingsTab} part={settingsTab} state={state} sessionId={state.view.sessionId} onError={setError} onSaved={hostOwn ? settingSaved : undefined} disabled={disabled} actions={{
      onInvite: () => setSheet('invite'), benchHref: onBench ? undefined : benchHref, hostHref: hostHref ?? undefined, busy: disabled || busy,
      onBackToLobby: state.view.status !== 'LOBBY' && !state.tryout && hostAccess?.role === 'owner' ? () => { if (confirm(rs('backLobbyAsk'))) backToLobby(); } : undefined,
      onCloseRoom: state.view.status !== 'FINISHED' ? () => {
        if (!confirm(management('closeAsk'))) return;
        setBusy(true);
        void roomApi(`/api/rooms/${sessionId}/close`, {}).then(leaveClosedRoom).catch(() => setError(management('closeFailed'))).finally(() => setBusy(false));
      } : undefined }} />
  </RoomSettingsDialog>;
  // A new shared-screen link each time the host asks (each one works until the host's own access ends), so a closed screen tab
  // is opened again from the same place (owner, 15 Dec 2026).
  const createDisplayLink = () => { void roomApi<{ token: string }>(`/api/rooms/${sessionId}/display`, {}).then(result => setDisplayUrl(`${location.origin}/?room=${sessionId}&display=1#access=${result.token}`)).catch(() => setError(h('displayFailed'))); };
  const inviteDialog = state && <>
      {sheet === 'invite' && <HostDialog portal={roomRoot.current} title={h('sharedAndInvite')} icon="tv" size="compact" onClose={() => setSheet(null)}>
        <div className="invite-join"><JoinQr origin={location.origin} roomCode={state.roomCode} link={false} />
          <div className="invite-code"><h3>{h('invitePlayers')}</h3><BigCode roomCode={state.roomCode} copy /><JoinLink url={publicJoinUrl(location.origin, state.roomCode)} copy /></div></div>
        {/* Testing alone: the host screen with phones next to it, each its own player (virtual phones; real ones can join too). */}
        <div className="invite-display"><Icon name="users" /><p><strong>{h('testWithPhones')}</strong> {h('testWithPhonesText')}</p>
          <a className="invite-bench invite-action" href={`/?bench=${sessionId}${fromEditor ? `&fromEditor=${fromEditor}` : ''}`} target="_blank" rel="noreferrer">{h('openTestBench')}</a></div>
        <div className="invite-display"><Icon name="tv" /><p><strong>{h('sharedScreen')}</strong> {h('sharedScreenText')}</p>
          {displayUrl ? <span className="invite-display-open"><a className="invite-action" href={displayUrl} target="_blank" rel="noreferrer">{h('openDisplay')}</a><CopyIcon text={displayUrl} label={h('copyDisplayLink')} icon="link" /></span>
            : <button className="ghost" onClick={createDisplayLink}>{h('createDisplayLink')}</button>}</div>
      </HostDialog>}
  </>;
  const playersDialog = state && <>
      {sheet === 'players' && state.view.status !== 'LOBBY' && <HostDialog portal={roomRoot.current} title={t('players.title', { count: state.players.length })} icon="users" onClose={() => setSheet(null)}><section className="host-sheet players in-dialog" aria-label={h('players')}>
        {me && <button className="small-button ghost change-look" onClick={() => setEditingLook(true)}>{t('players.changeLook')}</button>}
        <HostPlayerList state={state} disabled={disabled} send={command} onError={setError} listRef={playersRef} />
        <ExpectedPeople state={state} sessionId={state.view.sessionId} onError={setError} /></section></HostDialog>}
  </>;
  // The host's own panels during a game, under the frame (they are the host's, not the shared screen's).
  const hostPanels = state && stage && <>
    {stage.teams?.forming && !stage.step && <TeamForming state={state} stage={stage} disabled={disabled} send={command} />}
    {(clipStage?.youtube || (clipStage?.media && clipStage.media.kind !== 'image')) && running
      && <ClipControls stage={clipStage} status={clipHere ? localClipStatus : room.mediaStatus} disabled={disabled}
        onControl={action => { if (clipHere) setLocalClip({ stageRunId: stage.id, action, id: Date.now() }); else room.sendMediaControl(stage.id, action); }} />}
    {/* Judging, result cards, answers, checks and the duel are the Round tab's tools (page 40: host/round/). */}
    {poolDuel && running && stage.status === 'CLOSED' && !stage.revealed && <button type="button" className="hr-button" disabled={disabled} onClick={() => {
      if (confirm(poolText('confirmSkip'))) command('stage.advance', { stageRunId: stage.id });
    }}>{poolText('skip')}</button>}
  </>;
  const hostMenu: MenuItem[] = [
    ...(hostHref ? [{ key: 'menu', label: hr('hostMenu'), icon: 'layout-grid' as const, run: () => { location.assign(hostHref); } }] : []),
    { key: 'invite', label: hr('shareInvite'), icon: 'tv', run: () => setSheet('invite') },
    { key: 'people', label: h('playersCount', { count: state?.players.length ?? 0 }), icon: 'users', run: () => setSheet('players') },
    ...(!onBench ? [{ key: 'bench', label: hr('testBench'), icon: 'smartphone' as const, run: () => { window.open(benchHref, '_blank', 'noreferrer'); } }] : []),
    { key: 'settings', label: hr('roomSettings'), icon: 'settings', run: () => setSheet('settings'), separated: true },
  ];
  const hostAside = state && <>
    {host && <aside className="room-controls" aria-label={h('hostControls')}>
      {primary && <button className="primary big" disabled={disabled || Boolean(primary.blocked)} onClick={primary.run}>{primary.label}</button>}
      {state.view.status === 'LOBBY' && !state.tryout && <>
        <p className="host-start-sub">{state.players.length === 1 ? hl('startSubOne') : hl('startSub', { count: state.players.length })}</p>
        <HostLobbyChecks state={state} onSettings={() => setSheet('settings')} onScreen={() => setSheet('invite')} />
        {!onBench && <HostInviteCard state={state} benchHref={`/?bench=${sessionId}${fromEditor ? `&fromEditor=${fromEditor}` : ''}`} />}
      </>}
      {!state.tryout && poolDuel && running && stage?.status === 'CLOSED' && !stage.revealed &&
        <button type="button" className="ghost small-button" disabled={disabled} onClick={() => {
          if (confirm(poolText('confirmSkip'))) command('stage.advance', { stageRunId: stage.id });
        }}>{poolText('skip')}</button>}
      {nextAlso && <button disabled={disabled} onClick={() => command('stage.advance', { stageRunId: stage!.id })}>{t('host.next')}</button>}
      {running && stage && state.view.wheel.canSpin && <button disabled={disabled} onClick={() => command('wheel.spin', { stageRunId: stage.id })}>{state.view.wheel.spin ? t('wheel.again') : t('wheel.spin')}</button>}
      {running && stage && state.view.wheel.spin && !state.view.wheel.spin.closed && <button disabled={disabled} onClick={() => command('wheel.close', { stageRunId: stage.id })}>{hr('closeWheel')}</button>}
      {running && stage && state.view.wheel.current && !(state.view.wheel.spin && !state.view.wheel.spin.closed) && <button disabled={disabled} onClick={() => command('wheel.clear', { stageRunId: stage.id })}>{hr('clearWheelNote')}</button>}
      {/* The round's tools in one row of icons (names on hover and for screen readers). */}
      <div className="host-toolbar" role="toolbar" aria-label={h('roundTools')}>
        {running && <button type="button" className="icon-tool" aria-label={t('host.pause')} title={t('host.pause')} disabled={disabled} onClick={() => command('session.pause')}><Icon name="pause" /></button>}
        {running && <button type="button" className="icon-tool" aria-label={t('break.vote')} title={t('break.vote')} disabled={disabled} onClick={() => { void roomApi(`/api/rooms/${sessionId}/break`, {}).catch(() => setError(h('breakFailed'))); }}><Icon name="cigarette" /></button>}
        {stage && stage.status === 'ACTIVE' && !stage.teams?.forming && <>
          {remaining !== null && <button type="button" className="icon-tool text" title={h('addSeconds', { seconds: state.settings.quickTimeSeconds })} disabled={disabled} onClick={() => timer({ kind: 'add', ms: state.settings.quickTimeSeconds * 1000 })}>+{quickTime(state.settings.quickTimeSeconds)}<span className="visually-hidden">{h('addSecondsHidden', { seconds: state.settings.quickTimeSeconds })}</span></button>}
          <Popover label={h('setTheTime')} icon="timer" className="icon-tool">
            {remaining !== null && <div className="actions"><button type="button" className="ghost small-button" disabled={disabled} onClick={() => timer({ kind: 'add', ms: 60_000 })}>+1 min</button>
              <button type="button" className="ghost small-button" disabled={disabled} onClick={() => timer({ kind: 'clear' })}><Icon name="infinity" /> {h('removeLimit')}</button></div>}
            <form className="inline-form time-set" onSubmit={event => { event.preventDefault(); if (validSeconds) timer({ kind: 'set', ms: seconds * 1000 }); }}>
              <label>{h('timeLeft')}<input type="number" inputMode="numeric" min={1} max={3600} step={1} value={timerSeconds} onChange={event => setTimerSeconds(event.target.value)} /></label>
              <button className="ghost small-button" disabled={disabled || !validSeconds}>{h('setTime')}</button></form>
          </Popover></>}
        {running && stage?.status === 'CLOSED' && !stage.revealed && !poolDuel && !showOnly && !stage.route?.decision && stage.route?.method !== 'host' && <Popover label={h('reopenAnswers')} icon="undo-2" className="icon-tool">
          <button className="ghost" disabled={disabled} onClick={() => command('stage.reopen', { stageRunId: stage.id, durationMs: 30_000 })}>{h('reopen30')}</button>
          <button className="ghost" disabled={disabled} onClick={() => command('stage.reopen', { stageRunId: stage.id, durationMs: null })}>{h('reopenNoLimit')}</button></Popover>}
      </div>
      {stage?.hostNotes && <details className="host-notes" key={stage.id} open>
        <summary>{h('hostNotes')} <Icon name="chevron-down" /></summary>
        <p tabIndex={0}>{stage.hostNotes}</p>
      </details>}
      <SeatRequests state={state} sessionId={state.view.sessionId} onError={setError} />
      <NameRequests state={state} sessionId={state.view.sessionId} onError={setError} />
      {/* Everything less frequent behind four icons; one sheet at a time, under the icons. */}
      <div className="host-tabs" role="group" aria-label={h('more')}>
        {([['settings', 'settings', h('roomSettings')], ['invite', 'tv', h('sharedAndInvite')], ['players', 'users', h('playersCount', { count: state.players.length })], ['lobby', 'undo-2', h('backToLobby')]] as const).map(([key, icon, label]) =>
          (key !== 'lobby' || (!state.tryout && hostAccess?.role === 'owner')) && (state.view.status !== 'LOBBY' || (key !== 'lobby' && key !== 'players')) && <button key={key} type="button" className="icon-tool" aria-label={key === 'players' ? undefined : label} title={label} aria-expanded={sheet === key} onClick={() => setSheet(sheet === key ? null : key)}><Icon name={icon} />{key === 'players' && <><span className="visually-hidden">{h('playersHidden')}</span><span className="tool-count">{state.players.length}</span></>}</button>)}
      </div>
      {settingsDialog}
      {inviteDialog}
      {/* On the test bench the lobby keeps the seats on the left, so the players stay in this panel. */}
      {state.view.status === 'LOBBY' && onBench && <section className="host-sheet players" aria-labelledby="players-heading"><h2 id="players-heading">{t('players.title', { count: state.players.length })}</h2>
        <HostPlayerList state={state} disabled={disabled} send={command} onError={setError} />
        <ExpectedPeople state={state} sessionId={state.view.sessionId} onError={setError} /></section>}
      {playersDialog}
      {sheet === 'lobby' && hostAccess?.role === 'owner' && <div className="host-sheet reset-confirm" role="group" aria-label={h('backToLobby')}>
        <p>{h('lobbyAsk')}</p>
        <div className="actions"><button className="danger" onClick={backToLobby}>{h('yesBackToLobby')}</button><button className="ghost" onClick={() => setSheet(null)}>{h('cancel')}</button></div></div>}
      {state.view.music && <HostMusicControls key={state.view.sessionId} state={state}
        progress={state.displayConnected ? room.displayMusic : localMusic} onError={setError} />}
      {/* The scores, small and foldable, at the bottom of the panel (big only at a scoreboard scene and the end). */}
      {!scoreMoment && state.view.status !== 'LOBBY' && <FloatingScores docked leader={leaderLine(state)}><Scoreboard state={state} disabled={disabled} send={command} compact /></FloatingScores>}
      <div className="host-leave"><LeaveRoom host hostMenu={hostHref} /></div>
    </aside>}
  </>;
  const overlays = <>
      {state && me && editingLook && <div className="look-sheet" data-popup-backdrop role="dialog" aria-modal="true" aria-labelledby="look-builder-heading" onKeyDown={event => { if (event.key === 'Escape') setEditingLook(false); }}><LookBuilder initial={me.look} name={me.displayName} busy={disabled} sessionId={state.view.sessionId}
        onCancel={() => setEditingLook(false)} onSave={next => { rememberLook(next); command('player.look', { look: next }); setEditingLook(false); }}
        // Unless the host wants players to confirm, every choice is used at once, and the game starting finishes the look.
        confirm={state.settings.confirmLooks} onApply={next => { rememberLook(next); command('player.look', { look: next }); }} finishSignal={state.view.status === 'LOBBY' ? 0 : 1} /></div>}
      {state && !hostLayout && <WheelOverlay cues={wheelCues(state.settings.eventCues, state.view.music?.scene.cues)} folders={state.view.music?.folders} wheel={state.view.wheel} offset={room.clockOffset} clicks={state.settings.eventSounds !== false && (role === 'display' || (role === 'host' && !state.displayConnected))} phone={role === 'player'} />}
      {state && role === 'display' && <WheelBadge wheel={state.view.wheel} />}
      {/* The music plays where sound plays: the shared screen, or the host's screen without one. Switched off, it stays
          and pauses, so it fades out instead of stopping dead (owner, 13 Dec 2026). */}
      {state?.view.music && (role === 'display' || (role === 'host' && !state.displayConnected)) && <MusicPlayer music={musicDipped && !state.view.music.duck ? { ...state.view.music, duck: true } : state.view.music}
        volume={state.settings.musicVolume / 100} override={state.settings.musicMix?.mix} transport={state.settings.music ? effectiveMusicTransport(state) : MUSIC_OFF}
        stage={state.view.stage} questionVisible={showingScene} offset={room.clockOffset} wheel={Boolean(state.view.wheel.ready || state.view.wheel.spin)}
        entrance={roundIntro && running && state.settings.eventSounds !== false && (!openingCue || openingCue === 'default') && entranceGraphic(stage)
          ? { graphic: entranceGraphic(stage)!, replay: stage?.roundIntro?.replay ?? 0 } : undefined}
        onProgress={role === 'display' ? room.sendMusicProgress : setLocalMusic} />}
      {state && <BreakOverlay state={state} host={host} disabled={disabled} onContinue={() => command('session.resume')} />}
      {/* The arcade's result page has its own foot (back to the lobby), so no dock there. */}
      {state && role === 'player' && !arcadeResultShown(state) && <PhoneDock key={`${state.view.sessionId}:${state.selfPlayerId}`} state={state} openGames={openGames} challengeTick={room.challengeTick} canSeeScores={dockScores} onChangeLook={() => setEditingLook(true)} onReact={room.sendReaction} onSound={room.sendSound} soundUntil={room.soundUntil} offset={room.clockOffset}
        onBreak={voteBreak} />}
      {state && role === 'player' && <PointsCelebration customizable={state.view.phoneEffects === true} roundId={stage?.revealed ? stage.id : null} points={ownPoints ? Number(ownPoints) / 1000 : null} label={ownPoints ? formatPoints(ownPoints) : ''} />}
      {/* No score card on the shared screen (owner, 16 Dec 2026: a TV is not clicked); scores show with a Scoreboard step or scene, and at the end. */}
      {state && role !== 'player' && !hostLayout && state.settings.reactions && !scoreBubbles && !showFloats && <ReactionsOverlay state={state} store={room.reactions} />}
      {/* The soundboard plays where the room's sound plays: the shared screen, or the host's screen without one. */}
      {state && (role === 'display' || (role === 'host' && !state.displayConnected)) && <SoundPlayer state={state} event={room.soundEvent} />}
      {state && (role === 'display' || (role === 'host' && !state.displayConnected)) && <EventSounds state={liveState ?? state} offset={room.clockOffset} />}
      {state && (role === 'display' || (role === 'host' && !state.displayConnected)) && <CountSounds state={liveState ?? state} offset={room.clockOffset} />}
      {/* A winning team's celebration: with its sound where the room's sound plays, and on that team's phones. */}
      {state && !hostLayout && <TeamCelebrationShow state={state} playsSound={role === 'display' || (role === 'host' && !state.displayConnected)} held={scoresHeld} />}
  </>;
  // What the shared screen shows over its stage, drawn inside the host's frame too.
  const screenOverlays = state && <>
    <WheelOverlay cues={wheelCues(state.settings.eventCues, state.view.music?.scene.cues)} folders={state.view.music?.folders} wheel={state.view.wheel} offset={room.clockOffset} clicks={state.settings.eventSounds !== false && !state.displayConnected} phone={false} />
    <WheelBadge wheel={state.view.wheel} />
    {state.settings.reactions && !scoreBubbles && !showFloats && <ReactionsOverlay state={state} store={room.reactions} />}
    <TeamCelebrationShow state={state} playsSound={!state.displayConnected} held={scoresHeld} />
  </>;
  const hostScreen = (screen: React.ReactNode) => state && <HostRoom rootRef={roomRoot} className={`room room-host hr-app ui-scheme${connected ? '' : ' offline'}`} style={appScheme}
    state={state} stage={stage} remaining={stage && stage.status === 'ACTIVE' ? remaining : null} disabled={disabled} connection={{ ok: connected, slow: slowConnection(room.samples) }}
    unconfirmed={room.late && room.pending ? room.pending.type : null} onSaved={settingSaved}
    streetFails={room.streetFails && room.streetFails.stageRunId === stage?.id ? room.streetFails.playerIds : []}
    send={command} onTimer={change => timer(change)} step={arriving ? { kind: 'skip', label: translate('next-scene', 'skip'), run: () => command('nextScene.skip') } : primary} skip={nextAlso && !arriving ? () => command('stage.advance', { stageRunId: stage!.id }) : null}
    onReopen={running && stage?.status === 'CLOSED' && !stage.revealed && !poolDuel && !showOnly && !stage.route?.decision && stage.route?.method !== 'host'
      ? ms => command('stage.reopen', { stageRunId: stage.id, durationMs: ms }) : null}
    onBreak={() => { void roomApi(`/api/rooms/${sessionId}/break`, {}).catch(() => setError(h('breakFailed'))); }}
    skipRoundCard={running && stage && roundCard ? () => command('stage.skipRoundCard', { stageRunId: stage.id }) : null}
    drawPick={running && draw ? () => setPicking(stage!.id) : null}
    onScores={running && stage ? show => { void roomApi(`/api/rooms/${sessionId}/settings`, { scoresShown: show }).catch(() => setError(h('settingFailed'))); } : null}
    onLobby={hostAccess?.role === 'owner' ? backToLobby : null}
    screen={screen} screenClass={`room room-display${screenClasses} ${lookClass}`} screenStyle={lookStyle}
    panels={hostPanels} requests={<><SeatRequests state={state} sessionId={state.view.sessionId} onError={setError} /><NameRequests state={state} sessionId={state.view.sessionId} onError={setError} /></>}
    toasts={toasts} music={state.displayConnected ? room.displayMusic : localMusic} onError={setError}
    onSettings={() => setSheet('settings')} onInvite={() => setSheet('invite')} menu={hostMenu} connectionMenu={connectionMenu} clockOffset={room.clockOffset} />;
  // Placeholders the server leaves to the screen: {me} and {myTeam} where nobody in particular is watching.
  const placeholderFill = { '{me}': translate('room', 'placeholderEveryone'), '{myTeam}': translate('room', role === 'player' ? 'placeholderYourTeam' : 'placeholderEveryTeam') };
  // What the phone's line can do (page 50): reactions, and the break vote's count once someone asked.
  const phoneControls: PhoneControls | null = role === 'player' && state ? {
    reactions: state.settings.reactions, sounding: state.settings.soundboard !== false && (state.view.party?.sounds.length ?? 0) > 0,
    reactionChoices: state.settings.reactionChoices, reactionLimit: state.settings.reactionLimit, playerId: state.selfPlayerId, onReact: room.sendReaction,
    breakVotes: state.settings.breakVotes && state.view.status === 'RUNNING' ? { votes: state.break.votes, needed: state.break.needed, voted: state.break.voted } : null, onBreak: voteBreak,
    menuIcons: state.view.presentation.phoneMenuIcons, breakMark: t('break.icon') } : null;
  const providers = (children: React.ReactNode) => <MapRoundContext.Provider value={stage?.id ?? null}><PhoneControlsContext.Provider value={phoneControls}><PlaceholderFillContext.Provider value={placeholderFill}><LookContext.Provider value={look}><PoolAimContext.Provider value={poolAim}><RoomSessionContext.Provider value={sessionId ?? null}><StageActionSlot.Provider value={actionSlot}>{children}
    <NextSceneLayer view={nextScene} offset={room.clockOffset} players={state?.players ?? []} root={roomRoot} on={!state ? null : role === 'player' ? 'phone' : role === 'display' ? 'screen' : 'host'} lookClass={lookClass} lookStyle={lookStyle} /></StageActionSlot.Provider></RoomSessionContext.Provider></PoolAimContext.Provider></LookContext.Provider></PlaceholderFillContext.Provider></PhoneControlsContext.Provider></MapRoundContext.Provider>;
  // The host's own lobby (board LobbyHost), on the test bench too so starting does not jump from the game's colours to the app's; a tryout keeps the panel on the right.
  if (host && state && state.view.status === 'LOBBY' && !state.tryout && !state.arcade) return providers(<>
    <HostLobbyScreen rootRef={roomRoot} className={`room room-host in-lobby hr-app ui-scheme${connected ? '' : ' offline'}`} style={appScheme}
      files={room.roomFiles} state={state} disabled={disabled} connection={{ ok: connected, slow: slowConnection(room.samples) }} menu={hostMenu.filter(item => item.key !== 'people')}
      send={command} onError={setError} start={primary} onSettings={tab => { if (tab) setSettingsTab(tab); setSheet('settings'); }} onInvite={() => setSheet('invite')}
      requests={<><SeatRequests state={state} sessionId={state.view.sessionId} onError={setError} /><NameRequests state={state} sessionId={state.view.sessionId} onError={setError} /></>}
      benchHref={onBench ? undefined : benchHref} music={state.displayConnected ? room.displayMusic : localMusic} connectionMenu={connectionMenu}>
      <div className="hr-toasts">{toasts}</div>
    </HostLobbyScreen>{overlays}{settingsDialog}{inviteDialog}</>);
  // The host chooses the drawn game (*Choose it myself*).
  const pickDialog = draw && picking === stage?.id && <DrawPickDialog options={draw.options} games={draw.games} onClose={() => setPicking(null)}
    onPick={index => { const [type, extra] = draw.pick(index); command(type, extra); }} />;
  if (hostLayout && state) return providers(<>{hostScreen(<>{roomBar}{roundHead}<div className="room-grid"><div className="room-main">{mainContent}</div></div>{stamp}{screenOverlays}</>)}{overlays}{settingsDialog}{inviteDialog}{playersDialog}{pickDialog}</>);
  // An arcade round's result: the arcade's own result page with everyone (boards Arc_result, Arc_resultWait).
  if (role === 'player' && state && arcadeResultShown(state, revealDone)) return providers(<><ArcadeResult state={state} disabled={disabled} className={`${connected ? '' : 'offline '}${lookClass}`} style={lookStyle} />{overlays}</>);
  const page = <main ref={roomRoot} className={`room room-${role}${state?.arcade ? ' in-arcade' : ''}${state?.view.status === 'LOBBY' ? ' in-lobby' : ''}${myTeamColor ? ' in-team' : ''}${quietHead || teamPhone || explainPhone || zoomPhone || mgPhone || stepPhone || cardPhone || duelPhone || showPhone ? ' q-phone' : ''}${cardPhone || duelPhone || showPhone ? ' w-plain' : ''}${cardPhone ? ' w-phone' : ''}${stepPhone ? ' t-phone' : ''}${mgPhone ? ` kit-phone${mgAsks ? ' mg-asks' : ''}` : ''}${how ? ' how-phone' : ''}${zoomPhone ? ' z-phone' : ''}${boardPhone ? ' q-phone qb-phone' : ''}${verdictPhone ? ' r-phone' : ''}${screenClasses}${role === 'player' && state && finaleShown(state) && !state.arcade ? ' f-phone' : ''}${scorePhone ? ' s-phone' : ''}${roundPhone ? ' g-phone' : ''}${connected ? '' : ' offline'} ${lookClass}`} style={myTeamColor ? { ...lookStyle, '--my-team': myTeamColor } as React.CSSProperties : lookStyle}>
    {roomBar}
    {state?.hostPhone && role === 'player' && state.view.status !== 'FINISHED' && <div className="host-phone-controls">
      <Popover label={rounds('controls')} text={rounds('controls')} closeOnAction>
        {arriving ? <button type="button" className="primary" disabled={disabled} onClick={() => command('nextScene.skip')}>{translate('next-scene', 'skip')}</button> : primary && !forming && <button type="button" className="primary" disabled={disabled} onClick={primary.run}>{primary.label}</button>}
        {stage && onSceneStep(stage) && running && stage.step && (stage.step.side === 'after' || (stage.step.index ?? 0) > 0) && <button type="button" disabled={disabled} onClick={() => command('stage.stepBack', { stageRunId: stage.id })}>{translate('scene-step', 'stepBack')}</button>}
        {stage && onSceneStep(stage) && running && <button type="button" disabled={disabled} onClick={() => command('stage.skipSteps', { stageRunId: stage.id })}>{translate('scene-step', 'skipSteps')}</button>}
        {running && <button type="button" disabled={disabled} onClick={() => command('session.pause')}>{t('host.pause')}</button>}
        <label className="choice"><input type="checkbox" checked={state.settings.autoRevealSeconds != null} disabled={disabled}
          onChange={event => changeAutoReveal(event.target.checked ? 0 : null)} />{rounds('autoReveal')}</label>
        {state.settings.autoRevealSeconds != null && <label>{rounds('delay')}<input type="number" min={0} max={120} disabled={disabled}
          key={state.settings.autoRevealSeconds} defaultValue={state.settings.autoRevealSeconds} onBlur={event => {
            const seconds = event.currentTarget.valueAsNumber;
            if (!Number.isInteger(seconds) || seconds < 0 || seconds > 120) event.currentTarget.value = String(state.settings.autoRevealSeconds);
            else if (seconds !== state.settings.autoRevealSeconds) changeAutoReveal(seconds);
          }} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>}
      </Popover>
    </div>}
    {roundHead}
    {/* Messages float over the page instead of pushing it down. An action still being sent only shows the spinner above;
        the retry choice appears once it is really stuck (sending stopped without a confirmation). */}
    {toasts}
    {/* While Get ready counts down, the round under it waits: nothing in it can be reached yet. */}
    {state && <div className="room-grid" inert={(readyLeft > 0 || arriving) && role === 'player' || undefined}>
      <div className="room-main">{mainContent}</div>
      {hostAside}
    </div>}
    {stamp}
    {overlays}
    {/* Paused by the host (page 53, 38): over a phone's round, under its line; a minigame shows its own. */}
    {role === 'player' && stage && state.view.status === 'PAUSED' && !state.break.active && !mgPhone && <div className="phone-paused"><MinigamePaused kept={false} /></div>}
    {stage && readyLeft > 0 && role === 'player' && <GetReady stage={stage} left={readyLeft} total={Math.max(readyTotal, readyLeft)} />}
    {state && stage && role === 'display' && (roundCard && stage.round ? <div className="sm-over"><RoundMoment round={stage.round} game={state.view.title} /></div>
      : readyLeft > 0 && <div className="sm-over"><CountMoment state={state} stage={stage} left={readyLeft} /></div>)}
  </main>;
  // The shared screen is always a 16:9 picture, as the editor draws it (owner, 17 Dec 2026).
  return providers(role === 'display' ? <ScreenLetterbox lookClass={lookClass} lookStyle={lookStyle}>{page}</ScreenLetterbox> : page);
}

type StageInput = NonNullable<NonNullable<ReturnType<typeof useRoom>['snapshot']>['view']['stage']>['input'];
/** The answers as the shared screen and host see them: the same colours as the phone tiles, not clickable. */
function OptionsBoard({ input, route = false, counts = null, fit = false }: { input: NonNullable<StageInput>; route?: boolean; counts?: readonly { optionKey: string; count: number }[] | null;
  /** The board layout's cards have a fixed size: each answer fits its card (presentation/fit-text.ts). */
  fit?: boolean }) {
  const total = counts?.reduce((sum, row) => sum + row.count, 0) ?? 0;
  const { theme } = useLook();
  const entries = input.kind === 'choice' ? input.options : input.kind === 'order' ? input.items : [];
  const hasPlacement = input.kind === 'choice' && input.options.some(option => option.placement);
  if (!entries.length || (input.kind === 'choice' && input.options.every(option => option.placement))) return null;
  return <ol data-fit-same className={`options-board${input.kind === 'order' ? ' order' : ''}${route ? ' route' : ''}${hasPlacement ? ' with-positioned-answers' : ''}`}
    data-columns={input.kind === 'choice' && !route ? screenTileColumns(entries.length) : undefined}
    data-list={input.kind === 'choice' && !route && (hasPlacement ? input.layout : choiceLayout(input)) === 'list' || undefined} style={answerFit(entries.map(entry => entry.label))} aria-label={r(input.kind === 'order' ? 'itemsOrder' : 'answers')}>
    {entries.map((entry, index) => {
      const placed = input.kind === 'choice' && Boolean(input.options[index]?.placement);
      const mark = input.kind === 'order' ? '•' : answerMark(theme, index, entries.length, route);
      return <li key={entry.key} aria-hidden={placed || undefined} className={placed ? 'answer-slot-placeholder' : undefined} data-authored-answer={hasPlacement || undefined}
        data-fit-text={fit && !placed && !route && input.kind === 'choice' ? 'line' : undefined}
        style={hasPlacement ? { '--positioned-answer-color': answerAccent(index) } as React.CSSProperties : undefined}>
        {mark !== null && <span className="answer-mark" aria-hidden="true"><Mark text={mark} /></span>}
        {placed ? (mark === null ? '\u00a0' : null) : <AnswerOptionLabel option={entry} />}
        {/* A party choice whose votes are shown while they come in (board STv_route, counts live). */}
        {route && counts && (() => { const count = counts.find(row => row.optionKey === entry.key)?.count ?? 0; const pct = total ? Math.round(count / total * 100) : 0;
          return <><span className="route-count">{translate('social', count === 1 ? 'routeVoteOne' : 'routeVotes', { count, pct })}</span><span className="route-bar" aria-hidden="true"><span style={{ transform: `translateX(${pct - 100}%)` }} /></span></>; })()}
      </li>;
    })}</ol>;
}

/** The host screen inside the test bench (its frame is opened with `&bench=1`). */
type SettingsTab = RoomSettingsPart;
const onBench = first.searchParams.get('bench') === '1' && typeof window !== 'undefined' && window.top !== window.self;
// (`&bench=real`: on the bench with real phones joining too, so the join strip stays.)

/** Slow: the last three round trips took more than 400 ms on average (the connection dot turns orange). */
const slowConnection = (samples: number[]) => { const recent = samples.slice(-3); return recent.length > 0 && recent.reduce((sum, ms) => sum + ms, 0) / recent.length > 400; };


/** The quick time button's text: “30 s”, “1 min”, “1:30”. */
function quickTime(seconds: number) { return seconds < 60 ? `${seconds} s` : seconds % 60 === 0 ? `${seconds / 60} min` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; }
