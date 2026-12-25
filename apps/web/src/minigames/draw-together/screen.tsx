import type { CSSProperties, ReactNode } from 'react';
import { defaultLook, type DrawShown, type DrawTogetherView, type DrawVerdict, type RoomSnapshot } from '@party/contracts';
import { Avatar } from '../../players/avatar.js';
import { translate } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { gameName } from '../../presentation/game-names.js';
import { withRound } from '../../room/question-stage.js';
import { clock } from '../shared/frame/kit.js';
import { FilmButtons, Paper, useFilm, useScenes } from './paper.js';
import { Dots, drawerOf, TeamLetter } from './phone.js';
import { drawingOf, say as d, settingsOf, type Stage } from './words.js';
import './draw-together.css';
import './screen.css';

type Team = DrawTogetherView['teams'][number];
const lookOf = (state: RoomSnapshot, id: string) => state.players.find(player => player.id === id)?.look ?? defaultLook(id);
const colorOf = (stage: Stage, teamId: string) => stage.teams?.teams.find(team => team.teamId === teamId)?.color ?? 'var(--r-accent)';

/** The line at the top: what is on now, and the time as a pill. */
function Head({ stage, name, left }: { stage: Stage; name: string; left: number | null }) {
  return <div className="dt-tv-head"><span className="dt-tv-chip"><Icon name="brush" /><span>{withRound(stage, name)}</span></span>{left !== null && <span className="dt-tv-time" role="timer">{clock(left)}</span>}</div>;
}
/** A drawing on the big screen: as a film strip, or (one still drawing) as a plain sheet. */
export function FilmStrip({ sessionId, scenes: stored, startedAt, offset, size, children }: { sessionId: string; scenes: DrawShown['scenes']; startedAt?: string | null; offset?: number; size: number; children?: (film: ReturnType<typeof useFilm>, scenes: number) => ReactNode }) {
  const scenes = useScenes(sessionId, stored); const film = useFilm(scenes, startedAt, offset); const style = { '--film': size } as CSSProperties;
  const paper = <><Paper scenes={scenes} film={film} label={d('theDrawing')} /><FilmButtons film={film} /></>;
  return <>{film.moving ? <div className="dt-strip" style={style}><i /><div>{paper}</div><i /></div> : <div className="dt-sheet" style={style}>{paper}</div>}{children?.(film, scenes.length)}</>;
}

