import type { CSSProperties, ReactNode } from 'react';
import type { MinigameKey, RoomSnapshot } from '@party/contracts';
import { Members, People, Pic, TeamTile } from '../before-results/parts.js';
import { howItWorks } from '../minigames/shared/frame/how-steps.js';
import { GAME_COVERS } from '../presentation/game-covers.js';
import { gameName } from '../presentation/game-names.js';
import { formatPoints } from '../room/results.js';
import { rightOf } from './right.js';
import type { Entrant, Stage } from '../results/model.js';
import { at, f, Face, More, u, Words } from '../results/parts.js';
import { seat, tile } from '../results/rounds/shared.js';
import { decimal, signed } from '../results/words.js';
import { BIG_ROW, gridOf, MOST_DOTS, roomy, rowScale } from './layout.js';
import { isKnowing, leadOf, rightAnswer, sceneKind, scoredOf, whereInGame, type Scored, type Step } from './model.js';
import { FullCrown, Line, Moment, Pop, Rays } from './parts.js';
import { momentText as t } from './words.js';

// The steps of a scene as the shared screen shows them (page 65): the title card, who got it right, the points and the leader.

export type SmallStep = 'title' | 'right' | 'points' | 'leader';
export const isSmallStep = (name: string): name is SmallStep => ['title', 'right', 'points', 'leader'].includes(name);
export interface StepProps { state: RoomSnapshot; stage: Stage; step: Step; /** What the maker wrote in place of the standard words. */ own: { heading?: string | undefined; line?: string | undefined };
  /** Puts the words on the screen: as they are, or in the editor as a field. */ words: (part: 'heading' | 'line', shown: string) => ReactNode; /** The scene has a round graphic behind it: no rays of its own. */ backdrop: boolean }

/** The heading of a step after the reveal, and the maker's own small line over it. */
const Heading = ({ top, size, text, own, words }: { top: number; size: number; text: string } & Pick<StepProps, 'own' | 'words'>) => <>
  {own.line && <span className="sm-own-line" style={at(320, 44, 800, 36)}>{words('line', own.line)}</span>}
  <Line as="h2" id="step-heading" top={top} size={size}>{words('heading', own.heading ?? text)}</Line></>;
const Name = ({ children, size, muted = false, width }: { children: ReactNode; size: number; muted?: boolean; width?: number }) => <b className="res-cut" style={{ maxWidth: width ? u(width) : '100%', fontSize: f(size), fontWeight: 700, lineHeight: 1.15, ...(muted ? { color: 'var(--m)' } : {}) }}>{children}</b>;

function TitleCard({ state, stage, step, own, words }: StepProps) {
  const game = stage.kind === 'minigame' ? stage.minigame?.game as MinigameKey | undefined : undefined; const kind = sceneKind(stage);
  const icon = game ? GAME_COVERS[game].icon : kind.icon; const tint = game ? howItWorks(game, stage.minigame?.settings as Record<string, unknown>, false).tint : kind.tint;
  const title = own.heading ?? (game ? stage.prompt.trim() || gameName(game) : kind.name); const where = whereInGame(state, step);
  return <Moment icon={icon} name={where?.text ?? state.view.title} words={`${title} ${own.line ?? ''}`} tint={`var(--a${tint})`} paused={state.view.status === 'PAUSED'}>
    <span className="sm-middle" style={at(520, 96, 400, 360)}><Pop><span className="sm-kind be-sway"><Pic name={icon} size={190} /></span></Pop></span>
    <Line as="h2" id="step-heading" top={own.line ? 484 : 500} size={own.line ? 116 : 130}>{words('heading', title)}</Line>
    {own.line && <span className="sm-own-line" style={at(64, 622, 1312, 60)}>{words('line', own.line)}</span>}
    {where?.at && <Progress {...where.at} />}
  </Moment>;
}
/** How far the game is: a dot per scene, or a line that fills. */
function Progress({ number, count }: { number: number; count: number }) {
  if (count > MOST_DOTS) return <span className="sm-far" aria-hidden="true" style={at(420, 721, 600, 20)}><i style={{ transform: `scaleX(${Math.min(1, number / count)})` }} /></span>;
  return <span className="sm-dots" aria-hidden="true" style={at(320, 716, 800, 30)}>{Array.from({ length: count }, (_, index) => <i key={index} className={index + 1 === number ? 'is-now' : index + 1 < number ? 'is-done' : ''} />)}</span>;
}

