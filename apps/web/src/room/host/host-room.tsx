import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { MusicProgress, RoomSnapshot } from '@party/contracts';
import { HostStepList, hasSceneSteps, onSceneStep, stepHint } from './step-list.js';
import { resultCardCount } from './primary-step.js';
import { Icon } from '../../presentation/icons.js';
import { Avatar } from '../../players/avatar.js';
import { translate, useTexts, type TextKeyOf, type Translate } from '../../i18n/texts.js';
import { RunningOrder, rowName } from './running-order.js';
import { MoreMenu, TimeBox, type MenuItem, type TimerChange } from './round-tools.js';
import { HostTabs } from './host-tabs.js';
import { captainRound } from '../question-stage.js';
import { ScreenFrame } from './screen-frame.js';
import { HostBar } from './host-bar.js';
import { AwardControls } from './award-controls.js';
import './host-room.css';
import { ComingIn, NextUpCard } from '../../next-scene/host-card.js';
import { openFeedback } from '../../feedback/open-feedback.js';
import { usePhone } from '../../ui/use-phone.js';
import { cardsWord, stepCard } from '../result-cards.js';
import { roundTool } from './round/which-tool.js';
import { ReadTool } from './round/read-tool.js';
import { readingNow, readyList } from './round/reading.js';
import { GeoHostSteps, hasGeoSteps } from '../../minigames/where-in-the-world/host-steps.js';
import { longText } from '../../how-it-works/long-text.js';
import { useText } from '../../presentation/look.js';
import { Dialog } from '../../ui/dialog.js';
import { RoundTab } from './round/round-tab.js';
import { judgeKey, newIdeas, playAgain, togetherBusy, togetherHeading, togetherHint, togetherKicker, togetherNow, TogetherSteps } from '../../minigames/draw-together/host.js';
import { boardHeading, boardNow, judge } from '../../quiz-board/host.js';
import { offersRoomWords, RoomWordsDialog } from '../../room-extras/room-words.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;
/** The host's next step, as room-screen.tsx works it out; `kind` gives it its key and the step that may go next to it. */
export interface HostStep { kind: 'start' | 'resume' | 'teams' | 'naming' | 'explain' | 'clock' | 'close' | 'reveal' | 'next' | 'draw' | 'announce' | 'together' | 'answer' | 'skip' | 'board' | 'judge'; label: string; run: () => void; blocked?: boolean }

/**
 * The host's screen during a game (canvas page 16, boards HostRoom, …Closed, …Revealed, …Time, …Lobby, …Retry and the
 * phone boards HostRoomPhone, …Tools, …PhoneRetry). On a wide screen three columns: the running order; the shared
 * screen as it is now, who answered, the round's tools and one big next step; the room's tabs. On a phone: the screen,
 * who answered, the tabs, and the tools with the next step pinned at the bottom. Colours are the app's (light or dark); only the shared screen in the frame wears the game's look.
 */
