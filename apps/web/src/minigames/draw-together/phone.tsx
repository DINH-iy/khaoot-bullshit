import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { defaultLook, type DrawPartView, type DrawTogetherView, type DrawVerdict, type PaperPart, type RoomSnapshot, type Stroke } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { TeamBadge } from '../../room/question-stage.js';
import { wholePoints } from '../../room/place-card.js';
import { Avatar } from '../../players/avatar.js';
import { Icon } from '../../presentation/icons.js';
import { Strokes } from '../../drawing/drawing-view.js';
import { calm, PlayedDrawing, useScenes } from './paper.js';
import { flat, PartPad, type PadMate } from './part-pad.js';
import { useTogetherLines, type PartKey, type TogetherLive } from './live-lines.js';
import { drawingOf, guessOf, placeName, placeYours, say as d, settingsOf, teamChooses, type Stage } from './words.js';
import './draw-together.css';

export type TogetherAct = (action: string, extra?: Record<string, unknown>) => void;
interface Phone { state: RoomSnapshot; stage: Stage; view: DrawTogetherView; offset: number; remaining: number | null; disabled: boolean; act: TogetherAct; live: TogetherLive }
type Team = DrawTogetherView['teams'][number];
export const lookOf = (state: RoomSnapshot, id: string) => state.players.find(player => player.id === id)?.look ?? defaultLook(id);
const nameOf = (state: RoomSnapshot, id: string) => state.players.find(player => player.id === id)?.displayName ?? '…';
export const drawerOf = (part: Pick<DrawPartView, 'by' | 'playerId'>) => part.by ?? part.playerId;
const teamView = (stage: Stage, teamId: string) => stage.teams?.teams.find(team => team.teamId === teamId);
export function TeamLetter({ stage, teamId, className }: { stage: Stage; teamId: string; className?: string }) { const team = teamView(stage, teamId); return team ? <span className={`dt-badge${className ? ` ${className}` : ''}`}><TeamBadge team={team} /></span> : null; }
export const Dots = () => <span className="dt-dots" aria-hidden="true"><i /><i /><i /></span>;

/** Draw together on a phone: every step of the round from the board (page 54), one screen each. */
export function TogetherPhone(props: Phone) {
  const { view, state } = props; const own = view.own; const team = view.teams.find(entry => entry.teamId === own?.teamId);
  if (view.phase === 'blocked') return <Quiet>{d('needTeams')}</Quiet>;
  if (!own || !team) return <Quiet>{d('watch')}</Quiet>;
  const mine = team.parts.filter(part => drawerOf(part) === state.selfPlayerId);
  switch (view.phase) {
    case 'pick': return <Pick {...props} own={own} team={team} />;
    case 'ready': return mine.length ? <YourPart {...props} own={own} team={team} mine={mine} /> : <Quiet>{d('nextTime')}</Quiet>;
    case 'draw': return <Draw {...props} own={own} team={team} mine={mine} />;
    case 'scene': return <SceneReady {...props} own={own} />;
    case 'guess': return own.drew ? <Bet {...props} own={own} /> : <Guess {...props} own={own} team={team} />;
    case 'judge': return own.drew && settingsDecide(props.stage, view) ? <Decide {...props} own={own} /> : <Sent {...props} own={own} />;
    default: return <Answered {...props} own={own} />;
  }
}
type Own = NonNullable<DrawTogetherView['own']>;
type With = Phone & { own: Own; team: Team };
/** The team that drew decides itself: then the judging has a clock of its own. */
const settingsDecide = (stage: Stage, view: DrawTogetherView) => settingsOf(stage).decides === 'drawers' || view.phaseMs !== null;

const Quiet = ({ children }: { children: ReactNode }) => <Screen><p className="dt-line">{children}</p></Screen>;
function Screen({ children, foot, glow, top = false, className = '' }: { children: ReactNode; foot?: ReactNode; glow?: 'ok' | 'ac' | 'bad'; top?: boolean; className?: string }) {
  return <div className={`dt-phone${glow ? ` is-${glow}` : ''}${className ? ` ${className}` : ''}`}><div className={`dt-body${top ? '' : ' is-centred'}`}>{children}</div>{foot && <div className="dt-foot">{foot}</div>}</div>;
}
const Idea = ({ text }: { text: string | null }) => text ? <p className="dt-idea"><Icon name="brush" size={22} /><b>{text}</b></p> : null;
const Check = () => <span className="dt-check"><Icon name="check" size={22} /></span>;
/** Who has done it: their faces, and an empty ring for who is still busy. */
function Faces({ state, done, total }: { state: RoomSnapshot; done: readonly string[]; total: number }) {
  const room = Math.min(total, 5); const shown = done.slice(0, total > 5 ? 4 : room);
  return <span className="dt-faces" aria-hidden="true">{shown.map(id => <Avatar key={id} look={lookOf(state, id)} size={30} />)}{Array.from({ length: Math.max(0, room - shown.length - (total > 5 ? 1 : 0)) }, (_, at) => <i key={at} />)}
    {total > 5 && <b>{done.length}/{total}</b>}</span>;
}
const Votes = ({ state, ids, size }: { state: RoomSnapshot; ids: readonly string[]; size: number }) => <span className="dt-votes" aria-hidden="true">{ids.slice(0, 4).map(id => <span key={id}><Avatar look={lookOf(state, id)} size={size} /></span>)}{ids.length > 4 && <b>+{ids.length - 4}</b>}</span>;
/** A tap shows at once; the server's answer takes over when it is there. */
function useTap<T>(server: T | null): [T | null, (next: T) => void] {
  const [tap, setTap] = useState<T | null>(null); useEffect(() => { setTap(null); }, [server]);
  useEffect(() => { if (tap === null) return; const timer = setTimeout(() => setTap(null), 4000); return () => clearTimeout(timer); }, [tap]);
  return [tap ?? server, setTap];
}

