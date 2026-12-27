import type { DrawShown, DrawTogetherView, DrawVerdict, RoomSnapshot } from '@party/contracts';
import type { CSSProperties, ReactNode } from 'react';
import { Label, Members, People, Pic, type Waiting } from '../before-results/parts.js';
import { FilmButtons, Paper, useFilm, useScenes } from '../minigames/draw-together/paper.js';
import { bestVerdict, say as d, settingsOf } from '../minigames/draw-together/words.js';
import type { Stage } from '../results/model.js';
import { at, f, Points, u } from '../results/parts.js';
import { floorOf } from './parts.js';
import { fieldPlaces, type Place } from './layout.js';
import { membersOf, Still, Tag, teamOf, Thinking } from './team-parts.js';

// Draw together on the shared screen beside its drawing (canvas page 74): the teams pick behind closed cards, then every
// drawing is guessed, judged and told. While a team picks or draws, nothing here says what.

interface Props { state: RoomSnapshot; stage: Stage; view: DrawTogetherView; offset: number }
type Team = DrawTogetherView['teams'][number];
const MARK = { got: { icon: 'check', className: 'is-ok' }, close: { icon: 'equal', className: 'is-close' }, no: { icon: 'x', className: 'is-bad' } } as const;
const STAMP = { got: 'stampGot', close: 'stampClose', no: 'stampNot' } as const;

/* ── Pick: three closed cards per team, the chosen one turns to a tick ── */
function PickField({ team, who, place, index }: { team: Team; who: Waiting; place: Place; index: number }) {
  const { x, y, width, height } = place; const s = Math.min(1, width / 644, height / 540); const letters = Math.max(20, 34 * s); const cards = 226 * s; const tag = letters * 1.5 + 10; const top = Math.max(14, 34 * s);
  return <div className="res-card" style={{ ...at(x, y, width, height), background: `color-mix(in srgb, ${who.entrant.team?.color ?? 'var(--ac)'} 24%, var(--s))` }}>
    <div className="res-faces" style={{ ...at(0, top, width, cards + 14 * s), gap: u(24 * s), alignContent: 'flex-end', flexWrap: 'nowrap', alignItems: 'flex-end' }}>{[0, 1, 2].map(card => { const chosen = team.chosen && card === 1;
      return <span key={card} className={team.chosen ? undefined : 'be-sway'} style={{ '--w': `${-(index * 3 + card) * .3}s` } as CSSProperties}><span className={`play-idea${chosen ? ' is-chosen' : team.chosen ? ' is-left' : ''}`} style={{ '--team': who.entrant.team?.color, '--up': u(14 * s), width: u(160 * s), height: u(cards), borderRadius: `min(${u(20 * s)}, var(--r))` } as CSSProperties}><Pic name={chosen ? 'check' : 'brush'} size={74 * s} /></span></span>; })}</div>
    <People people={membersOf(who)} box={[20, top + cards + 24 * s, width - 40, height - top - cards - tag - 40 * s - 10]} face={104} gap={34} name={26} />
    <div className="res-column" style={at(20, height - tag - 16 * s, width - 40, tag)}><Tag who={who} tile={letters * 1.5} name={letters} width={width - 40} /></div>
  </div>;
}
function Pick({ state, stage, view }: Props) {
  const places = fieldPlaces(view.teams.length, 216, floorOf(stage, 756), 4);
  return <>{view.teams.map((team, index) => <PickField key={team.teamId} team={team} who={teamOf(state, stage, team.teamId, team.picked)} place={places[index]!} index={index} />)}</>;
}

