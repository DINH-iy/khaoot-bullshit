import { useRef, type CSSProperties, type ReactNode } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { useText } from '../../presentation/look.js';
import { translate } from '../../i18n/texts.js';
import { AnswerInput } from '../../room/answer-input.js';
import { PlayerLobby } from '../../room/lobby-phone.js';
import { progressText, QuestionHead } from '../../room/question-stage.js';
import { AnswerStatus } from '../../room/answer-status.js';
import { Scoreboard, StageResults } from '../../room/results.js';
import { BeforeResults } from '../../before-results/screen.js';
import { RoundResult } from '../../results/round-result.js';
import { ScoresResult } from '../../results/rounds/scores.js';
import { TvLobby } from '../../room/tv-lobby.js';
import { ScreenFrame } from '../../room/host/screen-frame.js';
import { PhoneFrame } from '../../ui/phone-devices.js';
import { sampleMapRoom, sampleRoom } from './sample-room.js';
import { GeoPhone } from '../../minigames/where-in-the-world/phone.js';

export type RoomMoment = 'lobby' | 'saved' | 'before' | 'results' | 'scores';

/**
 * A moment of the game (lobby, answer saved, results, scoreboard) drawn by the room's own screens from a sample room,
 * with the look being edited: the shared screen at its own size scaled to fit, or a phone.
 */
export function LookMoment({ device, moment, title, prompt, options, className, style }: {
  device: 'tv' | 'phone'; moment: RoomMoment; title: string; prompt: string; options: string[]; className: string; style: CSSProperties;
}) {
  const state = sampleRoom({ title, prompt, options, role: device === 'tv' ? 'display' : 'player', moment });
  if (device === 'tv') {
    const classes = moment === 'lobby' ? ' in-lobby' : moment === 'before' || moment === 'results' || moment === 'scores' ? ' q-screen res-on' : ' q-screen';
    return <figure className="look-tv look-room"><ScreenFrame className={`room room-display${classes} ${className}`} style={style}>
      <RoomGrid><TvMoment state={state} moment={moment} /></RoomGrid></ScreenFrame></figure>;
  }
  const classes = moment === 'lobby' ? ' in-lobby' : moment === 'results' ? ' r-phone' : moment === 'scores' ? ' s-phone' : ' q-phone';
  return <PhoneFrame className="look-phone look-room" caption={translate('editor-look', 'phone')} pickerLabel={translate('editor-fields', 'phoneModel')}>
    <div className={`room room-player${classes} ${className}`} style={style}><RoomGrid><PhoneMoment state={state} moment={moment} /></RoomGrid></div>
  </PhoneFrame>;
}

/**
 * Look › Map (board LK): a round of Where in the world? in the look being edited, drawn by the game's own screens:
 * the shared screen's reveal at “The answer”, or a phone's map while guessing.
 */
export function LookMapMoment({ device, title, className, style }: { device: 'tv' | 'phone'; title: string; className: string; style: CSSProperties }) {
  const state = sampleMapRoom({ title, role: device === 'tv' ? 'display' : 'player' }); const stage = state.view.stage!;
  if (device === 'tv') return <figure className="look-tv look-room"><ScreenFrame className={`room room-display q-screen kit-screen r-screen res-on ${className}`} style={style}>
    <RoomGrid><section className="stage-card kind-collect"><div className="results-slot"><StageResults state={state} stage={stage} board cardTitle={title} /></div></section></RoomGrid></ScreenFrame></figure>;
  return <PhoneFrame className="look-phone look-room" caption={translate('editor-look', 'phone')} pickerLabel={translate('editor-fields', 'phoneModel')}>
    <div className={`room room-player q-phone kit-phone ${className}`} style={style}><RoomGrid><section className="stage-card kind-collect">
      <GeoPhone state={state} stage={stage} disabled canPlay={false} onResult={nothing} /></section></RoomGrid></div>
  </PhoneFrame>;
}

const nothing = () => {};
/** The room's own frame around what it shows (room-screen.tsx): the screens' layout rules expect it. */
const RoomGrid = ({ children }: { children: ReactNode }) => <div className="room-grid"><div className="room-main">{children}</div></div>;

function TvMoment({ state, moment }: { state: RoomSnapshot; moment: RoomMoment }): ReactNode {
  const stage = state.view.stage;
  if (moment === 'lobby') return <section className="lobby" aria-labelledby="lobby-heading"><TvLobby state={state} /></section>;
  if (moment === 'scores') return <section className="stage-card kind-scoreboard"><div className="results-slot"><ScoresResult state={state} show="players" heading={translate('scene-steps', 'scores')} id="look" /></div></section>;
  return stage && <section className="stage-card kind-collect" aria-labelledby="stage-heading">
    <h2 id="stage-heading">{stage.prompt}</h2>
    <div className="results-slot">{moment === 'before' ? <BeforeResults state={state} stage={stage} phase="question" offset={0} /> : <RoundResult state={state} stage={stage} />}</div></section>;
}

function PhoneMoment({ state, moment }: { state: RoomSnapshot; moment: RoomMoment }): ReactNode {
  const t = useText(); const timer = useRef<HTMLDivElement>(null);
  const stage = state.view.stage; const me = state.players[0]!;
  if (moment === 'lobby') return <section className="lobby lobby-phone" aria-labelledby="lobby-heading"><PlayerLobby state={state} me={me} onChangeLook={nothing} onOpenGames={nothing} /></section>;
  if (moment === 'scores') return <div><Scoreboard state={state} disabled send={nothing} /></div>;
  if (!stage?.input) return null;
  // While the question before the results is on the shared screen, a phone keeps its own saved answer.
  if (moment === 'saved' || moment === 'before') {
    const own = state.view.ownSubmission?.value;
    return <section className="stage-card kind-collect"><QuestionHead stage={stage} title={state.view.title} remaining={15000} timerRef={timer} /><form className="answer-form" onSubmit={event => event.preventDefault()}>
      <AnswerInput sessionId={state.view.sessionId} input={stage.input} saved locked draft={{ text: own?.kind === 'choice' ? own.choiceKey : '', order: [] }} onChange={nothing} />
      <AnswerStatus stage={stage} players={state.players} title={t('answer.saved')} sub={progressText(stage, t)} /></form></section>;
  }
  return <section className="stage-card kind-collect"><div className="results-slot"><StageResults state={state} stage={stage} cardTitle={state.view.title} /></div></section>;
}