function Pick({ state, own, team, act, disabled }: With) {
  const me = state.selfPlayerId!; const [picked, tap] = useTap(own.picks.find(pick => pick.playerId === me)?.idea ?? null);
  const votes = [...own.picks.filter(pick => pick.playerId !== me), ...(picked === null ? [] : [{ playerId: me, idea: picked }])];
  const present = team.members.filter(id => !team.away.includes(id));
  return <Screen top foot={<div className="dt-status" role="status">{picked !== null && <Check />}<Faces state={state} done={votes.map(vote => vote.playerId)} total={present.length} /><b>{d('mostVotes')}</b></div>}>
    <h3 className="dt-title">{d('pickTitle')}</h3>
    <div className="dt-ideas" role="radiogroup" aria-label={d('pickTitle')}>{own.ideas.map((idea, at) => <button key={idea} type="button" role="radio" aria-checked={picked === at} disabled={disabled} onClick={() => { tap(at); act('pick', { idea: at }); }}>
      <b>{idea}</b><Votes state={state} ids={votes.filter(vote => vote.idea === at).map(vote => vote.playerId)} size={34} /></button>)}
      <p className="dt-note"><Icon name="eye-off" size={18} />{d('teamOnly')}</p></div>
  </Screen>;
}

/** The paper as tiles, each where it lies, with a gap between them. */
function Tiles({ parts, children, className = '' }: { parts: readonly PaperPart[]; children: (at: number) => ReactNode; className?: string }) {
  const box = (part: PaperPart): CSSProperties => ({ left: `${part.x / 10}%`, top: `${part.y / 10}%`, width: `${part.w / 10}%`, height: `${part.h / 10}%` });
  return <div className={`dt-tiles ${className}`}>{parts.map((part, at) => <span key={at} style={box(part)}>{children(at)}</span>)}</div>;
}
/** Everyone's place this turn: their parts of the paper, or (a scene each) one tile per scene. */
function placesOf(stage: Stage, team: Team, paper: number): (DrawPartView | (PaperPart & { paper: number; part: number; playerId: string; by?: string | undefined; done: boolean }))[] {
  if (settingsOf(stage).way === 'paper') return team.parts.filter(part => part.paper === paper);
  const across = Math.ceil(Math.sqrt(team.parts.length)); const down = Math.ceil(team.parts.length / across);
  return team.parts.map((part, at) => ({ ...part, x: at % across * 1000 / across, y: Math.floor(at / across) * 1000 / down, w: 1000 / across, h: 1000 / down }));
}
function YourPart({ state, stage, view, own, team, mine, act, disabled }: With & { mine: Team['parts'] }) {
  const each = settingsOf(stage).way === 'each'; const part = mine[0]!; const places = placesOf(stage, team, part.paper);
  const [ready, tap] = useTap(own.ready ? true : null);
  return <Screen top foot={<button type="button" className="dt-button" disabled={disabled || Boolean(ready)} aria-pressed={Boolean(ready)} onClick={() => { tap(true); act('ready', { turn: view.turn }); }}><Icon name="check" size={24} />{d('ready')}</button>}>
    <Idea text={own.idea} />
    <h3 className="dt-title">{each ? d('sceneYours', { n: part.paper + 1 }) : d('partYours')}</h3>
    <Tiles parts={places} className={`is-names${places.length > 6 ? ' is-many' : ''}`}>{at => { const place = places[at]!; const you = drawerOf(place) === state.selfPlayerId;
      return <span className={`dt-tile${you ? ' is-you' : ''}`}><Avatar look={lookOf(state, drawerOf(place))} size={places.length > 6 ? 44 : 60} /><b>{you ? d('you') : nameOf(state, drawerOf(place))}</b></span>; }}</Tiles>
    {view.turn + 1 < view.turns && team.members.length > 1 && <p className="dt-note"><Icon name="shuffle" size={18} />{d('anotherPart')}</p>}
  </Screen>;
}