function RightStep({ state, stage, step, own, words }: StepProps) {
  // Somebody who left is not in it.
  const { right: all, times } = rightOf(step, stage); const right = all.filter(award => state.players.some(player => player.id === award.playerId)); const answer = rightAnswer(stage, step); const knew = isKnowing(stage); const paused = state.view.status === 'PAUSED';
  const people = right.map(award => ({ award, entrant: seat(state, stage, { playerId: award.playerId }) })); const count = people.length; const prompt = stage.prompt.trim() || state.view.title;
  if (!count) {
    const text = t(knew ? 'knewNobody' : 'didNobody'); const everyone = state.players.map(player => ({ entrant: seat(state, stage, { playerId: player.id }), out: false }));
    return <Moment icon={sceneKind(stage).icon} name={prompt} words={`${text} ${own.heading ?? ''}`} paused={paused}><Heading top={84} size={92} text={text} own={own} words={words} />
      {answer && <Pop className="sm-answer" style={{ ...at(280, 230, 880, 210), background: tile(answer.index) }}><Pic name="check" size={110} /><span className="be-label"><Words text={answer.text} width={680} height={190} largest={110} smallest={26} left line={1.04} /></span></Pop>}
      <People people={everyone} box={answer ? [64, 480, 1312, 270] : [64, 230, 1312, 500]} face={answer ? 150 : 190} gap={76} name={26} /></Moment>;
  }
  const text = count === 1 ? t(knew ? 'knewOne' : 'didOne', { name: people[0]!.entrant.name }) : count <= 4 ? t(knew ? 'knewFew' : 'didFew') : t(knew ? 'knewMany' : 'didMany', { count });
  const value = ({ award }: typeof people[number], size: number) => times && award.ms !== undefined ? <span className="sm-time" style={{ fontSize: f(size) }}><Pic name="timer" size={size} />{t('seconds', { seconds: decimal(award.ms / 1000, 1) })}</span>
    : <b className="sm-pill" style={{ height: f(size * 1.4), padding: `0 ${f(size * .5)}`, fontSize: f(size) }}>{signed(award.amountMilli)}</b>;
  const big = count <= BIG_ROW.right; const sizes = people.map((_, index) => index === 0 ? 300 : index === 1 ? 220 : 200); const s = rowScale(sizes, 90); const grid = gridOf(count, 1312, 580, { width: 150, height: 121, gapX: 10, gapY: 14 }, roomy(count, 21, 1.35), .6);
  return <Moment icon={answer ? 'check' : sceneKind(stage).icon} name={answer?.text ?? prompt} words={`${text} ${own.heading ?? ''}`} paused={paused}>
    <Heading top={big ? 84 : 72} size={big ? 92 : 80} text={text} own={own} words={words} />
    {big ? <div className="sm-row is-low" style={{ ...at(64, 230, 1312, 500), gap: u(90 * s), paddingBottom: u(30) }}>{people.map((who, index) => { const size = sizes[index]! * s; const letters = (index ? 36 : 44) * Math.max(.6, s);
      return <Pop key={who.entrant.key} index={index} className="sm-person" style={{ gap: u(12), width: u(size) }}><span className={index ? '' : 'be-hop'}><Face entrant={who.entrant} size={size} /></span><Name size={letters} width={size + 80 * s}>{who.entrant.name}</Name>{value(who, (index ? 30 : 38) * Math.max(.6, s))}</Pop>; })}</div>
    : <div className="sm-grid" style={{ ...at(64, 176, 1312, 580), gap: `${u(14 * grid.scale)} ${u(10 * grid.scale)}` }}>{people.slice(0, grid.shown).map((who, index) => <Pop key={who.entrant.key} index={index} className="sm-person" style={{ width: u(150 * grid.scale) }}><Face entrant={who.entrant} size={96 * grid.scale} /><Name size={Math.max(16, 22 * grid.scale)}>{who.entrant.name}</Name></Pop>)}<More count={grid.more} style={{ width: '100%', textAlign: 'center' }} /></div>}
  </Moment>;
}

/** The points a scene gave: they stay in their pill, and a copy flies into the score. */
function Given({ milli, height, letters, fall }: { milli: string; height: number; letters: number; fall: number }) {
  const none = milli === '0'; const words = none ? '0' : signed(milli); const box = { height: f(height), padding: `0 ${f(letters * .54)}`, fontSize: f(letters) };
  return <span className="sm-given"><b className={`sm-pill${none ? ' is-none' : milli.startsWith('-') ? ' is-loss' : ''}`} style={box}>{words}</b>{!none && <b className="sm-pill sm-fly" aria-hidden="true" style={{ ...box, '--fall': u(fall) } as CSSProperties}>{words}</b>}</span>;
}
const Total = ({ total, size }: { total: string; size: number }) => <b className="sm-total sm-bump res-head" style={{ fontSize: f(size) }}>{formatPoints(total)}</b>;