/** Draw together on the shared screen (boards 15–21): only who is busy, until a drawing is up to be guessed. */
export function TogetherScreen({ state, stage, view, offset, remaining }: { state: RoomSnapshot; stage: Stage; view: DrawTogetherView; offset: number; remaining: number | null }) {
  const name = gameName('draw-together');
  if (view.phase === 'blocked') return <div className="dt-screen"><Head stage={stage} name={name} left={null} /><p className="dt-tv-title is-alone">{d('needTeams')}</p></div>;
  if (view.phase === 'pick') return <div className="dt-screen"><Head stage={stage} name={name} left={remaining} /><h3 className="dt-tv-title is-pick">{d('tvPick')}</h3>
    <div className="dt-tv-teams" data-count={Math.min(view.teams.length, 8)}>{view.teams.map(team => <TeamCard key={team.teamId} stage={stage} team={team} note={d(team.chosen ? 'picked' : 'choosing')}>
      <div className="dt-tv-cards">{[0, 1, 2].map(at => <span key={at} className={team.chosen && at === 1 ? 'is-chosen' : undefined}><Icon name="brush" /></span>)}</div>
      <Members state={state} team={team} done={team.picked} /></TeamCard>)}</div></div>;
  if (view.phase === 'ready' || view.phase === 'draw' || view.phase === 'scene') {
    const each = settingsOf(stage).way === 'each';
    return <div className="dt-screen"><Head stage={stage} name={view.turns > 1 ? `${name} · ${d('sceneOfLow', { n: view.turn + 1, total: view.turns })}` : name} left={view.phase === 'scene' ? null : remaining} /><h3 className="dt-tv-title">{d(each ? 'tvEach' : 'tvDraw')}</h3>
      <div className="dt-tv-teams" data-count={Math.min(view.teams.length, 8)}>{view.teams.map(team => <TeamCard key={team.teamId} stage={stage} team={team} note={d('ofTotal', { count: team.parts.filter(part => part.done).length, total: team.parts.length })}>
        <div className="dt-tv-draw"><span /><Papers state={state} team={team} each={each} busy={view.phase === 'draw'} />
          <span className="dt-tv-scenes" aria-hidden="true">{view.turns > 1 && Array.from({ length: view.turns }, (_, at) => <i key={at} className={at === view.turn ? 'is-now' : at < view.turn ? 'is-done' : undefined} />)}</span></div></TeamCard>)}</div></div>;
  }
  const answer = view.phase === 'answer' ? view.answers[view.show] : undefined; const drew = view.teams.find(team => team.teamId === (answer?.teamId ?? view.film?.teamId));
  if (!drew || !view.film) return <div className="dt-screen"><Head stage={stage} name={name} left={null} /></div>;
  const others = view.teams.filter(team => team.teamId !== drew.teamId); const film = view.film;
  const guessing = view.phase === 'guess'; const said = answer?.guesses ?? view.sent ?? [];
  return <div className={`dt-screen is-${view.phase}`}><Head stage={stage} name={drawingOf(drew.name)} left={guessing ? remaining : null} />
    <div className="dt-tv-show">
      <FilmStrip key={drew.teamId} sessionId={state.view.sessionId} scenes={film.scenes} startedAt={view.playedAt} offset={offset} size={guessing ? 560 : 500}>{(play, scenes) => <>
        {answer && <Stamp verdict={best(answer.guesses.map(guess => guess.verdict))} />}
        <div className="dt-tv-side">
          {guessing ? <><h3 className={`dt-tv-ask${play.moving ? '' : ' is-still'}`}>{d('whatIs')}</h3>
            <div className="dt-tv-faces" aria-hidden="true">{drew.members.slice(0, 8).map(id => <Avatar key={id} look={lookOf(state, id)} size={64} />)}</div>
            {scenes > 1 && <div className="dt-tv-segments" aria-hidden="true">{Array.from({ length: scenes }, (_, at) => <span key={at}><i style={{ transform: `scaleX(${at < play.scene ? 1 : at > play.scene ? 0 : play.playing ? play.share : 1})` }} /></span>)}</div>}
            <ul className={`dt-tv-guessing${others.length > 2 ? ' is-many' : ''}`}>{others.slice(0, 7).map(team => <li key={team.teamId}><TeamLetter stage={stage} teamId={team.teamId} /><b>{others.length > 2 ? team.name : d('guessing', { name: team.name })}</b>{team.sent ? <span className="dt-tv-in is-ok"><Icon name="check" /></span> : <Dots />}</li>)}</ul></>
          : <><div className={`dt-tv-said${said.length > 1 ? ' is-many' : ''}`}>{said.slice(0, 6).map(entry => { const verdict = 'verdict' in entry ? entry.verdict as DrawVerdict : null; const who = view.teams.find(team => team.teamId === entry.teamId)?.name ?? '';
              return <div key={entry.teamId} className="dt-tv-card"><span><TeamLetter stage={stage} teamId={entry.teamId} />{d(answer ? 'said' : 'say', { name: who })}{verdict && said.length > 1 && <span className={`dt-tv-in is-${verdict === 'got' ? 'ok' : verdict === 'close' ? 'ac' : 'bad'}`}><Icon name={verdict === 'got' ? 'check' : verdict === 'close' ? 'equal' : 'x'} /></span>}</span><b>{entry.text ?? d('noGuess')}</b></div>; })}</div>
            {answer ? <><div className="dt-tv-card is-idea"><span><Icon name="brush" />{d('idea')}</span><b>{answer.idea}</b></div>
              <div className="dt-tv-points">{[...answer.guesses.map(guess => ({ teamId: guess.teamId, points: guess.points })), { teamId: answer.teamId, points: answer.points }].filter(entry => entry.points > 0).slice(0, 4).map(entry => <span key={entry.teamId}><TeamLetter stage={stage} teamId={entry.teamId} /><b>{view.teams.find(team => team.teamId === entry.teamId)?.name}</b><strong>+{entry.points}</strong></span>)}</div></>
              : <p className="dt-tv-deciding" role="status"><Icon name="crown" />{settingsOf(stage).decides === 'drawers' || view.phaseMs !== null ? d('teamDeciding', { name: drew.name }) : d('hostDeciding')}<Dots /></p>}</>}
        </div></>}</FilmStrip>
    </div></div>;
}
const best = (verdicts: readonly DrawVerdict[]): DrawVerdict => verdicts.includes('got') ? 'got' : verdicts.includes('close') ? 'close' : 'no';
function Stamp({ verdict }: { verdict: DrawVerdict }) { return <b className={`dt-stamp is-${verdict === 'got' ? 'ok' : verdict === 'close' ? 'ac' : 'bad'}`}><span>{d(verdict === 'got' ? 'stampGot' : verdict === 'close' ? 'stampClose' : 'stampNot')}</span></b>; }

