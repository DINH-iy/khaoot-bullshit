import type { CSSProperties } from 'react';
import { DRAW_VERDICTS, type DrawTogetherView, type DrawVerdict, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Avatar } from '../../players/avatar.js';
import { Icon, type IconName } from '../../presentation/icons.js';
import type { HostStep } from '../../room/host/host-room.js';
import { drawerOf, lookOf, TeamLetter } from './phone-parts.js';
import { drawingOf, guessOf, say, settingsOf, whose, type Stage } from './words.js';
import './host.css';

/*
 * Draw together for the host (page 54, boards 22–25): the next step, the round's own steps, who is still busy, and the
 * Round tab: every idea while they draw, then *Is it right?* with Not it, Close and Got it (keys 1, 2 and 3).
 */
type Send = (type: string, extra?: Record<string, unknown>) => void;
/** The round while it is played (after its last answer the ordinary results take over). */
export const togetherNow = (stage: Stage | null | undefined): DrawTogetherView | null => stage?.status === 'ACTIVE' && !stage.explain && !stage.teams?.forming && stage.minigame?.together?.phase !== 'end' ? stage.minigame?.together ?? null : null;
const showing = (view: DrawTogetherView) => ['guess', 'judge', 'answer'].includes(view.phase);
const verdictOf = (view: DrawTogetherView, teamId: string) => view.host?.verdicts.find(entry => entry.teamId === teamId)?.verdict ?? null;
/** The guesses the host still has to judge (nobody guessed: Not it by itself). */
export const toJudge = (stage: Stage, view: DrawTogetherView) => view.phase === 'judge' && !drawersDecide(stage, view) ? (view.sent ?? []).filter(entry => entry.text !== null && !verdictOf(view, entry.teamId)) : [];
/** Without a host's word: the setting, or a room that plays by itself (its judging has a clock). */
const drawersDecide = (stage: Stage, view: DrawTogetherView) => settingsOf(stage).decides === 'drawers' || view.phaseMs !== null && view.phase === 'judge';

export function togetherStep(stage: Stage, view: DrawTogetherView, send: Send, next: string): HostStep {
  const go = () => send('together.act', { stageRunId: stage.id, action: 'next', phase: view.phase, turn: view.turn, show: view.show });
  const last = view.turn + 1 >= view.turns;
  switch (view.phase) {
    case 'pick': case 'ready': return { kind: 'together', label: say('host.startDrawing'), run: go };
    case 'draw': case 'scene': return { kind: 'together', label: say(last ? 'host.showDrawings' : 'host.nextScene'), run: go };
    case 'guess': return { kind: 'together', label: say('host.stopGuessing'), run: go };
    case 'judge': return { kind: 'answer', label: say('host.showAnswer'), run: () => send('together.act', { stageRunId: stage.id, action: 'answer', show: view.show }), blocked: toJudge(stage, view).length > 0 || (!view.host && !drawersDecide(stage, view)) };
    case 'answer': return { kind: 'together', label: say(view.show + 1 < view.shows ? 'host.nextDrawing' : 'host.showPoints'), run: go };
    default: return { kind: 'together', label: next, run: go };
  }
}
export const playAgain = (stage: Stage, view: DrawTogetherView, send: Send) => showing(view) ? () => send('together.act', { stageRunId: stage.id, action: 'replay', show: view.show }) : null;
export const newIdeas = (stage: Stage, view: DrawTogetherView, send: Send) => view.phase === 'pick' ? view.teams.map(team => ({ key: `ideas-${team.teamId}`, label: say('host.newIdeas', { name: team.name }), icon: 'refresh-cw' as const,
  run: () => send('together.act', { stageRunId: stage.id, action: 'ideas', teamId: team.teamId }) })) : [];
/** Key 1, 2 or 3: for the guess that has no answer yet, or the only one there is. */
export function judgeKey(stage: Stage, view: DrawTogetherView, send: Send, key: number) {
  if (view.phase !== 'judge' || drawersDecide(stage, view)) return null;
  const sent = (view.sent ?? []).filter(entry => entry.text !== null); const target = toJudge(stage, view)[0] ?? (sent.length === 1 ? sent[0] : undefined); const verdict = ORDER[key - 1];
  return target && verdict ? () => send('together.act', { stageRunId: stage.id, action: 'verdict', show: view.show, teamId: target.teamId, verdict }) : null;
}
const ORDER: readonly DrawVerdict[] = ['no', 'close', 'got'].filter((verdict): verdict is DrawVerdict => (DRAW_VERDICTS as readonly string[]).includes(verdict));