function PointsStep({ state, stage, step, own, words }: StepProps) {
  const { rows, teams } = scoredOf(state, stage, step); const text = t('points'); const many = !teams && rows.length > BIG_ROW.points;
  return <Moment icon="star" name={t('pointsHead')} words={own.heading ?? text} tint="var(--a2)" paused={state.view.status === 'PAUSED'}>
    <Heading top={many ? 64 : 84} size={many ? 76 : 92} text={text} own={own} words={words} />
    {teams ? <TeamPoints rows={rows} /> : many ? <PointCards rows={rows} /> : <PointRow rows={rows} />}
  </Moment>;
}
function PointRow({ rows }: { rows: Scored[] }) {
  const s = rowScale(rows.map(() => 200), 110);
  return <div className="sm-row" style={{ ...at(64, 220, 1312, 540), gap: u(110 * s) }}>{rows.map((row, index) => <Pop key={row.entrant.key} index={index} className="sm-person" style={{ width: u(200 * s) }}>
    <Given milli={row.given} height={92 * s} letters={56 * s} fall={330 * s} /><span style={{ marginTop: u(22 * s) }}><Face entrant={row.entrant} size={200 * s} /></span>
    <span style={{ marginTop: u(12 * s) }}><Total total={row.total ?? '0'} size={84 * s} /></span><Name size={Math.max(20, 30 * s)} muted width={200 * s + 90 * s}>{row.entrant.name}</Name></Pop>)}</div>;
}
function PointCards({ rows }: { rows: Scored[] }) {
  const grid = gridOf(rows.length, 1314, 586, { width: 209, height: 106, gapX: 12, gapY: 14 }, roomy(rows.length, 30, 1.5), .6); const s = grid.scale;
  return <div className="sm-grid" style={{ ...at(64, 160, 1314, 586), gap: `${u(14 * s)} ${u(12 * s)}` }}>{rows.slice(0, grid.shown).map((row, index) => <Pop key={row.entrant.key} index={index} className={`sm-card${row.given.startsWith('-') || row.given === '0' ? '' : ' is-won'}`} style={{ width: u(209 * s), height: u(106 * s), gap: u(5 * s), padding: `0 ${u(9 * s)} 0 ${u(6 * s)}` }}>
    <Face entrant={row.entrant} size={70 * s} /><span className="sm-card-words"><Name size={20 * s} muted>{row.entrant.name}</Name><b className="sm-total" style={{ fontSize: f(32 * s) }}>{formatPoints(row.total ?? '0')}</b></span>
    {row.given !== '0' && <b className={`sm-pill${row.given.startsWith('-') ? ' is-loss' : ''}`} style={{ height: f(30 * s), padding: `0 ${f(10 * s)}`, fontSize: f(20 * s) }}>{signed(row.given)}</b>}</Pop>)}<More count={grid.more} style={{ width: '100%', textAlign: 'center' }} /></div>;
}
function TeamPoints({ rows }: { rows: Scored[] }) {
  // Up to four teams beside each other; more in two rows.
  const across = rows.length > 4 ? Math.ceil(rows.length / 2) : Math.max(2, rows.length); const down = rows.length > 4 ? 2 : 1; const width = (1312 - 32 * (across - 1)) / across; const height = (520 - 24 * (down - 1)) / down; const stacked = across > 2 && down === 1; const s = Math.min(1, width / 420, height / (stacked ? 620 : 520));
  return <>{rows.map((row, index) => <Pop key={row.entrant.key} index={index} className="sm-team" style={{ ...at(rows.length === 1 ? 400 : 64 + index % across * (width + 32), 220 + Math.floor(index / across) * (height + 24), width, height), background: `color-mix(in srgb, ${row.entrant.team!.color} 32%, var(--s))` }}>
    <Given milli={row.given} height={88 * s} letters={64 * s} fall={150 * s} />{row.total !== null && <Total total={row.total} size={170 * s} />}
    <span className={`sm-team-foot${stacked ? ' is-stacked' : ''}`} style={{ gap: u((stacked ? 6 : 16) * s), marginTop: u(18 * s), padding: `0 ${u(16)}` }}><Members who={{ entrant: row.entrant, out: false }} size={110 * s} gap={16 * s} index={index} most={Math.max(2, Math.floor((width - (stacked ? 110 : 260) * s) / (126 * s)))} /><TeamWord entrant={row.entrant} tileSize={60 * s} letters={40 * s} gap={12 * s} /></span></Pop>)}</>;
}
const TeamWord = ({ entrant, tileSize, letters, gap }: { entrant: Entrant; tileSize: number; letters: number; gap: number }) => <span className="res-row-in" style={{ gap: u(gap) }}><TeamTile who={{ entrant, out: false }} size={tileSize} /><b className="res-cut" style={{ fontSize: f(letters), fontWeight: 700 }}>{entrant.name}</b></span>;