export function HostRoom({ state, stage, remaining, disabled, connection, unconfirmed, send, onTimer, step, skip, skipRoundCard, drawPick, onReopen, onBreak, onLobby, onScores, screen, screenClass, screenStyle,
  panels, requests, toasts, music, onError, onSaved, onSettings, onInvite, menu, className, style, rootRef, connectionMenu, clockOffset = 0, streetFails = [] }: {
  state: RoomSnapshot; stage: Stage | null | undefined; remaining: number | null; disabled: boolean;
  /** The type of the host's action the server has not confirmed in time (it is kept and sent again), or null. */
  unconfirmed: string | null; onSaved: () => void;
  /** The server's clock minus this device's (the end awards count on from the server's time). */
  clockOffset?: number;
  /** Street view: the players whose street did not load in the place on now (page 48, board 14). */
  streetFails?: string[];
  connection: { ok: boolean; slow: boolean }; send: Send; onTimer: (change: TimerChange) => void;
  step: HostStep | null; skip: (() => void) | null;
  /** While a round card shows: takes it away on every screen. */
  skipRoundCard: (() => void) | null; drawPick?: (() => void) | null | undefined; onReopen: ((ms: number | null) => void) | null; onBreak: () => void; onLobby: (() => void) | null;
  /** The scores on the shared screen and phones now, between rounds (decision 14); null when there is no round. */
  onScores: ((show: boolean) => void) | null;
  screen: ReactNode; screenClass: string; screenStyle?: CSSProperties | undefined; panels: ReactNode; requests: ReactNode; toasts: ReactNode;
  music: MusicProgress | null | undefined; onError: (message: string) => void; onSettings: () => void; onInvite: () => void;
  menu: readonly MenuItem[]; className: string; style?: CSSProperties | undefined; rootRef?: React.Ref<HTMLElement>; connectionMenu?: ReactNode;
}) {
  const t = useTexts('host-room'); const gameText = useText();
  const status = state.view.status; const running = status === 'RUNNING'; const paused = status === 'PAUSED';
  const [askLobby, setAskLobby] = useState(false); const [timeSignal, setTimeSignal] = useState(0); const [wordsOpen, setWordsOpen] = useState(false); const [readOpen, setReadOpen] = useState(false);
  // *Reveal straight away*: close the answers, then reveal as soon as the room says they are closed.
  const [revealAfter, setRevealAfter] = useState<string | null>(null);
  useEffect(() => {
    if (revealAfter && stage?.id === revealAfter && stage.status === 'CLOSED' && step?.kind === 'reveal' && !disabled) { setRevealAfter(null); step.run(); }
    if (revealAfter && stage?.id !== revealAfter) setRevealAfter(null);
  }, [revealAfter, stage?.id, stage?.status, step?.kind, disabled]);
  // A minigame draw still on its cards: its clock draws by itself; the host may change it (not while steps come first).
  const drawWaits = Boolean(stage?.minigameDraw && !stage.minigameDraw.drawn && stage.step?.side === 'before');
  const timed = Boolean(stage && stage.status === 'ACTIVE' && !stage.teams?.forming && !drawWaits);
  // While the players read How it works its time is fixed (it starts by itself, or when the host starts it).
  const reading = Boolean(stage && readingNow(stage)); const changesTime = timed && !stage?.explain && stage?.kind !== 'quizboard';
  // Draw together goes step by step, each with its own clock or none (page 54).
  const drawing = togetherNow(stage); const readSeen = useRef<string | null>(null); if (reading && stage) readSeen.current = stage.id;
  const judging = Boolean(stage && drawing?.phase === 'judge' && stage.minigame?.settings && (stage.minigame.settings as { decides?: string }).decides !== 'drawers');
  const again = stage && drawing ? playAgain(stage, drawing, send) : null; const ticks = stage?.kind === 'quizboard' ? false : drawing ? remaining !== null && drawing.phase !== 'scene' : true;
  // After the answers close a round that had a clock keeps its time box, at 0:00 and greyed (boards HostRoomClosed, …Revealed).
  const clockShown = Boolean(stage?.timerMs && !['info', 'scoreboard', 'answers'].includes(stage.kind) && !drawWaits);
  const pause = () => send(paused ? 'session.resume' : 'session.pause');
  const now = state.runningOrder?.find(row => row.state === 'now');
  const nextRow = state.runningOrder?.find(row => row.state === 'next');
  const scoresShown = Boolean(state.settings.scoresShown);
  // The scores between rounds (decision 14): *Show scores first* next to Next once a round is revealed; while they show, *Back to the round*.
  // A spun wheel stays on every screen until the host closes it (the result stays in the corner).
  const wheelOpen = running && stage && state.view.wheel.spin && !state.view.wheel.spin.closed;
  // A scene's steps (page 37): Skip steps next to Next / Start the round, to the question or after the reveal to the next scene.
  const stepping = onSceneStep(stage);
  // Back one step (owner, 16 Dec 2026): on a step after the reveal (the first goes back to the reveal), or a step before the question past the first.
  const backStep = stepping && stage && running && stage.step && (stage.step.side === 'after' || (stage.step.index ?? 0) > 0)
    ? () => send('stage.stepBack', { stageRunId: stage.id }) : null;
  // Result cards one at a time, the host clicking on (owner, 16 Dec 2026): their own back and forward, not the big Next.
  const cardTotal = stage ? resultCardCount(stage) : 0;
  // ‹ 4 of 9 › (page 40): the arrows go to the next card the room may see, past skipped and hidden ones.
  const cardNav = running && stage?.revealed && stage.resultCards?.mode === 'manual' && cardTotal > 1 && !stage.step
    ? { index: Math.min(cardTotal - 1, stage.resultCards.index), total: cardTotal, back: stepCard(stage, stage.resultCards.index, -1), on: stepCard(stage, stage.resultCards.index, 1, true) } : null;
  const toCard = (index: number | null) => { if (index !== null && stage) send('stage.nextResult', { stageRunId: stage.id, index }); };
  // The round's own tool (page 40): in the Round tab, or on a phone in a sheet under the screen.
  const tool = roundTool(state, stage); const phone = usePhone(760);
  // On the host's phone the text to read out loud is behind More (page 58), not a sheet that pushes the controls down.
  const readOnPhone = phone && tool?.kind === 'read' && stage ? stage : null;
  const roundPanel = <RoundTab state={state} tool={tool} disabled={disabled} send={send} streetFails={streetFails} phone={phone} look={screenStyle} offset={clockOffset} />;
  // The quiz board (page 70): on the host's phone its buttons are the screen.
  const board = boardNow(stage); const boardPhone = Boolean(phone && board && tool?.kind === 'board');
  // The way to the next scene (page 66): while it plays, the one step is Skip.
  const onTheWay = step?.kind === 'skip';
  const secondary = onTheWay ? null : stepping && stage && running && !reading ? { label: translate('scene-step', 'skipSteps'), icon: 'skip-forward' as const, run: () => send('stage.skipSteps', { stageRunId: stage.id }) }
    : skipRoundCard ? { label: t('skipRoundCard'), run: skipRoundCard }
    // A round graphic: the host plays its entrance again on every screen (owner, 16 Dec 2026).
    : running && stage?.status === 'ACTIVE' && stage.roundIntro && stage.roundIntro.style !== 'own' ? { label: translate('scene-presentation', 'playAnimation'), icon: 'rotate-ccw' as const, run: () => send('stage.replayGraphic', { stageRunId: stage.id }) }
    // A minigame draw: *Choose it myself* next to *Draw a game* (board Rm_drawHost).
    : drawPick && step?.kind === 'draw' ? { label: translate('play', 'pickMyself'), run: drawPick }
    // Who buzzed was wrong: next to *Right*.
    : step?.kind === 'judge' && stage && board && judge(stage, board, send, false) ? { label: translate('quiz-board', 'wrong'), run: judge(stage, board, send, false)! }
    : wheelOpen ? { label: t('closeWheel'), run: () => send('wheel.close', { stageRunId: stage.id }) }
    : scoresShown && onScores ? { label: t('backToRound'), run: () => onScores(false) }
    : step?.kind === 'next' && stage?.revealed && onScores ? { label: t('showScoresFirst'), run: () => onScores(true) }
    // A challenge waiting for its clock can still be closed without one.
    : step?.kind === 'clock' && stage ? { label: t('closeWithoutClock'), run: () => send('stage.close', { stageRunId: stage.id }) }
    : step?.kind === 'close' && stage?.input ? { label: t('revealNow'), run: () => { setRevealAfter(stage.id); step.run(); } }
    // The result comes by itself: the host can stop that, and let it go on again (page 63). Reopen answers is in More.
    : step?.kind === 'reveal' && stage?.closing?.revealMs !== undefined ? { label: t(stage.closing.wait ? 'goOn' : 'wait'), run: () => send('stage.hold', { stageRunId: stage.id, hold: !stage.closing?.wait }) }
    : running && stage && state.view.wheel.canSpin ? { label: t(state.view.wheel.spin ? 'spinAgain' : 'spin'), run: () => send('wheel.spin', { stageRunId: stage.id }) } : null;
  const stepKey = step ? { close: 'C', reveal: 'R', next: '→', resume: 'P', explain: 'N', together: 'N', answer: 'S', skip: 'N', board: 'N', judge: '2' }[step.kind as 'close'] : undefined;
  const morePart = moreQuestions(stage);
  // “Next: question 5” (board HostRoomRevealed); its name stays “Next”, the hint under the tools says where it goes.
  const stepLabel = step?.kind === 'next' && morePart ? <span>{step.label}<span aria-hidden="true">{t('nextPartSuffix', { part: morePart })}</span></span> : step?.label;
  const items: MenuItem[] = [
    ...(readOnPhone && longText(gameText, readOnPhone) ? [{ key: 'read', label: t('readTitle'), icon: 'book-open' as const, run: () => setReadOpen(true) }] : []),
    ...(onReopen ? [{ key: 'reopen', label: t('reopen30'), icon: 'undo-2' as const, run: () => onReopen(30_000) }, { key: 'reopen-free', label: t('reopenNoLimit'), icon: 'infinity' as const, run: () => onReopen(null) }] : []),
    ...(skip ? [{ key: 'skip', label: t('skip'), icon: 'skip-forward' as const, run: skip, kbd: 'S' }] : []),
    ...(stage && drawing ? newIdeas(stage, drawing, send) : []),
    ...(running && stage && board ? [{ key: 'end-board', label: translate('quiz-board', 'endBoard'), icon: 'square' as const, run: () => send('stage.close', { stageRunId: stage.id }) }] : []),
    ...(changesTime && remaining !== null && !drawing ? [{ key: 'clear', label: t('removeLimit'), icon: 'timer-off' as const, run: () => onTimer({ kind: 'clear' }) }] : []),
    ...(running && stage && state.view.wheel.canSpin && secondary?.label !== t('spin') && secondary?.label !== t('spinAgain') ? [{ key: 'spin', label: t(state.view.wheel.spin ? 'spinAgain' : 'spin'), icon: 'ferris-wheel' as const, run: () => send('wheel.spin', { stageRunId: stage.id }) }] : []),
    // The last wheel result stays in the corner until the host clears it (unless its scene ends it sooner).
    ...(running && stage && state.view.wheel.current && !wheelOpen ? [{ key: 'wheel-clear', label: t('clearWheelNote'), icon: 'eraser' as const, run: () => send('wheel.clear', { stageRunId: stage.id }) }] : []),
    ...(onScores && !scoresShown ? [{ key: 'scores', label: t('showScoresNow'), icon: 'trophy' as const, run: () => onScores(true) }] : []),
    ...(running ? [{ key: 'break', label: t('callBreak'), icon: 'cigarette' as const, run: onBreak }] : []),
    // Your words for this room (board Rm_words): only when the game can play Hangman or Undercover (owner, 21 Dec 2026).
    ...(offersRoomWords(state) ? [{ key: 'words', label: translate('room-words', 'more'), icon: 'type' as const, run: () => setWordsOpen(true) }] : []),
    ...(onLobby ? [{ key: 'lobby', label: t('backToLobby'), icon: 'log-in' as const, run: () => setAskLobby(true), separated: true }] : []),
    // On a phone the edge tab would lie over the round: Feedback is here instead.
    { key: 'feedback', label: t('feedback'), icon: 'flag' as const, run: openFeedback, separated: !onLobby },
  ];

  // Keys while hosting (DESIGN.md §5): P pause, C close, R reveal, → next, N start now, S skip, T set the time, + add time.
  const cardBack = cardNav && cardNav.back !== null ? () => toCard(cardNav.back) : null;
  const verdict = (number: number) => running && stage && drawing ? judgeKey(stage, drawing, send, number) : running && stage && board && number < 3 ? judge(stage, board, send, number === 2) : null;
  const keys = useRef({ pause, step, skip, verdict, timed: changesTime, cardBack, add: () => onTimer({ kind: 'add', ms: state.settings.quickTimeSeconds * 1000 }), disabled });
  keys.current = { pause, step, skip, verdict, timed: changesTime, cardBack, add: () => onTimer({ kind: 'add', ms: state.settings.quickTimeSeconds * 1000 }), disabled };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]')) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const k = keys.current; if (k.disabled) return;
      const key = event.key.toLowerCase();
      const go = (run: (() => void) | null | undefined) => { if (run) { event.preventDefault(); run(); } };
      if (key === 'p' && (running || paused)) go(k.pause);
      else if (key === 'c' && k.step?.kind === 'close') go(k.step.run);
      else if (key === 'r' && k.step?.kind === 'reveal') go(k.step.run);
      else if ((key === 'arrowright' || key === 'n') && k.step?.kind === 'next') go(k.step.run);
      else if ((key === 'arrowright' || key === 'n') && k.step?.kind === 'skip') { if (event.repeat) event.preventDefault(); else go(k.step.run); } // Next held down a little long is not Skip.
      else if (key === 'n' && k.step?.kind === 'explain') go(k.step.run);
      else if ((key === 'arrowright' || key === 'n') && (k.step?.kind === 'together' || k.step?.kind === 'board')) go(k.step.run);
      // Is it right? 1 Not it, 2 Close, 3 Got it; then S shows the answer (page 54).
      else if (/^[123]$/.test(key) && k.verdict(Number(key))) go(k.verdict(Number(key)));
      else if ((key === 's' || key === 'arrowright') && k.step?.kind === 'answer') { if (!k.step.blocked) go(k.step.run); }
      // ← the card before, while the host shows result cards one by one (page 40); → is the big button (Next photo).
      else if (key === 'arrowleft' && k.cardBack) go(k.cardBack);
      else if (key === 's' && k.skip) go(k.skip);
      else if (key === 't' && k.timed) go(() => setTimeSignal(Date.now()));
      else if ((key === '+' || key === '=') && k.timed && remaining !== null) go(k.add);
    };
    document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey);
  }, [running, paused, remaining]);

  const heading = onTheWay ? translate('next-scene', 'onTheWay') : stage && drawing && running && !state.break.active && !state.settings.scoresShown ? togetherHeading(stage, drawing) : stage && board && running && !state.break.active && !state.settings.scoresShown ? boardHeading(state, stage, board) : headingFor(state, stage, t);
  const kicker = onTheWay ? translate('next-scene', 'title') : stage ? [now ? rowName(now, t) : state.view.title, stage.part ? t('partOf', { part: stage.part.index, count: stage.part.count }).toLowerCase() : null, drawing ? togetherKicker(drawing) : null].filter(Boolean).join(' · ') : state.view.title;
  const hint = (stage && state.view.status !== 'PAUSED' ? stepHint(stage, (key, values) => translate('scene-step', key, values)) : null)
    // Result cards one by one (board HT_tools · Photos): how to move through them, and when a judged round's points show.
    ?? (cardNav && stage && state.view.status !== 'PAUSED' ? translate('round-tools', stage.challenge && stage.kind === 'collect' ? 'hintCardsPoints' : 'hintCards', { things: translate('round-tools', cardsWord(stage)).toLowerCase() }) : null)
    ?? (stage && drawing && running ? togetherHint(stage, drawing) : null) ?? hintFor(state, stage, step, nextRow ? rowName(nextRow, t) : null, t);
  // “Connected · playing”, “Paused” (board HostRoomLobby), “Slow connection · retrying” (board HostRoomRetry).
  const connText = !connection.ok ? t('offline') : connection.slow || unconfirmed ? t('slow') : paused ? t('paused') : `${t('connected')} · ${t(status === 'FINISHED' ? 'finished' : 'playing')}`;
  const connTone = !connection.ok || connection.slow || unconfirmed ? 'warn' : 'ok';
  // The big button keeps its action while the server has not confirmed it (board HostRoomRetry): it says so.
  const waiting = Boolean(step && unconfirmed && STEP_COMMAND[step.kind] === unconfirmed);
  const busy = stage && drawing ? togetherBusy(drawing) : null;
  const nextCard = onTheWay && state.view.nextScene ? <ComingIn state={state} view={state.view.nextScene} offset={clockOffset} lookStyle={screenStyle} /> : state.nextUp && (running || paused) ? <NextUpCard state={state} up={state.nextUp} disabled={disabled} onAnother={() => stage && send('nextScene.another', { stageRunId: stage.id })} lookStyle={screenStyle} /> : null;
  const answered = busy ? <div className="hr-answered"><strong>{busy.text}</strong><span className="hr-grow" /><Waiting players={state.players.filter(player => busy.ids.includes(player.id))} text={names => translate('draw-together', 'host.stillBusy', { names })} /></div>
    : stage ? <Answered state={state} stage={stage} /> : null;
  const primaryButton = step && <button type="button" className={`hr-primary${waiting ? ' is-unconfirmed' : ''}`} disabled={disabled || step.blocked} aria-busy={waiting || undefined} onClick={step.run}>
    {waiting ? <><Icon name="loader-circle" size={16} className="ui-spinner" />{t('notConfirmed')}</> : <>{stepLabel}{stepKey && <kbd aria-hidden="true">{stepKey}</kbd>}</>}</button>;
  const tools = <div className="hr-tools" role="toolbar" aria-label={t('moreTools')}>
    {(timed || clockShown) && ticks && !onTheWay && !(nextCard && !timed) && <TimeBox remaining={timed ? remaining : 0} quickSeconds={state.settings.quickTimeSeconds} canChange={changesTime && running} disabled={disabled} onTimer={onTimer} openSignal={timeSignal} />}
    {again && running && <button type="button" className="hr-button" disabled={disabled} onClick={again}><Icon name="play" size={15} />{translate('draw-together', 'host.playAgain')}</button>}
    <MoreMenu items={items} head={changesTime && remaining !== null ? <>
      <span className="hr-pop-title">{t('roundTools')}</span><span className="hr-menu-label">{t('timeLeft')}</span>
      <span className="hr-time-chips">{[['+10 s', { kind: 'add', ms: 10_000 }], ['+30 s', { kind: 'add', ms: 30_000 }], ['+1 min', { kind: 'add', ms: 60_000 }], ['0:30', { kind: 'set', ms: 30_000 }]].map(([text, change]) =>
        <button key={text as string} type="button" disabled={disabled} onClick={() => onTimer(change as TimerChange)}>{text as string}</button>)}</span></> : undefined} />
    {cardNav && <div className="hr-cards" role="group" aria-label={translate('roundControls', 'cardNumber', { current: cardNav.index + 1, total: cardNav.total })}>
      <button type="button" className="hr-icon-button" disabled={disabled || cardNav.back === null} aria-label={translate('roundControls', 'prevCard')} title={translate('roundControls', 'prevCard')}
        onClick={() => toCard(cardNav.back)}><Icon name="chevron-left" size={18} /></button>
      <span className="hr-cards-count">{translate('roundControls', 'cardNumber', { current: cardNav.index + 1, total: cardNav.total })}</span>
      <button type="button" className="hr-icon-button" disabled={disabled || cardNav.on === null} aria-label={translate('roundControls', 'nextCard')} title={translate('roundControls', 'nextCard')}
        onClick={() => toCard(cardNav.on)}><Icon name="chevron-right" size={18} /></button></div>}
    <span className="hr-grow" />
    {backStep && !onTheWay && <button type="button" className="hr-button hr-secondary is-step-back" disabled={disabled} onClick={backStep}><Icon name="chevron-left" size={16} />{translate('scene-step', 'stepBack')}</button>}
    {secondary && <button type="button" className={`hr-button hr-secondary${step?.kind === 'draw' ? ' is-draw-pick' : ''}${stepping ? ' is-step-skip' : ''}`} disabled={disabled} onClick={secondary.run}>{'icon' in secondary && <Icon name={secondary.icon} size={16} />}{secondary.label}</button>}
    {primaryButton}
  </div>;

  return <main ref={rootRef} className={`hr ${judging && running ? 'is-judging ' : ''}${boardPhone ? 'is-quiz-board ' : ''}${className}`} style={style}>
    {judging && running && phone && stage && drawing && <header className="dth-phone-head"><span><b>{translate('draw-together', 'host.isRight')}</b><small>{togetherKicker(drawing)} · {translate('draw-together', 'ofTotal', { count: drawing.show + 1, total: drawing.shows })}</small></span>
      <button type="button" disabled={disabled} onClick={again ?? undefined}><Icon name="play" size={15} />{translate('draw-together', 'host.playAgain')}</button></header>}
    <HostBar state={state} menu={menu} stateText={connText} tone={connTone} code={{ title: t('shareInvite'), run: onInvite }} onSettings={onSettings} onScreen={onInvite} connection={connectionMenu}>
      {(running || paused) && <button type="button" className="hr-button hr-pause" disabled={disabled} onClick={pause}><Icon name={paused ? 'play' : 'pause'} size={13} /><span className="hr-desk-only">{t(paused ? 'resume' : 'pause')}</span><kbd aria-hidden="true">P</kbd></button>}
    </HostBar>
    <div className="hr-body">
      <RunningOrder rows={state.runningOrder ?? []} onLobby={onLobby ? () => setAskLobby(true) : undefined}
        jump={state.benchQuestions?.length ? { questions: state.benchQuestions, current: stage ? { nodeKey: stage.nodeKey, stageKey: stage.stageKey } : null, disabled,
          go: question => send('stage.jump', { nodeKey: question.nodeKey, stageKey: question.stageKey }) } : undefined} />
      <div className="hr-main">
        {boardPhone && roundPanel}
        <div className="hr-main-head">
          <span className="hr-main-title"><span className="hr-kicker">{kicker}</span><h1 className="hr-heading">{heading}</h1></span>
          <span className="hr-same"><Icon name="monitor" size={14} />{t('sameScreen')}</span>
        </div>
        <ScreenFrame className={screenClass} style={screenStyle}>{screen}</ScreenFrame>
        {/* The host's phone (board HT_tools · Phone): the round's tool in a sheet under the small screen. */}
        {phone && tool && !readOnPhone && !boardPhone && <div className="hr-round-sheet">{roundPanel}</div>}
        {/* A scene with steps keeps its roadmap the whole scene (owner, 15 Dec 2026: it went away after Next), small next to who answered. */}
        {/* Which scene comes and how (page 66), in the place of who answered: that is over. */}
        {nextCard}
        {onTheWay || (nextCard && !stepping) ? stage && !onTheWay && hasSceneSteps(stage) && <HostStepList stage={stage} compact /> : stage && reading ? <>{hasSceneSteps(stage) && <HostStepList stage={stage} compact roomy />}<Reading state={state} stage={stage} /></>
          : stage && drawing ? <><TogetherSteps view={drawing} read={readSeen.current === stage.id} />{answered}</>
          : stage && (stepping || (stage.kind === 'teams' && stage.teams)) ? <HostStepList stage={stage} /> : <>{stage && hasSceneSteps(stage) && <HostStepList stage={stage} compact />}{answered}</>}
        {stage && running && hasGeoSteps(stage) && <GeoHostSteps stage={stage} disabled={disabled} onAction={action => send('stage.geoReveal', { stageRunId: stage.id, action })} />}
        {state.view.status === 'FINISHED' && <AwardControls state={state} clockOffset={clockOffset} onSaved={onSaved} onError={onError} />}
        {/* Once the game is over: everything players made, to look at and download (opens in its own tab, so the room stays). */}
        {state.view.status === 'FINISHED' && <div className="hr-awards hr-gallery"><Icon name="gallery-horizontal-end" size={18} /><span className="hr-grow">{t('galleryLine')}</span>
          <a className="hr-button" href={`/?gallery=${state.view.sessionId}`} target="_blank" rel="noopener">{t('openGallery')}<Icon name="external-link" size={14} /></a></div>}
        <div className="hr-desk-tools">{tools}<p className="hr-hint">{hint}</p></div>
        {stage?.hostNotes && <details className="hr-notes" key={stage.id} open><summary>{t('notes')}<Icon name="chevron-down" size={14} /></summary><p tabIndex={0}>{stage.hostNotes}</p></details>}
        {panels}
        {readOpen && readOnPhone && <Dialog title={t('readTitle')} surface="phone" onClose={() => setReadOpen(false)}><ReadTool state={state} stage={readOnPhone} titled={false} /></Dialog>}
        {wordsOpen && <RoomWordsDialog state={state} sessionId={state.view.sessionId} onClose={() => setWordsOpen(false)} />}
      </div>
      <HostTabs state={state} disabled={disabled} send={send} onError={onError} onSaved={onSaved} music={music} onAllSettings={onSettings} top={requests}
        round={phone ? undefined : { tool, panel: roundPanel }} />
    </div>
    <div className="hr-dock">{tools}</div>
    <div className="hr-toasts">{toasts}</div>
    {askLobby && onLobby && <div className="hr-scrim" onPointerDown={event => { if (event.target === event.currentTarget) setAskLobby(false); }}>
      <div className="hr-confirm" role="alertdialog" aria-modal="true" aria-labelledby="hr-lobby-title" aria-describedby="hr-lobby-text" onKeyDown={event => { if (event.key === 'Escape') setAskLobby(false); }}>
        <h2 id="hr-lobby-title">{t('lobbyTitle')}</h2><p id="hr-lobby-text">{t('lobbyText')}</p>
        <div className="hr-confirm-actions"><button type="button" className="hr-ghost" autoFocus onClick={() => setAskLobby(false)}>{t('keepPlaying')}</button>
          <button type="button" className="hr-ink" onClick={() => { setAskLobby(false); onLobby(); }}>{t('yesLobby')}</button></div>
      </div>
    </div>}
  </main>;
}