const nameOf = (view: DrawTogetherView, teamId: string | undefined) => view.teams.find(team => team.teamId === teamId)?.name ?? '';
const guessers = (view: DrawTogetherView) => view.teams.filter(team => team.teamId !== view.film?.teamId);
export function togetherHeading(stage: Stage, view: DrawTogetherView): string {
  const others = guessers(view);
  switch (view.phase) {
    case 'pick': return say('host.hPick');
    case 'ready': case 'draw': return say('host.hDraw');
    case 'scene': return view.turns > 1 ? say('sceneReady', { n: view.turn + 1 }) : say('drawingReady');
    case 'guess': return others.length === 1 ? say('host.hGuess', { name: others[0]!.name }) : say('othersGuessing');
    case 'judge': return drawersDecide(stage, view) ? say('drawersDecide') : others.length === 1 ? whose('host.hRight', others[0]!.name) : say('host.hRightMany');
    case 'answer': return say('idea');
    default: return say('needTeams');
  }
}
export const togetherKicker = (view: DrawTogetherView) => showing(view) ? drawingOf(nameOf(view, view.film?.teamId)) : null;
export const togetherHint = (stage: Stage, view: DrawTogetherView) => view.phase === 'blocked' ? say('host.oneTeam') : toJudge(stage, view).length ? say('host.judgeFirst') : '';

/** The round's own steps in one line: Pick, Draw, every drawing, Points. */
export function TogetherSteps({ view, read }: { view: DrawTogetherView; /** How it works came first. */ read: boolean }) {
  const how = useTexts('scene-step');
  if (view.phase === 'blocked') return null;
  const drawn = showing(view); const order = drawn && view.film ? [...view.answers.map(answer => answer.teamId), ...(view.phase === 'answer' ? [] : [view.film.teamId])] : [];
  const shows = [...new Set([...order, ...view.teams.map(team => team.teamId)])].slice(0, Math.max(view.shows, order.length));
  const rows = [...(read ? [how('stepExplain')] : []), say('host.stepPick'), say('host.stepDraw'), ...shows.map(teamId => drawingOf(nameOf(view, teamId))), say('host.stepPoints')];
  const now = (read ? 1 : 0) + (view.phase === 'pick' ? 0 : drawn ? 2 + view.show : 1);
  return <ol className="hr-steps is-compact dt-host-steps" aria-label={how('stepsLabel')}>{rows.map((name, index) => <li key={index} className={index === now ? 'is-now' : index < now ? 'is-done' : ''} aria-current={index === now ? 'step' : undefined}>
    <span className="hr-step-dot">{index <= now ? <Icon name="check" size={12} /> : null}</span><span className="hr-step-name">{name}</span></li>)}</ol>;
}

/** What is in, and who is still busy. */
export function togetherBusy(view: DrawTogetherView): { text: string; ids: string[] } | null {
  const here = (team: DrawTogetherView['teams'][number]) => team.members.filter(id => !team.away.includes(id));
  if (view.phase === 'pick') { const ready = view.teams.filter(team => team.chosen);
    return { text: ready.length === 1 && view.teams.length === 2 ? say('host.teamPicked', { name: ready[0]!.name }) : say('host.picking', { count: ready.length, total: view.teams.length }), ids: view.teams.flatMap(team => here(team).filter(id => !team.picked.includes(id))) }; }
  if (view.phase === 'ready' || view.phase === 'draw' || view.phase === 'scene') { const parts = view.teams.flatMap(team => team.parts);
    return { text: say('host.partsIn', { count: parts.filter(part => part.done).length, total: parts.length }), ids: [...new Set(parts.filter(part => !part.done).map(drawerOf))] }; }
  if (view.phase === 'guess') { const all = guessers(view).filter(team => !team.sent).flatMap(here); const wrote = new Set(guessers(view).flatMap(team => team.wrote));
    return { text: say('host.wrote', { count: wrote.size, total: guessers(view).flatMap(here).length }), ids: all.filter(id => !wrote.has(id)) }; }
  if (view.phase === 'judge') { const sent = (view.sent ?? []).filter(entry => entry.text !== null); return { text: guessers(view).length === 1 ? sent.length ? say('host.sentGuess', { name: nameOf(view, sent[0]!.teamId) }) : say('noGuess') : say('host.allSent'), ids: [] }; }
  if (view.phase === 'answer') return { text: (view.answers.at(-1)?.guesses ?? []).map(guess => `${nameOf(view, guess.teamId)}: ${say(guess.verdict === 'got' ? 'got' : guess.verdict === 'close' ? 'close' : 'not')} +${guess.points}`).join(' · '), ids: [] };
  return { text: say('host.oneTeam'), ids: [] };
}

const MARK: Record<DrawVerdict, { icon: IconName; text: 'not' | 'close' | 'got'; tone: string }> = { no: { icon: 'x', text: 'not', tone: 'bad' }, close: { icon: 'equal', text: 'close', tone: 'close' }, got: { icon: 'check', text: 'got', tone: 'ok' } };
const OnlyYou = () => <span className="dth-only"><Icon name="eye" size={12} />{say('host.onlyYou')}</span>;

