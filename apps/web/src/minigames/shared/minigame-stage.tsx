import { createContext, useCallback, useContext, useRef, type ReactNode } from 'react';
import type { z } from 'zod';
import { MinigameDone } from './frame/phone-frame.js';
import { ClockDone } from '../stop-clock/clock-result.js';
import { MinigameRace } from './frame/screen-frame.js';
import { MinigameTeamRace, teamScored } from './frame/team-frame.js';
import { translate as kitText } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import type { GeoPoint, HotWord, Stroke } from '@party/contracts';
import type { LiveStrokes } from '../../drawing/live-strokes.js';
import { answerIsIn, TAP_PLAYS, clapBeats, defaultLook, isStepMinigame, MinigameValueSchema, ROULETTE_BET_FLOOR, rouletteBetLimit, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { translate, useTexts } from '../../i18n/texts.js';
import { minigameResult, tenths } from './result-label.js';
import { useText } from '../../presentation/look.js';
import { howToPlay } from './how-to-play.js';
import { Avatar } from '../../players/avatar.js';
import { formatPoints } from '../../room/results.js';
import type { Result } from './countdown.js';
import { RelayDrawing } from '../relay-drawing/relay-drawing.js';
import { UndercoverTable, type UndercoverAct } from '../undercover/undercover.js';
import { TogetherPhone, type TogetherAct } from '../draw-together/phone.js';
import { TogetherScreen } from '../draw-together/screen.js';
import type { TogetherLive } from '../draw-together/live-lines.js';
import { StepPhone, StepScreen, type SendMove } from './steps/step-game.js';
import { useServerNow } from './clock.js';
import { ClapCue } from '../clap-beat/clap-beat.js';
import { TimedMinigame } from './timed-minigame.js';
import { CutTarget } from '../cut-the-line/cut-line.js';
import { CutResult } from '../cut-the-line/cut-result.js';
import { AngleComparison, AngleTarget } from '../match-the-angle/match-angle.js';
import { GraphChart } from '../draw-the-graph/graph-chart.js';
import { DotBoard } from '../count-the-dots/count-dots.js';
import { betSummary } from '../red-or-black-roulette/roulette.js';
import { GeoPhone } from '../where-in-the-world/phone.js';
import { GeoPlayPhone } from '../where-in-the-world/phone-modes.js';
import { GeoPlayScreen } from '../where-in-the-world/screen-modes.js';
import { GeoScreenGuessing } from '../where-in-the-world/screen.js';
import type { StreetLook } from '../where-in-the-world/street-look.js';
import './minigames.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Minigame = NonNullable<Stage['minigame']>;
/** Live signals from the room connection (see use-room.ts). */
export interface MinigameLive { strokes: LiveStrokes; sendStroke: (message: { stageRunId: string; turn: number; strokeId: number; stroke: Stroke | null; count: number }) => void; go: { stageRunId: string; goAt: string } | null; progress: { stageRunId: string; counts: { playerId: string; count: number }[] } | null; sendTaps: (stageRunId: string, count: number) => void;
  /** Where in the world? in teams: teammates pointing at spots, and pointing yourself (page 48, board 08). */
  points?: { stageRunId: string; playerId: string; at: GeoPoint; until: number }[]; sendPoint?: (stageRunId: string, at: GeoPoint) => void;
  /** Whether this phone is connected (a map pin locked in without a connection waits on the phone, board 12). */
  connected?: boolean;
  /** Street view (page 45): where the host looks, and the phones that could not load the street (the host's). */
  look?: StreetLook | null; sendLook?: (look: StreetLook) => void; streetFails?: { stageRunId: string; playerIds: string[] } | null; sendStreetFail?: (stageRunId: string) => void;
  /** Hot & cold (page 44): everyone's last tap (screens), and a tap answered with how warm it is (phones). */
  /** Draw together: the team's lines while they are drawn. */
  together?: TogetherLive;
  probes?: { stageRunId: string; taps: Record<string, { n: number; found: boolean; at?: GeoPoint }> } | null; sendProbe?: (stageRunId: string, at: GeoPoint) => Promise<{ word: HotWord; km?: number } | null> }

/**
 * A running minigame. Phones get the controls (or their own result once sent);
 * the shared screen and host see how to play, the countdown and GO.
 */
export function MinigameStage({ state, stage, offset, canPlay, disabled, onResult, live, onPart, onMove, onUndercover, onTogether, remaining = null, framed = false }: { state: RoomSnapshot; stage: Stage; offset: number; canPlay: boolean; disabled: boolean; onResult: (result: Result) => void; live: MinigameLive; onPart: (turn: number, assetId: string) => void ; onMove: SendMove; onUndercover: UndercoverAct; onTogether?: TogetherAct; /** The time left in the round's step. */ remaining?: number | null;
  /** In the game kit's frame (room screens): the frame shows the name, How to play, 3-2-1 and Paused; Done is the kit's. */ framed?: boolean }) {
  const t = useText(); const minigame = stage.minigame!;
  const c = useTexts('controls');
  const graphText = useTexts('draw-the-graph');
  const rouletteText = useTexts('roulette');
  const sent = state.view.ownSubmission ? MinigameValueSchema.safeParse(state.view.ownSubmission.value) : null;
  // Brick Rally stopped by the clock: the field stays on the phone while the round is open (the host may add time).
  const own = minigame.game === 'brick-rally' && stage.status === 'ACTIVE' && sent?.success && !answerIsIn(sent.data) ? null : sent;
  const unfinished = (value: z.infer<typeof MinigameValueSchema>) => value.bricks ? translate('brick-rally', 'remaining', { count: value.bricks.left }) : t('minigame.tooSoon');
  // Stable callbacks: the controllers redraw every frame, and their timers must not restart each time.
  const latest = useRef({ onResult, live }); latest.current = { onResult, live };
  const send = useCallback((result: Result) => latest.current.onResult(result), []);
  const sendTaps = useCallback((count: number) => latest.current.live.sendTaps(stage.id, count), [stage.id]);
  // GO from the snapshot, or sooner from the live announcement of this run.
  const goAt = minigame.goAt ?? (live.go && live.go.stageRunId === stage.id && minigame.startsAt && Date.parse(live.go.goAt) >= Date.parse(minigame.startsAt) ? live.go.goAt : null);
  if (stage.revealed) return null;
  // The kit's Done: “Done! 142 taps” for a game whose result reads as one line; the game's own picture stays under it.
  const framedResult = (value: z.infer<typeof MinigameValueSchema>) => value.early ? unfinished(value)
    // Where in the world?: the phone does not know its distance before the reveal (its value is a stand-in 0), so plain “Done!”.
    : ['count-the-dots', 'cut-the-line', 'match-the-angle', 'draw-the-graph', 'where-in-the-world'].includes(minigame.game) || value.bets ? null
    : minigame.game === 'tap-race' ? kitText('minigame-kit', 'tapsN', { count: value.value }) : minigameResult(minigame.game, value.value, minigame.settings as MinigameSettings, false, value);
  // Stop the clock (page 53, 11): your time big, the target in a chip under it, instead of the tick and “Done!”.
  const framedHero = (value: z.infer<typeof MinigameValueSchema>) => minigame.game === 'stop-clock' && value.value != null
    ? <ClockDone elapsed={value.value} target={(minigame.settings as MinigameSettings<'stop-clock'>).targetMs} /> : undefined;
  if (stage.status === 'CLOSED' && state.role === 'player') {
    // Heads or Tails can wait for the host to flip: say so, instead of a plain "locked".
    const waitsForFlip = minigame.game === 'heads-or-tails' && (minigame.settings as MinigameSettings<'heads-or-tails'>).flip === 'host';
    // In the kit's frame: Done with what this phone did, or "Time's up" when it did nothing (board MgPhoneWait).
    if (framed && !waitsForFlip && !isStepMinigame(minigame.game) && minigame.game !== 'relay-drawing' && minigame.game !== 'undercover')
      return <MinigameDone state={state} stage={stage} result={own?.success ? framedResult(own.data) : null} hero={own?.success ? framedHero(own.data) : undefined} />;
    // A step game's Done shows the side's own board (the cards, the door, the word) under it.
    if (framed && isStepMinigame(minigame.game)) return <StepPhone state={state} stage={stage} offset={offset} canPlay={canPlay} disabled framed onMove={onMove} />;
    return <p className="mg-paused" role="status">{waitsForFlip ? translate('coin', 'waitFlip') : t('progress.locked')}</p>;
  }
  const settings = minigame.settings as MinigameSettings;
  // Draw together: its own screens, step by step (page 54).
  if (minigame.game === 'draw-together') { if (!minigame.together) return null;
    if (state.view.status === 'PAUSED') return <p className="mg-paused" role="status">{t('phase.paused')}</p>;
    return state.role === 'player' && live.together ? <TogetherPhone state={state} stage={stage} view={minigame.together} offset={offset} remaining={remaining} disabled={disabled} act={(action, extra) => onTogether?.(action, extra)} live={live.together} />
      : <TogetherScreen state={state} stage={stage} view={minigame.together} offset={offset} remaining={remaining} />; }
  if (minigame.game === 'relay-drawing') return state.view.status === 'PAUSED' ? <p className="mg-paused" role="status">{t('phase.paused')}</p>
    : <RelayDrawing state={state} stage={stage} offset={offset} canPlay={canPlay} disabled={disabled} onVote={(teamId, value = 0) => send({ value, teamId })} onPart={onPart} live={live} />;
  // Undercover / Mr. White: one table for everyone, each phone with its own secret word.
  if (minigame.game === 'undercover') return state.view.status === 'PAUSED' ? <p className="mg-paused" role="status">{t('phase.paused')}</p>
    : <UndercoverTable state={state} stage={stage} offset={offset} disabled={disabled} onAct={onUndercover} />;
  // A step game (Drive the bus, Lucky doors, Left or right…): the shared step frame with the game's own drawing.
  if (isStepMinigame(minigame.game)) return state.role === 'player' ? <StepPhone state={state} stage={stage} offset={offset} canPlay={canPlay} disabled={disabled} onMove={onMove} framed={framed} />
    : <StepScreen state={state} stage={stage} offset={offset} />;
  // Heads or Tails: a guess can change until the guesses close, so the coins stay with the pick marked.
  const changeable = minigame.game === 'heads-or-tails' && stage.status === 'ACTIVE';
  // Where in the world?: the map stays, locked in or not (Move my pin until time is up); the screen shows who is in, never the pins.
  if (minigame.game === 'where-in-the-world') return state.role === 'player'
    ? (state.view.status === 'PAUSED' ? <p className="mg-paused" role="status">{t('phase.paused')}</p> : (TAP_PLAYS as readonly (string | undefined)[]).includes((settings as { play?: string }).play)
      ? <GeoPlayPhone state={state} stage={stage} offset={offset} disabled={disabled} canPlay={canPlay && Boolean(minigame.startsAt)} onResult={send} live={live} />
      : <GeoPhone state={state} stage={stage} offset={offset} disabled={disabled} canPlay={canPlay && Boolean(minigame.startsAt)} onResult={send} live={live} />)
    : (settings as { play?: string }).play && (settings as { play?: string }).play !== 'pin' ? <GeoPlayScreen state={state} stage={stage} live={live} />
    : <GeoScreenGuessing state={state} stage={stage} offset={offset} live={live} />;
  if (state.role === 'player' && framed && own?.success && !changeable) {
    // The kit's Done: “Done! 142 taps” for a game whose result reads as one line; the game's own picture stays under it.
    return <FramedContext.Provider value={{ state, stage, result: framedResult(own.data), hero: framedHero(own.data) }}>{side()}</FramedContext.Provider>;
  }
  return side();
  // What the phone or screen shows while playing (a plain function, so the controllers keep their state between redraws).
  function side() {
  if (state.role === 'player') {
    // Locked in, waiting for the results: what this phone sent, and one ✓ line. Distances stay for the reveal.
    if (own?.success && minigame.game === 'count-the-dots') {
      const [before, after] = c('dotSaved', { guess: '{guess}' }).split('{guess}');
      return <MinigameWaiting note={<>{before}<strong>{own.data.value}</strong>{after}</>} />;
    }
    if (own?.success && minigame.game === 'cut-the-line' && minigame.cutTarget !== undefined) return <MinigameWaiting note={t('minigame.played')}>
      <CutResult target={minigame.cutTarget} cut={own.data.cut ?? own.data.value} locked />
    </MinigameWaiting>;
    if (own?.success && minigame.game === 'match-the-angle' && minigame.angleTarget !== undefined && own.data.angle !== undefined) return <MinigameWaiting note={t('minigame.played')}>
      <AngleComparison target={minigame.angleTarget} guess={own.data.angle} /><p className="mg-big">{tenths(own.data.angle)}°</p>
    </MinigameWaiting>;
    if (own?.success && minigame.graph) return <MinigameWaiting note={graphText('saved')}>
      <GraphChart chart={minigame.graph.chart} portrait
        traces={own.data.graphLine ? [{ id: 'own', line: own.data.graphLine, hue: minigame.graph.hue ?? 210 }] : []} />
    </MinigameWaiting>;
    if (own?.success && own.data.bets) return <MinigameWaiting note={rouletteText('locked')}><p className="mg-big">{betSummary(own.data.bets)}</p></MinigameWaiting>;
    if (own?.success && !changeable) return <MinigameWaiting note={t('minigame.played')} className={own.data.early ? 'reaction-early' : undefined}>
      <p className="mg-big">{own.data.early ? unfinished(own.data) : minigameResult(minigame.game, own.data.value, settings, false, own.data)}</p>
    </MinigameWaiting>;
    if (state.view.status === 'PAUSED') return <p className="mg-paused" role="status">{t('phase.paused')}</p>;
    if (!canPlay || !minigame.startsAt) return <p className="wait-note">{howToPlay(t, minigame)}</p>;
    // Roulette stakes: the score this phone can see, or the round's minimum stake when that is higher (the server checks the same).
    const score = Number(BigInt(state.view.standings.find(row => row.playerId === state.selfPlayerId)?.amountMilli ?? '0') / 1000n);
    const rouletteLimit = minigame.game === 'red-or-black-roulette' ? rouletteBetLimit(score, (settings as MinigameSettings<'red-or-black-roulette'>).betFloor ?? ROULETTE_BET_FLOOR) : undefined;
    // Tap race: this phone's place right now, from the counts the server sends for the race bars.
    const counts = live.progress?.stageRunId === stage.id ? live.progress.counts : [];
    const mine = counts.find(entry => entry.playerId === state.selfPlayerId)?.count;
    const place = minigame.game === 'tap-race' && mine !== undefined && mine > 0 ? 1 + counts.filter(entry => entry.count > mine).length : undefined;
    // Board Mg_tap: the player just ahead, this player and the one just behind (or the two behind the leader), as bars.
    const ranked = [...counts].sort((a, b) => b.count - a.count); const at = ranked.findIndex(entry => entry.playerId === state.selfPlayerId);
    const rivals = place === undefined || at < 0 ? undefined : (at === 0 ? ranked.slice(0, 3) : ranked.slice(at - 1, at + 2))
      .map(entry => ({ name: nameOf(state, entry.playerId), count: entry.count, me: entry.playerId === state.selfPlayerId }));
    return <>
      <TimedMinigame key={stage.id} place={place} rivals={rivals} rouletteLimit={rouletteLimit} game={minigame.game} settings={settings} startsAt={minigame.startsAt} deadlineAt={stage.deadlineAt} goAt={goAt} cutTarget={minigame.cutTarget} angleTarget={minigame.angleTarget}
        graph={minigame.graph} dots={minigame.dots} coinPick={changeable && own?.success ? own.data.value : undefined} offset={offset} disabled={disabled} onResult={send} onTaps={sendTaps} />
    </>;
  }
  return <ScreenView state={state} minigame={{ ...minigame, goAt }} offset={offset} progress={live.progress?.stageRunId === stage.id ? live.progress.counts : []} framed={framed} />;
  }
}

/** The TV: name, how to play, the countdown and (in a reaction duel) the GO everyone waits for. */
function ScreenView({ state, minigame, offset, progress, framed }: { state: RoomSnapshot; minigame: Minigame; offset: number; progress: { playerId: string; count: number }[]; framed: boolean }) {
  const t = useText(); const c = useTexts('controls'); const name = useTexts('editor-catalog'); const now = useServerNow(offset, Boolean(minigame.startsAt));
  const left = minigame.startsAt ? Date.parse(minigame.startsAt) - now : null;
  const go = minigame.goAt ? now >= Date.parse(minigame.goAt) : false;
  const paused = state.view.status === 'PAUSED';
  const title = name(minigame.game);
  const repeatingTitle = state.view.stage?.prompt?.trim().replace(/[.!?]+$/, '').toLocaleLowerCase() === title.toLocaleLowerCase();
  return <div className={`mg-screen mg-${minigame.game}`}>
    {!framed && !repeatingTitle && minigame.game !== 'draw-the-graph' && minigame.game !== 'heads-or-tails' && minigame.game !== 'count-the-dots' && <p className="mg-name">{title}</p>}
    {/* Paused: no countdown or GO; continuing starts a fresh countdown. */}
    {paused ? <p className="mg-paused" role="status">{t('phase.paused')}</p>
      : left !== null && left > 0 ? <p className="mg-big" role="timer" aria-label={c('starts')}>{Math.ceil(left / 1000)}</p>
      : minigame.game === 'reaction' && minigame.startsAt ? <p className={`mg-big ${go ? 'go' : 'wait'}`}>{go ? t('minigame.go') : t('minigame.wait')}</p>
      : minigame.game === 'clap-beat' && left !== null ? <ClapCue elapsed={-left} beats={clapBeats((minigame.settings as MinigameSettings<'clap-beat'>).pace, Date.parse(minigame.startsAt!))} />
      : minigame.cutTarget !== undefined && left !== null ? <CutTarget target={minigame.cutTarget} />
      : minigame.angleTarget !== undefined && left !== null ? <AngleTarget target={minigame.angleTarget} />
      : minigame.graph && left !== null ? <GraphChart chart={minigame.graph.chart} />
      : minigame.dots && left !== null ? (now < Date.parse(minigame.dots.guessAt)
        ? minigame.dots.pattern && <div className="dot-screen mg-tv-fill"><p className="mg-tv-title">{kitText('minigame-kit', 'countDots')}</p>
          <div className="dot-screen-board"><DotBoard pattern={minigame.dots.pattern}>
            <span className="dot-screen-left" role="timer">{Math.max(1, Math.ceil((Date.parse(minigame.dots.guessAt) - now) / 1000))}</span></DotBoard></div></div>
        : <p className="mg-sub" role="status">{c('dotGuessNow')}</p>)
      : minigame.game === 'heads-or-tails' && left !== null ? <CoinScreen stage={state.view.stage} />
      : minigame.game === 'tap-race' && minigame.startsAt ? (framed ? (teamScored(state.view.stage) ? <MinigameTeamRace state={state} stage={state.view.stage} progress={progress} />
        : <MinigameRace state={state} progress={progress} unit="taps" />) : <RaceBars state={state} progress={progress} />)
      : minigame.game === 'lucky-doors' ? <p className="mg-sub">{t('minigame.pickDoor')} · {(minigame.settings as MinigameSettings<'lucky-doors'>).doorsMilli.map(formatPoints).join(' · ')}</p> : null}
  </div>;
}

/** Board MgTv_coin while the phones guess: Heads, the coin, Tails, and how many guessed (which side each picked stays secret until the flip). */
function CoinScreen({ stage }: { stage: RoomSnapshot['view']['stage'] }) {
  const coin = (key: 'heads' | 'tails') => kitText('coin', key);
  return <div className="coin-screen mg-tv-fill">
    <div className="coin-screen-row"><span className="coin-screen-side">{coin('heads')}</span><span className="coin-screen-coin" aria-hidden="true">?</span><span className="coin-screen-side">{coin('tails')}</span></div>
    {stage && <p className="coin-screen-count" role="status">{kitText('coin', 'guessed', { count: stage.submittedCount, total: stage.eligibleCount })}</p>}
  </div>;
}

/** Live race: one bar per player, growing with every tap the server sees. */
function RaceBars({ state, progress }: { state: RoomSnapshot; progress: { playerId: string; count: number }[] }) {
  const t = useText(); const c = useTexts('controls'); const most = Math.max(10, ...progress.map(entry => entry.count));
  const rows = [...progress].sort((a, b) => b.count - a.count).slice(0, 12);
  if (!rows.length) return <p className="mg-big">{t('minigame.tap')}</p>;
  return <ol className="mg-race" aria-label={c('taps')}>{rows.map(entry => <li key={entry.playerId}>
    <Avatar look={lookOf(state, entry.playerId)} size={32} /><span className="mg-race-name">{nameOf(state, entry.playerId)}</span>
    <span className="mg-race-track" aria-hidden="true"><span style={{ width: `${Math.round(entry.count / most * 100)}%` }} /></span><span className="mg-race-count">{entry.count}</span></li>)}</ol>;
}

const lookOf = (state: RoomSnapshot, playerId: string | null) => state.players.find(player => player.id === playerId)?.look ?? defaultLook(playerId ?? 'former');
const nameOf = (state: RoomSnapshot, playerId: string | null) => state.players.find(player => player.id === playerId)?.displayName ?? 'Former player';

/** A phone's locked-in answer while the others play: what it sent (when there is something to show) and a ✓ line. */
function MinigameWaiting({ note, className, children }: { note: ReactNode; className?: string | undefined; children?: ReactNode }) {
  const framed = useContext(FramedContext);
  // In the game kit's frame (board MgPhoneWait): a check, “Done!” with the result, who is still playing.
  // A game's own note (“Guess saved: 99”, “Line saved”) stays under “Done!”; the plain “waiting for the others” is the kit's own line.
  const t = useText(); const own = framed && !framed.result && note !== t('minigame.played') ? note : null;
  // A result “Done!” already names is not shown again under it.
  if (framed) return <div className={className}><MinigameDone state={framed.state} stage={framed.stage} result={framed.result} hero={framed.hero} detail={own}>{framed.result ? null : children}</MinigameDone></div>;
  return <div className={`mg-done${className ? ` ${className}` : ''}`} role="status">{children}<p className="mg-waiting"><Icon name="check" /><span>{note}</span></p></div>;
}
/** Set while a phone's minigame is in the kit's frame: what Done shows (the result in words, for “Done! 142 taps”). */
const FramedContext = createContext<{ state: RoomSnapshot; stage: Stage; result: ReactNode | null; hero: ReactNode | undefined } | null>(null);
