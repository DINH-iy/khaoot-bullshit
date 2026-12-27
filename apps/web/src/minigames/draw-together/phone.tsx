import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { DrawPartView, DrawTogetherView, PaperPart, Stroke } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { Avatar } from '../../players/avatar.js';
import { Icon } from '../../presentation/icons.js';
import { Strokes } from '../../drawing/drawing-view.js';
import { calm, PlayedDrawing, useScenes } from './paper.js';
import { flat, PartPad, type PadMate } from './part-pad.js';
import { Answered } from './phone-answer.js';
import { Dots, drawerOf, lookOf, nameOf, settingsDecide, useTap, type Own, type Phone, type Team, type With } from './phone-parts.js';
import { Bet, Decide, Guess, Pick, Sent } from './phone-steps.js';
import { useTogetherLines, type PartKey } from './live-lines.js';
import { placeName, placeYours, say as d, settingsOf, type Stage } from './words.js';
import './draw-together.css';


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
const Quiet = ({ children }: { children: ReactNode }) => <Screen><p className="dt-line">{children}</p></Screen>;
function Screen({ children, foot, glow, top = false, className = '' }: { children: ReactNode; foot?: ReactNode; glow?: 'ok' | 'ac' | 'bad'; top?: boolean; className?: string }) {
  return <div className={`dt-phone${glow ? ` is-${glow}` : ''}${className ? ` ${className}` : ''}`}><div className={`dt-body${top ? '' : ' is-centred'}`}>{children}</div>{foot && <div className="dt-foot">{foot}</div>}</div>;
}
const Idea = ({ text }: { text: string | null }) => text ? <p className="dt-idea"><Icon name="brush" size={22} /><b>{text}</b></p> : null;
const Check = () => <span className="dt-check"><Icon name="check" size={22} /></span>;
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