/* ── The drawing on the left, playing on every screen alike; the scenes of a film are the line under it ── */
function Film({ state, view, offset, line, children }: Props & { line: boolean; children?: ReactNode }) {
  const scenes = useScenes(state.view.sessionId, view.film!.scenes); const film = useFilm(scenes, view.playedAt, offset);
  return <><div className="play-sheet" style={at(64, 130, 780, 540)}><Paper scenes={scenes} film={film} label={d('theDrawing')} /><FilmButtons film={film} /></div>{children}
    {line && scenes.length > 1 && <div className="play-scenes" style={{ ...at(64, 690, 780, 12), gap: u(12) }} aria-hidden="true">{scenes.map((scene, index) => <i key={scene.paper}><i style={{ transform: `scaleX(${index < film.scene ? 1 : index > film.scene ? 0 : film.playing ? film.share : 1})` }} /></i>)}</div>}</>;
}
const Side = ({ children }: { children: ReactNode }) => <div className="play-aside" style={at(884, 130, 492, 626)}>{children}</div>;
const Ask = ({ text, size, top }: { text: string; size: number; top: number }) => <b className="res-head play-what" data-fit="what" role="heading" aria-level={2} style={{ marginTop: u(top), fontSize: f(size) }}>{text}</b>;
const Box = ({ children, gap = 14 }: { children: ReactNode; gap?: number }) => <div className="res-card play-box" style={{ gap: u(gap), padding: `${u(24)} ${u(28)}` }}>{children}</div>;
/** The team that drew, under its drawing. */
const Drew = ({ who, top }: { who: Waiting; top: number }) => <div className="res-row-in" style={{ ...at(64, top, 780, 72), gap: u(28) }}><Tag who={who} tile={51} name={34} width={440} /><Still who={who} size={60} width={300} /></div>;
/** How high a row is when so many teams share what is left of the column, in one column or two. */
const rowsFor = (count: number, room: number, most: number) => { const across = count > 6 ? 2 : 1; const rows = Math.ceil(count / across); return { across, height: Math.min(most, (room - 10 * (rows - 1)) / rows), width: across > 1 ? 241 : 492 }; };
const Rows = ({ across, children }: { across: number; children: ReactNode }) => <div className="play-rows" style={{ gap: u(10), gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}>{children}</div>;
const Row = ({ height, children }: { height: number; children: ReactNode }) => <div className="res-card res-row-in" style={{ boxSizing: 'border-box', gap: u(12), height: u(height), padding: `0 ${u(16)}` }}>{children}</div>;
const Mark = ({ verdict, size }: { verdict: DrawVerdict; size: number }) => <span className={`play-mark ${MARK[verdict].className}`} style={{ width: u(size), height: u(size) }}><Pic name={MARK[verdict].icon} size={size * .62} /></span>;
const Busy = ({ sent, size }: { sent: boolean; size: number }) => sent ? <span className="play-mark is-ok" style={{ width: u(size), height: u(size) }}><Pic name="check" size={size * .62} /></span> : <Thinking size={size * .36} />;

/* ── What is this? ── */
function Guess(props: Props & { drew: Team; others: Team[] }) {
  const { state, stage, drew, others } = props; const teams = others.map(team => ({ team, who: teamOf(state, stage, team.teamId, team.wrote, team.sent) })); const few = teams.length <= 2; const rows = rowsFor(teams.length, 380, 92); const drawers = teamOf(state, stage, drew.teamId);
  return <><Film {...props} line /><Side><Ask text={d('whatIs')} size={84} top={36} /><div className="res-row-in" style={{ gap: u(24), marginTop: u(18) }}><Tag who={drawers} tile={51} name={34} width={250} /><Still who={drawers} size={72} width={220} /></div><i className="play-gap" />
    {few ? teams.map(({ team, who }) => { const s = teams.length > 1 ? .72 : 1; const count = who.entrant.team?.members.length ?? 0; const size = Math.min(104 * s, 436 / Math.min(6, Math.max(1, count)) - 14); return <Box key={team.teamId} gap={10}><span className="res-row-in play-between"><Tag who={who} tile={54 * s} name={36 * s} width={330} /><Busy sent={team.sent} size={44 * s} /></span><Members who={who} size={size} gap={14} /></Box>; })
      : <Rows across={rows.across}>{teams.map(({ team, who }) => { const letters = Math.min(28, rows.height * .38); const wide = rows.across === 1; return <Row key={team.teamId} height={rows.height}><Tag who={who} tile={letters * 1.45} name={letters} width={wide ? 210 : 160} /><i className="play-gap" />{wide && <Members who={who} size={Math.min(52, rows.height * .7)} gap={4} most={3} />}<Busy sent={team.sent} size={letters * 1.2} /></Row>; })}</Rows>}</Side></>;
}
const quoted = (text: string | null) => text === null ? d('noGuess') : d('quote', { text });
/** What a team said, big when it is the only one. */
const Said = ({ who, text, height }: { who: Waiting; text: string | null; height: number }) => <Box gap={6}><Tag who={who} tile={45} name={30} width={436} /><Label text={quoted(text)} width={430} height={height} size={46} left /></Box>;

/* ── Is that right? ── */
function Judge(props: Props & { drew: Team }) {
  const { state, stage, view, drew } = props; const said = view.sent ?? []; const rows = rowsFor(said.length, 360, 100); const own = settingsOf(stage).decides === 'drawers' || view.phaseMs !== null;
  return <><Film {...props} line={false}><Drew who={teamOf(state, stage, drew.teamId)} top={684} /></Film><Side><Ask text={d('isRight')} size={72} top={32} /><i style={{ height: u(16), flex: 'none' }} />
    {said.length === 1 ? <Said who={teamOf(state, stage, said[0]!.teamId)} text={said[0]!.text} height={160} /> : <Rows across={rows.across}>{said.map(entry => <Row key={entry.teamId} height={rows.height}><Letter who={teamOf(state, stage, entry.teamId)} size={Math.min(45, rows.height * .6)} /><Label text={quoted(entry.text)} width={rows.width - 90} height={rows.height - 14} size={30} left /></Row>)}</Rows>}
    <i className="play-gap" /><Box><span className="res-row-in play-between" role="status"><Pic name="crown" size={45} color="var(--ac)" /><b className="play-who" data-fit="decides" style={{ fontSize: f(32) }}>{own ? d('teamDeciding', { name: drew.name }) : d('hostDeciding')}</b><Thinking size={14} /></span></Box></Side></>;
}
const Letter = ({ who, size }: { who: Waiting; size: number }) => <span className="res-row-in" style={{ flex: 'none' }}><span className="be-tile" role="img" aria-label={who.entrant.name} style={{ width: u(size), height: u(size), background: who.entrant.team?.color, fontSize: u(size * .57) }}>{who.entrant.team?.mark}</span></span>;

/* ── The answer ── */
function Answer(props: Props & { drew: Team; answer: DrawShown }) {
  const { state, stage, drew, answer } = props; const verdict = bestVerdict(answer); const one = answer.guesses.length === 1; const drawers = teamOf(state, stage, drew.teamId); const paid = [...answer.guesses, { teamId: answer.teamId, points: answer.points }].filter(entry => entry.points > 0);
  const rows = rowsFor(answer.guesses.length + (answer.points > 0 ? 1 : 0), 372, 92); const letter = Math.min(45, rows.height * .6); const pill = Math.min(30, rows.height * .4);
  return <><Film {...props} line={false}><Drew who={drawers} top={696} /><span className="play-verdict-place" style={at(480, 572, 340, 106)}><b className={`play-verdict ${MARK[verdict].className}`}><span className="res-head" data-fit="stamp" style={{ fontSize: f(54) }}>{d(STAMP[verdict])}</span></b></span></Film>
    <Side><i style={{ height: u(16), flex: 'none' }} /><Box gap={6}><span className="res-row-in" style={{ gap: u(12), color: 'var(--m)', fontSize: f(26), fontWeight: 600 }}><Pic name="brush" size={27} />{d('itWas')}</span><span className="play-idea-words"><Label text={answer.idea} width={430} height={122} size={54} left /></span></Box><i style={{ height: u(18), flex: 'none' }} />
      {one ? <><Said who={teamOf(state, stage, answer.guesses[0]!.teamId)} text={answer.guesses[0]!.text} height={78} /><i className="play-gap" />{paid.length > 0 && <Box gap={16}>{paid.map(entry => <span key={entry.teamId} className="res-row-in play-between"><Tag who={teamOf(state, stage, entry.teamId)} tile={51} name={34} width={290} /><Points milli={String(entry.points * 1000)} size={34} /></span>)}</Box>}</>
        : <Rows across={rows.across}>{answer.guesses.map(guess => <Row key={guess.teamId} height={rows.height}><Letter who={teamOf(state, stage, guess.teamId)} size={letter} /><Label text={quoted(guess.text)} width={rows.width - (rows.across > 1 ? 130 : 220)} height={rows.height - 12} size={rows.across > 1 ? 20 : 28} left /><i className="play-gap" />{guess.points > 0 && rows.across === 1 && <Points milli={String(guess.points * 1000)} size={pill} />}<Mark verdict={guess.verdict} size={letter * .8} /></Row>)}
          {answer.points > 0 && <Row height={rows.height}><Tag who={drawers} tile={letter} name={Math.min(28, rows.height * .36)} width={rows.width - 130} /><i className="play-gap" /><Points milli={String(answer.points * 1000)} size={pill} /></Row>}</Rows>}</Side></>;
}

/** What Draw together shows now, except while the teams draw; null then. */
export function togetherShow(props: Props): { title: string | null; words: string; clock: boolean; body: ReactNode } | null {
  const { view } = props;
  if (view.phase === 'blocked') return { title: null, words: d('needTeams'), clock: false, body: <div className="res-column" style={at(64, 250, 1312, 260)}><b className="res-head" data-fit="alone" style={{ maxWidth: '100%', fontSize: f(72) }}>{d('needTeams')}</b></div> };
  if (view.phase === 'pick') return { title: d('pickTitle'), words: d('pickTitle'), clock: true, body: <Pick {...props} /> };
  if (view.phase !== 'guess' && view.phase !== 'judge' && view.phase !== 'answer') return null;
  const answer = view.phase === 'answer' ? view.answers[view.show] : undefined; const drew = view.teams.find(team => team.teamId === (answer?.teamId ?? view.film?.teamId)); if (!drew || !view.film) return { title: null, words: '', clock: false, body: null };
  if (view.phase === 'guess') return { title: null, words: d('whatIs'), clock: true, body: <Guess key={drew.teamId} {...props} drew={drew} others={view.teams.filter(team => team !== drew)} /> };
  return answer ? { title: null, words: answer.idea, clock: false, body: <Answer key={drew.teamId} {...props} drew={drew} answer={answer} /> } : { title: null, words: d('isRight'), clock: false, body: <Judge key={drew.teamId} {...props} drew={drew} /> };
}