/** Who is ready while the players read How it works (board IntroHost): the count, and the ones still reading. */
function Reading({ state, stage }: { state: RoomSnapshot; stage: Stage }) {
  const t = useTexts('host-room'); const { count, total, reading } = readyList(state, stage);
  if (stage.explain?.screenOnly || !total) return null;
  return <div className="hr-answered"><strong>{t('readyBar', { count, total })}</strong><span className="hr-grow" /><Waiting players={reading} text={names => t('stillReading', { names })} /></div>;
}

/** The players a round still waits for, as dashed chips; in words on a phone. */
function Waiting({ players, text }: { players: RoomSnapshot['players']; text: (names: string) => string }) {
  const t = useTexts('host-room'); if (!players.length) return null;
  return <span className="hr-waiting" aria-label={text(players.map(player => player.displayName).join(', '))}>
    {players.slice(0, 4).map(player => <span key={player.id} className="hr-chip"><Avatar look={player.look} size={18} />{player.displayName}{!player.connected && <em>{t('offlineTag')}</em>}</span>)}
    {players.length > 4 && <span className="hr-chip">+{players.length - 4}</span>}
    <span className="hr-waiting-short">{text(players.slice(0, 2).map(player => player.displayName).join(', ') + (players.length > 2 ? ` +${players.length - 2}` : ''))}</span>
  </span>;
}