const samePart = (a: { paper: number; part: number }, b: { paper: number; part: number }) => a.paper === b.paper && a.part === b.part;
const uploadPart = (sessionId: string, strokes: readonly Stroke[], together: { turn: number; paper: number; part: number }) =>
  roomApi<{ assetId: string }>(`/api/rooms/${sessionId}/drawings`, { purpose: 'part', drawing: { v: 1, strokes: strokes.slice(0, 600) }, together });

function Draw(props: With & { mine: Team['parts'] }) {
  const { state, stage, view, own, team, mine, act, remaining, disabled, live } = props; const { lines } = live; useTogetherLines(lines);
  const settings = settingsOf(stage); const sessionId = state.view.sessionId; const turn = view.turn; const each = settings.way === 'each';
  const keyOf = (part: { paper: number; part: number }): PartKey => ({ stageRunId: stage.id, turn, paper: part.paper, part: part.part });
  const [chosen, setChosen] = useState<string | null>(null); const [failed, setFailed] = useState(false); const [sending, setSending] = useState<ReadonlySet<string>>(new Set());
  const [refused, setRefused] = useState<string | null>(null);
  const name = (part: { paper: number; part: number }) => `${part.paper}:${part.part}`;
  const open = mine.filter(part => !part.done && !sending.has(name(part))); const active = open.find(part => name(part) === chosen) ?? open[0];
  // Teammates' parts: their stored pictures once handed in, their lines as they come in until then.
  const stored = useScenes(sessionId, own.scenes);
  const paper = active?.paper ?? mine[0]?.paper ?? 0;
  const mates: PadMate[] = each ? [] : team.parts.filter(part => part.paper === paper && !(active && samePart(part, active))).map(part => {
    const kept = part.done ? stored.find(scene => scene.paper === paper)?.parts[part.part]?.pictures ?? [] : [];
    return { x: part.x, y: part.y, w: part.w, h: part.h, key: name(part), look: lookOf(state, drawerOf(part)), own: open.some(entry => samePart(entry, part)),
      pictures: kept.length ? kept.map(drawing => drawing.strokes) : lines.pictures(keyOf(part)).map(flat) };
  });

  // Handing in: the pictures first, then “done”; again until the server has it (a weak connection, another tap on its way).
  const waiting = useRef(new Map<string, string[]>()); const latest = useRef({ mine, act, disabled }); latest.current = { mine, act, disabled };
  const say = (part: { paper: number; part: number }) => { const assets = waiting.current.get(name(part)); if (assets) latest.current.act('done', { turn, paper: part.paper, part: part.part, assets }); };
  const handIn = async (part: { paper: number; part: number }) => {
    if (waiting.current.has(name(part)) || sending.has(name(part))) return; setFailed(false); setSending(value => new Set(value).add(name(part)));
    const pictures = lines.pictures(keyOf(part)).map(flat).filter(strokes => strokes.length);
    try {
      const assets: string[] = [];
      for (const strokes of pictures) assets.push(await uploadPart(sessionId, strokes, { turn, paper: part.paper, part: part.part }).catch(() => uploadPart(sessionId, strokes, { turn, paper: part.paper, part: part.part })).then(result => result.assetId));
      waiting.current.set(name(part), assets); say(part);
    } catch { setFailed(true); setSending(value => { const next = new Set(value); next.delete(name(part)); return next; }); }
  };
  useEffect(() => { const timer = setInterval(() => { if (latest.current.disabled) return; const part = latest.current.mine.find(entry => !entry.done && waiting.current.has(name(entry))); if (part) say(part); }, 900); return () => clearInterval(timer); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Once the server has a part, this phone forgets it was sending it, so Change opens it again.
  const doneNow = mine.filter(part => part.done).map(name).join();
  useEffect(() => { for (const key of doneNow ? doneNow.split(',') : []) waiting.current.delete(key); setSending(value => { const next = new Set([...value].filter(key => !doneNow.split(',').includes(key))); return next.size === value.size ? value : next; }); }, [doneNow]);
  // Time is up: what is drawn goes by itself.
  const up = remaining !== null && remaining <= 300;
  useEffect(() => { if (up) for (const part of latest.current.mine) if (!part.done) void handIn(part); }, [up]); // eslint-disable-line react-hooks/exhaustive-deps

  // A phone that comes (back) gets the whole paper, and sends the lines the server did not hear.
  const { connected, sync, send } = live;
  useEffect(() => {
    if (!connected) return; let on = true; const timers: ReturnType<typeof setTimeout>[] = [];
    void sync(stage.id).then(result => {
      if (!on || !result) return; const own = (key: PartKey) => key.turn === turn && latest.current.mine.some(part => samePart(part, key));
      lines.restore(stage.id, result, own); let wait = 0;
      for (const part of latest.current.mine) lines.pictures(keyOf(part)).forEach((picture, frame) => {
        const heard = new Set(result.flatMap(entry => { const line = entry as { paper?: number; part?: number; frame?: number; strokeId?: number }; return line.paper === part.paper && line.part === part.part && line.frame === frame ? [line.strokeId] : []; }));
        picture.forEach((line, strokeId) => { const stroke = line[0]; if (!heard.has(strokeId) && stroke) timers.push(setTimeout(() => send({ stageRunId: stage.id, turn, paper: part.paper, part: part.part, frame, strokeId, stroke, count: lines.pictures(keyOf(part))[frame]?.length ?? picture.length }), wait += 110)); });
      });
    });
    return () => { on = false; timers.forEach(clearTimeout); };
  }, [connected, stage.id, turn]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = useRef(0);

  const offer = own.offers[0];
  if (offer && refused !== `${offer.paper}:${offer.part}:${offer.playerId}`) {
    const answer = (yes: boolean) => { if (!yes) setRefused(`${offer.paper}:${offer.part}:${offer.playerId}`); act('take', { turn, paper: offer.paper, part: offer.part, yes }); };
    const places = placesOf(stage, team, offer.paper);
    return <Screen foot={<div className="dt-pair"><button type="button" className="dt-button is-quiet" disabled={disabled} onClick={() => answer(false)}><Icon name="x" size={24} />{d('no')}</button>
      <button type="button" className="dt-button" disabled={disabled} onClick={() => answer(true)}><Icon name="pencil" size={24} />{d('yesMe')}</button></div>}>
      <Tiles parts={places} className="is-gone">{at => { const place = places[at]!; const gone = samePart(place, offer);
        return <span className={`dt-tile${gone ? ' is-gone' : ''}`}><Avatar look={lookOf(state, drawerOf(place))} size={places.length > 6 ? 40 : 56} />{gone && <span className="dt-off"><Icon name="wifi-off" size={20} /></span>}</span>; }}</Tiles>
      <p className="dt-line">{d('gone', { name: nameOf(state, offer.playerId) })}</p><p className="dt-line is-small">{d('goneAsk')}</p>
    </Screen>;
  }
  if (!mine.length) return <Screen><p className="dt-line">{d('nextTime')}</p></Screen>;
  if (!active) return <PartIn {...props} failed={failed} />;
  const key = keyOf(active);
  return <Screen top className="is-drawing">
    <Idea text={own.idea} />
    <PartPad key={name(active)} part={active} mates={mates} pictures={lines.pictures(key)} onPictures={pictures => lines.set(key, pictures)} moving={settings.moving} sees={settings.sees} disabled={up}
      action={<button type="button" className="dt-button" disabled={up} onClick={() => void handIn(active)}><Icon name="check" size={24} />{d('done')}</button>}
      drawing={team.parts.filter(part => !part.done).length} onMate={setChosen}
      onStroke={(frame, strokeId, stroke, count, finished) => { const at = performance.now(); if (!finished && at - last.current < 100) return; last.current = at; send({ ...key, frame, strokeId, stroke, count }); }} />
    {failed && <p role="alert" className="dt-failed">{d('sendAgain')}</p>}
  </Screen>;
}

/** Your part is in (boards 06, 31): the paper so far, who is still busy, and Change. */
function PartIn({ state, stage, view, own, team, mine, act, disabled }: With & { mine: Team['parts']; failed: boolean }) {
  const settings = settingsOf(stage); const sessionId = state.view.sessionId; const paper = mine[0]!.paper; const parts = settings.way === 'each' ? mine : team.parts.filter(part => part.paper === paper);
  const scene = own.scenes.find(entry => entry.paper === paper); const busy = parts.filter(part => !part.done); const pieces = settings.sees !== 'everything' && settings.way === 'paper';
  const ready = team.parts.filter(part => part.done).length; const changeable = mine.find(part => part.done);
  const shown = useMemo(() => scene ? [{ ...scene, parts: scene.parts.map((part, at) => parts[at]?.done ? part : { ...part, assets: [] }) }] : [], [scene, busy.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Screen foot={<div className="dt-status is-short" role="status"><Check /><b>{d('ofTotal', { count: ready, total: team.parts.length })}</b>
    <button type="button" className="dt-change" disabled={disabled || !changeable} onClick={() => changeable && act('change', { turn: view.turn, paper: changeable.paper, part: changeable.part })}><Icon name="pencil" size={20} />{d('change')}</button></div>}>
    {pieces ? <Tiles parts={parts} className="is-pieces">{at => { const part = parts[at]!; const own = scene?.parts[at];
      return <span className={`dt-piece${part.done ? '' : ' is-busy'}`}>{part.done ? own?.assets.length ? <Piece sessionId={sessionId} part={own} /> : null : <Dots />}<Avatar look={lookOf(state, drawerOf(part))} size={36} /></span>; }}</Tiles>
      : <span className="dt-paper-box is-330"><PlayedDrawing sessionId={sessionId} scenes={shown} label={d('theDrawing')} />
        {busy.length > 0 && <span className="dt-busy-chip">{busy.slice(0, 3).map(part => <Avatar key={part.part} look={lookOf(state, drawerOf(part))} size={28} />)}<Dots /></span>}</span>}
    <p className="dt-line is-21">{d('partIn')}</p>
  </Screen>;
}
/** One piece of the paper on its own, while the team cannot see each other's. A piece this phone may not see stays white. */
function Piece({ sessionId, part }: { sessionId: string; part: PaperPart & { assets: string[] } }) {
  const scenes = useMemo(() => [{ paper: 0, parts: [part] }], [part.assets.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const pictures = useScenes(sessionId, scenes)[0]?.parts[0]?.pictures ?? [];
  return <svg viewBox={`${part.x} ${part.y} ${part.w} ${part.h}`} aria-hidden="true">{pictures[0] && <Strokes strokes={pictures[0].strokes} />}</svg>;
}

/** The whole paper plays after a scene (07); drawn blind, its pieces click together first and how well they fit is shown (32). */
function SceneReady({ state, stage, view, own }: Phone & { own: Own }) {
  const settings = settingsOf(stage); const sessionId = state.view.sessionId; const mine = view.teams.find(team => team.teamId === own.teamId)?.parts.find(part => drawerOf(part) === state.selfPlayerId);
  const now = own.scenes.filter(scene => mine ? scene.paper === mine.paper : true).slice(mine ? 0 : -1); const last = view.turn + 1 >= view.turns; const next = own.next; const blind = settings.sees !== 'everything' && settings.way === 'paper';
  const all = settings.way === 'each' ? own.scenes : now; const lines = blind ? now[0]?.lines : undefined;
  const steps = <span className="dt-steps" aria-hidden="true">{Array.from({ length: Math.min(view.turns, view.turn + 2) }, (_, at) => <i key={at} className={at === Math.min(view.turns - 1, view.turn + 1) ? 'is-now' : undefined} />)}</span>;
  const nextParts = next ? partsLike(next, view, own) : [];
  const map = next && nextParts.length > 1 ? <Tiles parts={nextParts} className="is-map">{at => <i className={nextParts[at]!.x === next.x && nextParts[at]!.y === next.y ? 'is-you' : undefined} />}</Tiles> : null;
  return <Screen foot={<div className="dt-status is-next" role="status">{blind && map}<b>{last ? d('showStarts') : blind && next ? d('nextPlace', { place: placeName(next) }) : d('sceneStarts', { n: view.turn + 2 })}</b>{view.turns > 1 && steps}</div>}>
    {all.length > 0 && <span className={`dt-paper-box ${blind ? 'is-320' : 'is-330'}`}>{blind && now[0] && !calm() ? <Snap sessionId={sessionId} scene={now[0]} /> : <PlayedDrawing sessionId={sessionId} scenes={all} label={d('theDrawing')} />}</span>}
    {typeof lines === 'number' ? <p className="dt-fit"><b>{lines}%</b> <span>{d('linesUp')}</span></p> : <p className="dt-line">{view.turns > 1 ? d('sceneReady', { n: view.turn + 1 }) : d('drawingReady')}</p>}
    {!blind && next && map && <div className="dt-next">{map}<span><small>{d('next')}</small><b>{placeYours(next)}</b></span></div>}
  </Screen>;
}
/** The paper of the next turn, cut as it was: only which part is yours changes. */
const partsLike = (next: PaperPart & { paper: number }, view: DrawTogetherView, own: Own): PaperPart[] => {
  const parts = view.teams.find(team => team.teamId === own.teamId)?.parts ?? []; const papers = [...new Set(parts.map(part => part.paper))].map(paper => parts.filter(part => part.paper === paper));
  return papers.find(list => list.some(part => part.x === next.x && part.y === next.y && part.w === next.w && part.h === next.h)) ?? [next];
};
/** The pieces fly in from the corners and become one paper, then it plays. */
function Snap({ sessionId, scene }: { sessionId: string; scene: Own['scenes'][number] }) {
  const [whole, setWhole] = useState(false); useEffect(() => { const timer = setTimeout(() => setWhole(true), 620 + 120 * scene.parts.length + 200); return () => clearTimeout(timer); }, [scene.paper]); // eslint-disable-line react-hooks/exhaustive-deps
  if (whole) return <PlayedDrawing sessionId={sessionId} scenes={[scene]} label={d('theDrawing')} />;
  return <Tiles parts={scene.parts} className="is-snap">{at => { const part = scene.parts[at]!; const from = (start: number, length: number) => start + length / 2 < 499 ? '-60px' : start + length / 2 > 501 ? '60px' : '0px';
    return <span className="dt-snap" style={{ '--dx': from(part.x, part.w), '--dy': from(part.y, part.h), animationDelay: `${at * 120}ms` } as CSSProperties}><Piece sessionId={sessionId} part={part} /></span>; }}</Tiles>;
}

/** Your drawing is on (08): the bet. */
function Bet({ state, stage, view, own, offset, act, disabled }: Phone & { own: Own }) {
  const [bet, tap] = useTap(own.bet); const points = settingsOf(stage).points.bet; const others = view.teams.filter(team => team.teamId !== own.teamId);
  const choice = (yes: boolean) => <button type="button" role="radio" aria-checked={bet === yes} className={bet !== null && bet !== yes ? 'is-dim' : undefined} disabled={disabled} onClick={() => { tap(yes); act('bet', { show: view.show, yes }); }}>
    <span className={yes ? 'is-ok' : 'is-bad'}><Icon name={yes ? 'check' : 'x'} size={26} /></span><b>{d(yes ? 'yes' : 'no')}</b></button>;
  return <Screen foot={<div className="dt-status is-team" role="status">{others.length === 1 && <TeamLetter stage={stage} teamId={others[0]!.teamId} />}<b>{others.length === 1 ? d('guessing', { name: others[0]!.name }) : d('othersGuessing')}</b><Dots /></div>}>
    <PlayedDrawing className="is-300" sessionId={state.view.sessionId} scenes={view.film?.scenes ?? []} startedAt={view.playedAt} offset={offset} label={d('theDrawing')} />
    <h3 className="dt-title is-24">{d('willThey')}</h3>
    <div className="dt-bets" role="radiogroup" aria-label={d('willThey')}>{choice(true)}{choice(false)}</div>
    {points > 0 && <p className="dt-line is-small">{d('betRight', { points })}</p>}
  </Screen>;
}

/** Write a guess (09), then choose with the team which one goes (10). */
function Guess({ state, stage, view, own, team, offset, remaining, act, disabled }: With) {
  const me = state.selfPlayerId!; const mine = own.guesses.find(guess => guess.playerId === me)?.text ?? null; const chooses = teamChooses(view, settingsOf(stage), remaining);
  const drawer = view.teams.find(entry => entry.teamId === view.film?.teamId)?.name ?? ''; const label = drawingOf(drawer); const sessionId = state.view.sessionId;
  const [text, setText] = useState(mine ?? ''); const [again, setAgain] = useState(false); const [vote, tap] = useTap(own.votes.find(entry => entry.playerId === me)?.forId ?? null);
  const present = team.members.filter(id => !team.away.includes(id));
  const [sent, setSent] = useState<string | null>(null); useEffect(() => { setSent(null); }, [mine]);
  if (chooses) {
    const votes = [...own.votes.filter(entry => entry.playerId !== me), ...(vote ? [{ playerId: me, forId: vote }] : [])];
    return <Screen top foot={<div className="dt-status" role="status">{vote && <Check />}<Faces state={state} done={votes.map(entry => entry.playerId)} total={present.length} /><b>{d('mostVotes')}</b></div>}>
      <div className="dt-which"><PlayedDrawing className="is-116" sessionId={sessionId} scenes={view.film?.scenes ?? []} startedAt={view.playedAt} offset={offset} label={label} /><h3>{d('whichSend')}</h3></div>
      <div className="dt-guesses" role="radiogroup" aria-label={d('whichSend')}>{own.guesses.map(guess => <button key={guess.playerId} type="button" role="radio" aria-checked={vote === guess.playerId} disabled={disabled} onClick={() => { tap(guess.playerId); act('vote', { show: view.show, playerId: guess.playerId }); }}>
        <Avatar look={lookOf(state, guess.playerId)} size={42} /><b>{guess.text}</b><Votes state={state} ids={votes.filter(entry => entry.forId === guess.playerId).map(entry => entry.playerId)} size={30} /></button>)}</div>
    </Screen>;
  }
  const written = sent ?? mine;
  if (written && !again) return <Screen foot={<div className="dt-status is-short" role="status"><Check /><b>{d('ofTotal', { count: Math.max(team.wrote.length, 1), total: present.length })}</b>
    <button type="button" className="dt-change" onClick={() => { setText(written); setAgain(true); }}><Icon name="pencil" size={20} />{d('change')}</button></div>}>
    <PlayedDrawing className="is-250" sessionId={sessionId} scenes={view.film?.scenes ?? []} startedAt={view.playedAt} offset={offset} label={label} />
    <Card label={<><Avatar look={lookOf(state, me)} size={24} />{d('guessLabel')}</>} text={written} />
  </Screen>;
  const send = () => { const value = text.trim(); if (!value || disabled) return; setSent(value); setAgain(false); act('guess', { show: view.show, text: value }); };
  return <form className="dt-form" onSubmit={event => { event.preventDefault(); send(); }}><Screen foot={<button type="submit" className="dt-button" disabled={disabled || !text.trim()}><Icon name="send" size={24} />{d('send')}</button>}>
    <span className="dt-ask"><PlayedDrawing className="is-330" sessionId={sessionId} scenes={view.film?.scenes ?? []} startedAt={view.playedAt} offset={offset} label={label} /><h3 className="dt-title is-25">{d('whatIs')}</h3></span>
    <label className="dt-input"><input aria-label={d('guessLabel')} value={text} maxLength={60} autoComplete="off" enterKeyHint="send" onChange={event => setText(event.target.value)} /></label>
  </Screen></form>;
}
const Card = ({ label, text, idea = false }: { label: ReactNode; text: string; idea?: boolean }) => <div className={`dt-card${idea ? ' is-idea' : ''}`}><span>{label}</span><b>{text}</b></div>;

/** The guess is sent (11): the host decides, or the team that drew. */
function Sent({ state, stage, view, own, offset }: Phone & { own: Own }) {
  const sent = view.sent?.find(entry => entry.teamId === own.teamId); const drawers = view.teams.find(team => team.teamId === view.film?.teamId); const self = settingsDecide(stage, view);
  return <Screen foot={<div className="dt-status is-wait" role="status"><Check /><b>{self ? d('teamDeciding', { name: drawers?.name ?? '' }) : d('hostDeciding')}</b><Dots /></div>}>
    <PlayedDrawing className="is-250" sessionId={state.view.sessionId} scenes={view.film?.scenes ?? []} startedAt={view.playedAt} offset={offset} label={d('theDrawing')} />
    {!own.drew && <Card label={<>{sent?.byId && <Avatar look={lookOf(state, sent.byId)} size={24} />}{d('teamGuess')}</>} text={sent?.text ?? d('noGuess')} />}
  </Screen>;
}

const VERDICT: Record<DrawVerdict, { icon: 'check' | 'equal' | 'x'; tone: 'ok' | 'ac' | 'bad'; name: 'got' | 'close' | 'not' }> = { got: { icon: 'check', tone: 'ok', name: 'got' }, close: { icon: 'equal', tone: 'ac', name: 'close' }, no: { icon: 'x', tone: 'bad', name: 'not' } };
export const verdictMark = (verdict: DrawVerdict) => VERDICT[verdict];
/** Without a host (36): the team that drew says whether each guess is right, one after the other. */
function Decide({ state, stage, view, own, act, disabled }: Phone & { own: Own }) {
  const me = state.selfPlayerId!; const open = (view.sent ?? []).filter(entry => entry.text !== null); const mine = (teamId: string) => own.verdicts.find(vote => vote.playerId === me && vote.teamId === teamId)?.verdict ?? null;
  const [at, setAt] = useState<string | null>(null); const now = open.find(entry => entry.teamId === at) ?? open.find(entry => !mine(entry.teamId)) ?? open.at(-1);
  const [vote, tap] = useTap(now ? mine(now.teamId) : null); if (!now) return <Sent {...{ state, stage, view, own, act, disabled, offset: 0, remaining: null, live: undefined as never }} />;
  const name = view.teams.find(team => team.teamId === now.teamId)?.name ?? '';
  return <Screen top foot={<p className="dt-note is-foot"><Icon name="users" size={18} />{d('drawersDecide')}</p>}>
    <Idea text={own.idea} /><Card label={<><TeamLetter stage={stage} teamId={now.teamId} className="is-24" />{guessOf(name)}</>} text={now.text!} />
    {open.length > 1 && <span className="dt-which-team">{open.map(entry => <button key={entry.teamId} type="button" aria-pressed={entry === now} aria-label={view.teams.find(team => team.teamId === entry.teamId)?.name} onClick={() => setAt(entry.teamId)}><TeamLetter stage={stage} teamId={entry.teamId} />{mine(entry.teamId) && <Icon name="check" size={14} />}</button>)}</span>}
    <h3 className="dt-title is-right">{d('isRight')}</h3>
    <div className="dt-verdicts" role="radiogroup" aria-label={d('isRight')}>{(['got', 'close', 'no'] as const).map(verdict => { const mark = VERDICT[verdict]; const voters = [...own.verdicts.filter(entry => entry.playerId !== me && entry.teamId === now.teamId && entry.verdict === verdict).map(entry => entry.playerId), ...(vote === verdict ? [me] : [])];
      return <button key={verdict} type="button" role="radio" aria-checked={vote === verdict} disabled={disabled} onClick={() => { tap(verdict); act('verdict', { show: view.show, teamId: now.teamId, verdict }); }}>
        <span className={`is-${mark.tone}`}><Icon name={mark.icon} size={28} /></span><b>{d(mark.name)}</b><Votes state={state} ids={voters} size={32} /></button>; })}</div>
  </Screen>;
}

/** The answer (12, 13, 14, 35): right, close or not, the points, the guess and the idea, and how the teams stand. */
function Answered({ state, stage, view, own, offset }: Phone & { own: Own }) {
  const answer = view.answers[Math.min(view.show, view.answers.length - 1)]; if (!answer) return <Quiet>{d('drawingReady')}</Quiet>;
  const drew = answer.teamId === own.teamId; const mine = answer.guesses.find(guess => guess.teamId === own.teamId); const settings = settingsOf(stage);
  const verdict: DrawVerdict = drew ? (answer.guesses.some(guess => guess.verdict === 'got') ? 'got' : answer.guesses.some(guess => guess.verdict === 'close') ? 'close' : 'no') : mine?.verdict ?? 'no';
  const mark = VERDICT[verdict]; const points = drew ? answer.points : mine?.points ?? 0; const names = (teamId: string) => view.teams.find(team => team.teamId === teamId)?.name ?? '';
  const others = answer.guesses.filter(guess => guess.teamId !== own.teamId);
  return <Screen glow={mark.tone} className="is-answer" foot={<TeamBars state={state} stage={stage} view={view} />}>
    {drew ? <PlayedDrawing className="is-210" sessionId={state.view.sessionId} scenes={answer.scenes} startedAt={view.playedAt} offset={offset} label={d('theDrawing')} /> : <span className={`dt-verdict is-${mark.tone}`}><Icon name={mark.icon} size={58} /></span>}
    <p className="dt-line" role="status">{d(drew ? ({ got: 'theyGot', close: 'theyClose', no: 'theyNot' } as const)[verdict] : ({ got: 'youGot', close: 'youClose', no: 'youNot' } as const)[verdict])}</p>
    {points > 0 && <b className="dt-points">+{points}</b>}
    {drew && own.betWon && settings.points.bet > 0 && <p className="dt-line is-small is-ok">{d('betWon', { points: settings.points.bet })}</p>}
    {drew ? others.length === 1 ? <Card label={<><TeamLetter stage={stage} teamId={others[0]!.teamId} className="is-24" />{guessOf(names(others[0]!.teamId))}</>} text={others[0]!.text ?? d('noGuess')} />
      : <ul className="dt-all">{others.slice(0, 4).map(guess => <li key={guess.teamId}><TeamLetter stage={stage} teamId={guess.teamId} className="is-24" /><b>{guess.text ?? d('noGuess')}</b><span className={`is-${VERDICT[guess.verdict].tone}`}><Icon name={VERDICT[guess.verdict].icon} size={18} /></span></li>)}</ul>
      : <><Card label={<>{mine?.byId && <Avatar look={lookOf(state, mine.byId)} size={24} />}{d('yourGuess')}</>} text={mine?.text ?? d('noGuess')} />
        <Card idea label={<><Icon name="brush" size={18} />{d('idea')}</>} text={answer.idea} /></>}
  </Screen>;
}
/** The teams' points, with what this round brought so far, as bars in their colours. */
export function TeamBars({ state, stage, view }: { state: RoomSnapshot; stage: Stage; view: DrawTogetherView }) {
  if (!state.settings.showScores) return null;
  const rows = view.teams.map(team => ({ teamId: team.teamId, name: team.name, color: teamView(stage, team.teamId)?.color ?? 'var(--r-accent)',
    total: BigInt(state.view.teamStandings.find(row => row.teamId === team.teamId)?.amountMilli ?? '0') + BigInt(stage.revealed ? 0 : team.earned) * 1000n })).sort((a, b) => a.total === b.total ? 0 : a.total > b.total ? -1 : 1);
  const top = Number(rows[0]?.total ?? 0n); const mine = view.own?.teamId; const shown = rows.length <= 3 ? rows : [...rows.slice(0, 3), ...rows.slice(3).filter(row => row.teamId === mine)].slice(rows.findIndex(row => row.teamId === mine) > 2 ? 1 : 0);
  if (top <= 0) return null;
  return <div className="dt-bars">{shown.map(row => <span key={row.teamId}><TeamLetter stage={stage} teamId={row.teamId} className="is-30" /><span className="visually-hidden">{row.name}</span><i><i style={{ width: `${Math.max(0, Number(row.total) / top) * 96}%`, background: row.color }} /></i><b>{wholePoints(row.total)}</b></span>)}</div>;
}