function TeamCard({ stage, team, note, children }: { stage: Stage; team: Team; note: string; children: ReactNode }) {
  return <section className="dt-tv-team" style={{ '--team': colorOf(stage, team.teamId) } as CSSProperties}><header><TeamLetter stage={stage} teamId={team.teamId} /><b>{team.name}</b><span>{note}</span></header>{children}</section>;
}
const Members = ({ state, team, done }: { state: RoomSnapshot; team: Team; done: readonly string[] }) => <div className="dt-tv-members" aria-hidden="true">{team.members.slice(0, 9).map(id => <span key={id} className={done.includes(id) ? 'is-done' : undefined}><Avatar look={lookOf(state, id)} size={54} />{done.includes(id) && <i><Icon name="check" /></i>}</span>)}{team.members.length > 9 && <b>+{team.members.length - 9}</b>}</div>;
/** The team's paper (or papers) as tiles: a face, and a check or a scribble. Never a line of what they draw. */
function Papers({ state, team, each, busy }: { state: RoomSnapshot; team: Team; each: boolean; busy: boolean }) {
  const across = Math.ceil(Math.sqrt(team.parts.length)); const down = Math.ceil(team.parts.length / Math.max(1, across));
  const papers = each ? [team.parts.map((part, at) => ({ ...part, x: at % across * 1000 / across, y: Math.floor(at / across) * 1000 / down, w: 1000 / across, h: 1000 / down }))]
    : [...new Set(team.parts.map(part => part.paper))].map(paper => team.parts.filter(part => part.paper === paper));
  return <div className="dt-tv-papers" data-papers={papers.length} data-parts={Math.max(...papers.map(list => list.length))}>{papers.map((parts, index) => <div key={index} className="dt-tiles">{parts.map(part => <span key={`${part.paper}:${part.part}`} style={{ left: `${part.x / 10}%`, top: `${part.y / 10}%`, width: `${part.w / 10}%`, height: `${part.h / 10}%` }}>
    <span className="dt-tv-part"><Avatar look={lookOf(state, drawerOf(part))} size={62} />{part.done ? <i className="dt-pop"><Icon name="check" /></i> : <em className={busy ? 'is-busy' : undefined}><Icon name="pencil" /></em>}</span></span>)}</div>)}</div>;
}

/** All drawings side by side at the end (20), each with its idea, its team and what the round brought the team. */
export function TogetherEnd({ state, stage, view }: { state: RoomSnapshot; stage: Stage; view: DrawTogetherView }) {
  const count = view.answers.length; const size = count <= 2 ? 400 : count === 3 ? 330 : count <= 4 ? 230 : 190;
  return <div className="dt-screen is-end"><Head stage={stage} name={gameName('draw-together')} left={null} /><h2 className="dt-tv-title is-result">{translate('result-screen', 'together')}</h2>
    <div className="dt-tv-all" data-count={Math.min(count, 8)}>{view.answers.slice(0, 8).map(answer => { const team = view.teams.find(entry => entry.teamId === answer.teamId);
      return <figure key={answer.teamId}><FilmStrip sessionId={state.view.sessionId} scenes={answer.scenes} size={size} /><figcaption><b>{answer.idea}</b><span><TeamLetter stage={stage} teamId={answer.teamId} />{team?.name}{(team?.earned ?? 0) > 0 && <strong>+{team!.earned}</strong>}
        {typeof answer.lines === 'number' && <small>{answer.lines}% {d('linesUp')}</small>}</span></figcaption></figure>; })}</div></div>;
}