/** Who answered (board HostRoom): their faces, the count, and the ones still to answer as dashed chips (only when everyone may answer). */
function Answered({ state, stage }: { state: RoomSnapshot; stage: Stage }) {
  const t = useTexts('host-room');
  if (!['collect', 'vote', 'minigame'].includes(stage.kind) || stage.eligibleCount === 0 || stage.teams?.forming || stage.explain || (stage.minigameDraw && !stage.minigameDraw.drawn)) return null;
  // Only captains answer in a captain round: count teams, and list the captains still to answer.
  const captainTeams = captainRound(stage) ? stage.teams!.teams.filter(team => team.captainId) : null;
  const captains = captainTeams && state.players.filter(player => captainTeams.some(team => team.captainId === player.id));
  const ids = new Set(captainTeams ? captainTeams.filter(team => team.teamId && stage.answeredTeamIds?.includes(team.teamId)).map(team => team.captainId!) : stage.answeredIds ?? []);
  const faces = state.players.filter(player => ids.has(player.id));
  const everyone = captains !== null || (stage.eligibleCount === state.players.length && stage.answeredIds);
  const waiting = everyone ? (captains ?? state.players).filter(player => !ids.has(player.id)) : [];
  const count = captains ? faces.length : stage.submittedCount;
  const total = captains ? stage.teams!.teams.length : stage.eligibleCount;
  const done = stage.status !== 'ACTIVE' || stage.revealed;
  return <div className="hr-answered">
    {faces.length > 0 && <span className="hr-faces" aria-hidden="true">{faces.slice(0, 7).map(player => <Avatar key={player.id} look={player.look} size={28} />)}</span>}
    <strong>{t(stage.kind === 'vote' ? 'voted' : 'answered', { count, total })}</strong>
    <span className="hr-grow" />
    <Waiting players={waiting} text={names => t(done ? 'didntAnswer' : 'waiting', { names })} />
  </div>;
}