function LeaderStep({ state, stage, step, own, words, backdrop }: StepProps) {
  const lead = leadOf(state, stage, step); const { leaders, teams } = lead; const [first] = leaders; const alone = leaders.length === 1;
  const text = !first ? t('leadNobody') : !alone ? t('leadTie') : lead.fresh ? t(teams ? 'leadTeam' : 'leadNew', { name: first.name }) : t('leadStill', { name: first.name });
  return <Moment icon="crown" name={t('leaderHead')} words={`${text} ${own.heading ?? ''}`} paused={state.view.status === 'PAUSED'}>
    {!backdrop && <Rays />}
    <Heading top={84} size={teams && alone ? 96 : 100} text={text} own={own} words={words} />
    {!first ? <People people={state.players.map(player => ({ entrant: seat(state, stage, { playerId: player.id }), out: false }))} box={[64, 230, 1312, 500]} face={190} gap={76} name={26} />
    : !alone ? <><Together leaders={leaders} /><span className="sm-middle" style={at(420, 660, 600, 100)}><b className="res-head" style={{ fontSize: f(72) }}>{t('each', { points: formatPoints(lead.total) })}</b></span></>
    : teams ? <><TeamInFront team={first} /><span className="sm-row" style={{ ...at(64, 640, 1312, 110), gap: u(40) }}><TeamWord entrant={first} tileSize={84} letters={56} gap={12} /><b className="res-head sm-total" style={{ fontSize: f(84) }}>{formatPoints(lead.total)}</b></span></>
    : <><span className="sm-middle" style={at(470, 200, 500, 460)}><Pop><span className="be-hop"><FullCrown size={170} under={66} /><Face entrant={first} size={330} /></span></Pop></span>
      <span className="sm-row" style={{ ...at(220, 676, 1000, 90), gap: u(40) }}><b className="res-head sm-total" style={{ fontSize: f(80) }}>{formatPoints(lead.total)}</b>
        {lead.next && <span className="sm-behind" style={{ fontSize: f(34) }}><Face entrant={lead.next.entrant} size={64} />{t('behind', { points: formatPoints(lead.next.behind) })}</span>}</span></>}
  </Moment>;
}
/** Everybody who shares the lead beside each other, in rows when there are many. */
function Together({ leaders }: { leaders: Entrant[] }) {
  if (leaders.length > BIG_ROW.tie) {
    const grid = gridOf(leaders.length, 1312, 440, { width: 150, height: 145, gapX: 10, gapY: 10 }, roomy(leaders.length, 21, 1.5), .6); const s = grid.scale;
    return <div className="sm-grid" style={{ ...at(64, 210, 1312, 440), gap: `${u(10 * s)} ${u(10 * s)}` }}>{leaders.slice(0, grid.shown).map((entrant, index) => <Pop key={entrant.key} index={index} className="sm-person" style={{ width: u(150 * s) }}><FullCrown size={40 * s} under={16 * s} /><Face entrant={entrant} size={96 * s} /><Name size={Math.max(16, 22 * s)}>{entrant.name}</Name></Pop>)}<More count={grid.more} style={{ width: '100%', textAlign: 'center' }} /></div>;
  }
  const s = rowScale(leaders.map(() => 260), 120);
  return <div className="sm-row" style={{ ...at(64, 210, 1312, 430), gap: u(120 * s) }}>{leaders.map((entrant, index) => <Pop key={entrant.key} index={index}><span className="be-hop sm-person" style={{ width: u(260 * s), '--w': `${-index * .3}s` } as CSSProperties}><FullCrown size={110 * s} under={46 * s} /><Face entrant={entrant} size={260 * s} /><span style={{ marginTop: u(10), display: 'flex', maxWidth: u(360 * s) }}><Name size={Math.max(22, 40 * s)}>{entrant.name}</Name></span></span></Pop>)}</div>;
}
/** The team in front: every player with a crown. */
function TeamInFront({ team }: { team: Entrant }) {
  const { members } = team.team!; const shown = members.slice(0, members.length > BIG_ROW.team ? BIG_ROW.team - 1 : BIG_ROW.team); const s = rowScale(shown.map(() => 240), 60, members.length > shown.length ? 1180 : 1312);
  return <div className="sm-row" style={{ ...at(64, 220, 1312, 390), gap: u(60 * s) }}>{shown.map((person, index) => <Pop key={person.id} index={index}><span className="be-hop" style={{ '--w': `${-index * .3}s` } as CSSProperties}><FullCrown size={100 * s} under={44 * s} /><Face entrant={{ person, team: null }} size={240 * s} /></span></Pop>)}
    {members.length > shown.length && <b className="res-value" style={{ fontSize: f(50) }}>+{members.length - shown.length}</b>}</div>;
}

/** One of these steps on the shared screen. */
export function StepMoment({ name, ...props }: StepProps & { name: SmallStep }) {
  switch (name) {
    case 'title': return <TitleCard {...props} />;
    case 'right': return <RightStep {...props} />;
    case 'points': return <PointsStep {...props} />;
    case 'leader': return <LeaderStep {...props} />;
  }
}