/** The Round tab: the ideas while the teams pick and draw; then the idea, the guesses, and whether they are right. */
export function TogetherTool({ state, stage, view, disabled, send }: { state: RoomSnapshot; stage: Stage; view: DrawTogetherView; disabled: boolean; send: Send }) {
  const host = view.host; if (!host) return null;
  if (!showing(view)) return <section className="dth" aria-label={say('host.ideas')}>
    <header><h3>{say('host.ideas')}</h3>{view.phase !== 'pick' && view.phase !== 'blocked' && view.turns > 1 && <span>{say('sceneOf', { n: view.turn + 1, total: view.turns })}</span>}</header>
    {view.phase === 'blocked' ? <p className="dth-note">{say('host.oneTeam')}</p> : view.teams.map(team => { const own = host.teams.find(entry => entry.teamId === team.teamId); const papers = [...new Set(team.parts.map(part => part.paper))];
      return <div className="dth-card is-team" key={team.teamId}><div className="dth-team"><TeamLetter stage={stage} teamId={team.teamId} /><b>{team.name}</b><span>{view.phase === 'pick' ? say(team.chosen ? 'picked' : 'choosing') : say('ofTotal', { count: team.parts.filter(part => part.done).length, total: team.parts.length })}</span></div>
        {view.phase === 'pick' ? <><ul className="dth-ideas">{own?.ideas.map(idea => <li key={idea}>{idea}</li>)}</ul><OnlyYou /></>
          : <div className="dth-now">{papers.map(paper => <span className="dth-map" key={paper}>{team.parts.filter(part => part.paper === paper).map(part => <span key={part.part} className={part.done ? 'is-done' : ''} style={{ left: `${part.x / 10}%`, top: `${part.y / 10}%`, width: `${part.w / 10}%`, height: `${part.h / 10}%` } as CSSProperties}><i><Avatar look={lookOf(state, drawerOf(part))} size={28} /></i></span>)}</span>)}
            <span className="dth-idea"><b>{own?.idea}</b><OnlyYou /></span></div>}</div>; })}
  </section>;
  const drawers = drawersDecide(stage, view); const film = view.film?.teamId; const idea = host.teams.find(team => team.teamId === film)?.idea ?? ''; const points = settingsOf(stage).points;
  const answered = view.phase === 'answer' ? view.answers.find(answer => answer.teamId === film)?.guesses ?? [] : []; const sent = view.phase === 'answer' ? answered : view.sent ?? [];
  const several = guessers(view).length > 1;
  return <section className="dth is-right" aria-label={say('host.isRight')}>
    <header className="dth-title"><h3>{say(view.phase === 'judge' && !drawers ? 'host.isRight' : 'theDrawing')}</h3><span>{say('host.drawingNo', { n: view.show + 1, total: view.shows })}</span></header>
    <div className="dth-card"><span className="dth-label"><Icon name="brush" size={14} />{say('idea')}</span><b className="dth-big">{idea}</b>{view.phase !== 'answer' && <OnlyYou />}</div>
    {view.phase === 'guess' ? guessers(view).map(team => <div className="dth-others" key={team.teamId}><span className="dth-label"><TeamLetter stage={stage} teamId={team.teamId} />{say(team.sent ? 'host.sentGuess' : 'host.guessesNow', { name: team.name })}</span>
      <Ideas state={state} list={host.guesses.filter(guess => guess.teamId === team.teamId)} /></div>)
      : guessers(view).map(team => { const guess = sent.find(entry => entry.teamId === team.teamId); const verdict = view.phase === 'answer' ? answered.find(entry => entry.teamId === team.teamId)?.verdict ?? null : verdictOf(view, team.teamId);
        const others = host.guesses.filter(entry => entry.teamId === team.teamId && !(entry.text === guess?.text && entry.playerId === guess?.byId));
        return <div className="dth-one" key={team.teamId}><div className="dth-card"><span className="dth-label"><TeamLetter stage={stage} teamId={team.teamId} />{guessOf(team.name)}</span><b className="dth-big">{guess?.text ?? say('noGuess')}</b></div>
          {guess?.text && !(drawers && view.phase === 'judge') && <div className="dth-verdicts" role="group" aria-label={say('host.isRight')}>{ORDER.map((entry, index) => { const mark = MARK[entry]; const worth = entry === 'got' ? points.gotIt : entry === 'close' ? points.close : 0;
            return <button key={entry} type="button" aria-pressed={verdict === entry} disabled={disabled || view.phase !== 'judge'} onClick={() => send('together.act', { stageRunId: stage.id, action: 'verdict', show: view.show, teamId: team.teamId, verdict: entry })}>
              <i className={`is-${mark.tone}`}><Icon name={mark.icon} size={21} /></i><b>{say(mark.text)}</b><span>{worth ? `+${worth}` : '0'}{view.phase === 'judge' && (!several || toJudge(stage, view)[0]?.teamId === team.teamId) && <kbd aria-hidden="true">{index + 1}</kbd>}</span></button>; })}</div>}
          {view.phase === 'judge' && others.length > 0 && <div className="dth-others"><span className="dth-label">{say('host.otherIdeas')}</span><Ideas state={state} list={others} /></div>}</div>; })}
    {drawers && view.phase === 'judge' && <p className="dth-note">{say('drawersDecide')}</p>}
  </section>;
}
const Ideas = ({ state, list }: { state: RoomSnapshot; list: readonly { playerId: string; text: string }[] }) => <ul>{list.map(entry => { const player = state.players.find(one => one.id === entry.playerId); return <li key={entry.playerId} title={player?.displayName}><Avatar look={lookOf(state, entry.playerId)} size={24} /><span>{entry.text}</span></li>; })}</ul>;