/** The command each kind of next step sends, to tell which button an unconfirmed action belongs to. */
const STEP_COMMAND: Record<HostStep['kind'], string> = { start: 'session.start', resume: 'session.resume', teams: 'teams.confirm', naming: 'teams.step', explain: 'stage.explained', clock: 'stage.timer', close: 'stage.close', draw: 'stage.close', reveal: 'stage.reveal', announce: 'stage.reveal', next: 'stage.advance', together: 'together.act', board: 'quizBoard.open', judge: 'quizBoard.judge', answer: 'together.act', skip: 'nextScene.skip' };

type T = Translate<TextKeyOf<'host-room'>>;
/** What is happening now, in a few words, over the screen. */
function headingFor(state: RoomSnapshot, stage: Stage | null | undefined, t: T): string {
  if (state.view.status === 'FINISHED') return t('hFinished');
  if (state.break.active) return t('hBreak');
  if (state.settings.scoresShown) return t('hScores');
  // Paused, the heading still says what the round is at (board HostRoomLobby); the bar says Paused.
  if (!stage) return t(state.view.status === 'PAUSED' ? 'hPaused' : 'hShowing');
  if (stage.teams?.forming) return t('hTeams');
  if (stage.explain) return t('hExplain');
  if (stage.revealed) return t(stage.kind === 'collect' && stage.input?.kind === 'choice' ? 'hRevealed' : 'hResults');
  if (stage.kind === 'scoreboard') return t('hScores');
  if (stage.kind === 'answers') return t('hAnswers');
  if (stage.kind === 'info' || stage.kind === 'teams') return t('hShowing');
  if (stage.status === 'CLOSED') return t(stage.kind === 'duel' ? 'hDuel' : 'hClosed');
  if (stage.kind === 'vote') return t('hVoting');
  if (stage.kind === 'route') return t('hRoute');
  if (stage.kind === 'minigame') return t('hMinigame');
  if (stage.kind === 'duel') return t('hDuel');
  if (stage.kind === 'challenge') return t('hChallenge');
  return t(stage.eligibleCount > 0 && stage.submittedCount >= stage.eligibleCount ? 'hAllIn' : 'hAnswering');
}

/** The quiet line under the tools: what the next step does, or what happens by itself. */
function hintFor(state: RoomSnapshot, stage: Stage | null | undefined, step: HostStep | null, next: string | null, t: T): string {
  if (state.view.status === 'PAUSED') return t('hintPaused');
  if (!stage) return '';
  if (step?.kind === 'close') return state.settings.autoClose ? t('hintAuto', { seconds: state.settings.autoCloseSeconds }) : stage.deadlineAt || stage.pausedRemainingMs != null ? t('hintTimer') : t('hintOpen');
  if (step?.kind === 'reveal') return t('hintClosed');
  if (step?.kind === 'next' && stage.kind === 'whowrote' && stage.whoWrote && stage.whoWrote.index + 1 < stage.whoWrote.total) return t('hintNextCard', { number: stage.whoWrote.index + 2, total: stage.whoWrote.total });
  if (step?.kind === 'next' && stage.kind === 'mostlikely' && stage.mostLikely && stage.mostLikely.index + 1 < stage.mostLikely.total) return t('hintNextCard', { number: stage.mostLikely.index + 2, total: stage.mostLikely.total });
  if (step?.kind === 'next' && stage.kind === 'aboutplayer' && stage.aboutPlayer && stage.aboutPlayer.index + 1 < stage.aboutPlayer.total) return t('hintNextCard', { number: stage.aboutPlayer.index + 2, total: stage.aboutPlayer.total });
  if (step?.kind === 'next' && stage.roundIntro?.auto && (stage.deadlineAt || stage.pausedRemainingMs != null)) return t('hintRoundMovesOn');
  if (step?.kind === 'next') return moreQuestions(stage) ? t('hintNextPart', { part: moreQuestions(stage)! })
    : stage.kind === 'info' || stage.kind === 'scoreboard' || stage.kind === 'answers' ? t('hintShow') : next ? t('hintNext', { name: next }) : t('hintEnd');
  return '';
}

/** The number of the next question when this round is one of a scene's questions and another follows, else null. */
function moreQuestions(stage: Stage | null | undefined): number | null {
  return stage?.kind === 'collect' && stage.part && stage.part.index < stage.part.count ? stage.part.index + 1 : null;
}
