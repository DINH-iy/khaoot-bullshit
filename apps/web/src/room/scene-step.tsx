import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';
import type { RoomSnapshot, StepOwn } from '@party/contracts';
import { translate, useTexts, type TextKeyOf } from '../i18n/texts.js';
import { ordinal } from '../i18n/ordinal.js';
import { Avatar } from '../players/avatar.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { GameCover } from '../presentation/game-cover.js';
import { formatPoints } from './results.js';
import { roundText } from './question-stage.js';
import { quizReveal } from './reveal-stage.js';
import { SlideImages } from '../presentation/slide-images.js';
import { SlideTextLayer } from '../presentation/scene-text.js';
import './scene-step.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Step = NonNullable<Stage['step']>;
type Player = RoomSnapshot['players'][number];
type T = (key: TextKeyOf<'scene-step'>, values?: Record<string, string | number>) => string;

/**
 * Steps before a scene and after its reveal (canvas page 37, boards ST_parts, ST_before, ST_right, ST_points, ST_leader):
 * screens of their own in the game's look, the intro's before the question and the Results look after the reveal. The
 * Scoreboard after the reveal stays the room's Scoreboard (RTv_scores); How it works stays the explanation (STv_explain).
 * Both get this step's round chip and step dots (StepChips).
 */
export const scoreboardStep = (step: Step | undefined) => step?.side === 'after' && step.name === 'scores';

/** The kind of scene in a word or two, as the title card says it (Quiz, Writing, Challenge…). */
export function sceneKindName(stage: Stage): string {
  const kind = (key: TextKeyOf<'host-room'>) => translate('host-room', key);
  if (stage.kind === 'collect') {
    const input = stage.input?.kind;
    return kind(input === 'text' ? 'kindText' : input === 'drawing' ? 'kindDrawing' : input === 'media' ? 'kindMedia' : input === 'order' ? 'kindOrder' : input === 'number' ? 'kindNumber' : 'kindQuiz');
  }
  return kind(stage.kind === 'challenge' ? 'kindChallenge' : stage.kind === 'vote' ? 'kindVote' : stage.kind === 'minigame' ? 'kindMinigame' : stage.kind === 'duel' ? 'kindDuel'
    : stage.kind === 'whowrote' ? 'kindWhoWrote' : stage.kind === 'aboutplayer' ? 'kindAboutPlayer' : stage.kind === 'mostlikely' ? 'kindMostLikely' : 'kindQuiz');
}

/** The icon of a kind of scene on its title card (Lucide). */
function kindIcon(stage: Stage): IconName {
  if (stage.kind === 'collect') return stage.input?.kind === 'text' ? 'pencil' : stage.input?.kind === 'drawing' ? 'brush' : 'circle-help';
  return stage.kind === 'challenge' ? 'swords' : stage.kind === 'vote' ? 'vote' : stage.kind === 'duel' ? 'swords' : 'circle-help';
}

/** Every step of the scene in order, the question and the reveal in between (the host's list and the step dots). */
// `customBefore`, `customAfter`: the author's own step on that side (owner, 16 Dec 2026).
export type SceneMoment = 'title' | 'first' | 'customBefore' | 'explain' | 'question' | 'reveal' | 'right' | 'points' | 'scores' | 'leader' | 'territory' | 'customAfter';
/** The moment of a step: the scoreboard before is “first”, the author's own step is named by its side. */
export const momentOf = (side: 'before' | 'after', name: string): SceneMoment =>
  (name === 'custom' ? (side === 'before' ? 'customBefore' : 'customAfter') : side === 'before' && name === 'scores' ? 'first' : name) as SceneMoment;
export const BEFORE_MOMENTS: SceneMoment[] = ['title', 'first', 'customBefore', 'explain'];
/** `nowAt`: where `now` is in `moments` (the author's own slides can be there more than once). */
export function sceneMoments(stage: Stage): { moments: SceneMoment[]; now: SceneMoment; nowAt: number } | null {
  const steps = stage.sceneSteps; if (!steps) return null;
  const before = steps.before.map(name => momentOf('before', name));
  const moments: SceneMoment[] = [...before, 'question', 'reveal', ...steps.after.map(name => momentOf('after', name))];
  const step = stage.step;
  const now: SceneMoment = step ? momentOf(step.side, step.name)
    : stage.explain && !stage.explain.auto && steps.before.includes('explain') ? 'explain' : stage.revealed ? 'reveal' : 'question';
  const placed = step?.index !== undefined ? (step.side === 'before' ? step.index : before.length + 2 + step.index) : -1;
  return { moments, now, nowAt: moments[placed] === now ? placed : moments.indexOf(now) };
}

/** Round chip top left, the side with its step dots top right (board ST_parts). The dots count the steps of this side. */
export function StepChips({ stage, screen, fallback, sideOnly = false }: { stage: Stage; screen: boolean; fallback: string; sideOnly?: boolean }) {
  const t = useTexts('scene-step');
  const at = sceneMoments(stage); if (!at) return null;
  const before = BEFORE_MOMENTS.includes(at.now);
  const side = at.moments.filter(moment => BEFORE_MOMENTS.includes(moment) === before && moment !== 'question' && moment !== 'reveal');
  const index = before ? at.nowAt : at.nowAt - (at.moments.indexOf('reveal') + 1);
  const chip = roundText(stage) ?? fallback;
  const label = t(before ? 'beforeSide' : 'afterSide');
  const dots = <span className="st-dots" role="img" aria-label={t('stepOf', { number: index + 1, count: side.length })}>
    {side.map((moment, i) => <span key={`${moment}:${i}`} className={i === index ? 'is-now' : i < index ? 'is-done' : ''} />)}</span>;
  if (!screen) return <div className="st-phone-chips"><span className="st-ell">{chip}</span><span>{label}</span></div>;
  return <>{!sideOnly && <p className="st-chip st-round">{chip}</p>}<p className="st-chip st-side"><span>{label}</span>{dots}</p></>;
}

/** Points as the boards write them: +10, +0, 3,400. */
const plus = (milli: string | bigint) => { const value = BigInt(milli); return `${value < 0n ? '' : '+'}${formatPoints(value.toString())}`; };
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const byAmount = <R extends { amountMilli: string }>(a: R, b: R) => { const d = BigInt(b.amountMilli) - BigInt(a.amountMilli); return d > 0n ? 1 : d < 0n ? -1 : 0; };

/** Who got it right, in the step's order: fastest first on a timed scene unless the author chose most points. */
export function rightOf(step: Step, stage: Pick<Stage, 'teams'>) {
  const order = step.right?.order ?? (step.timed ? 'fastest' : 'points');
  let right: NonNullable<Step['awards']> = (step.awards ?? []).filter(award => BigInt(award.amountMilli) > 0n);
  // A team round that gives its points to the teams: everyone in a team that scored got it right, with their team's points.
  if (!right.length && stage.teams && step.teamAwards?.length) {
    const scored = new Map(step.teamAwards.filter(award => BigInt(award.amountMilli) > 0n).map(award => [award.teamId, award.amountMilli]));
    right = stage.teams.teams.flatMap(team => team.teamId && scored.has(team.teamId) ? team.memberIds.map(playerId => ({ playerId, amountMilli: scored.get(team.teamId!)! })) : []).sort(byAmount);
  }
  if (order === 'fastest') right.sort((a, b) => (a.ms ?? Infinity) - (b.ms ?? Infinity) || byAmount(a, b));
  return { right, order, times: step.right?.times !== false && right.some(award => award.ms !== undefined) };
}

/** The right answer said again when nobody got it (a choice or a number), unless the author left it out. */
function answerText(stage: Stage, step: Step): string | null {
  if (step.right?.answer === false) return null;
  const choice = quizReveal(stage);
  if (choice?.correctChoiceKey) return (stage.input?.kind === 'choice' ? stage.input.options : []).find(option => option.key === choice.correctChoiceKey)?.label ?? null;
  const answer = stage.reveal?.answer;
  return answer?.kind === 'number' && answer.answer !== null ? String(answer.answer) : null;
}

/** The standings, most first: every player in the room, those without points yet at 0. */
function standings(state: RoomSnapshot) {
  const totals = new Map(state.view.standings.map(row => [row.playerId, row.amountMilli]));
  return state.players.map(entry => ({ playerId: entry.id, amountMilli: totals.get(entry.id) ?? '0' })).sort(byAmount);
}

/** A row of a list step (board ST_parts: rank, face or team colour, name, points chip or total). */
function Row({ rank, who, team, name, pts, total, me, top, mates, delay }: { rank: number; who?: Player | undefined; team?: string | undefined; name: string; pts?: string | undefined; total?: string | undefined;
  me?: boolean; top?: boolean; mates?: Player[] | undefined; delay: number }) {
  const zero = pts !== undefined && BigInt(pts) <= 0n;
  return <li className={`st-row${me ? ' is-me' : ''}`} style={{ '--st-delay': `${delay}ms` } as CSSProperties} data-rank={rank}>
    <span className="st-rank">{rank}</span>
    {team ? <span className="st-team" style={{ background: team }} /> : who ? <Avatar look={who.look} size={40} /> : <span className="st-team" />}
    <span className="st-name st-ell">{name}</span>
    {mates && <span className="st-mates">{mates.slice(0, 5).map(mate => <Avatar key={mate.id} look={mate.look} size={28} />)}</span>}
    {pts !== undefined && <span className={`st-pts${zero ? ' is-zero' : top ? ' is-top' : ''}`}>{zero ? '+0' : plus(pts)}</span>}
    {total !== undefined && <span className="st-total">{formatPoints(total)}</span>}
  </li>;
}

/** The phone's own result on a step (board ST_parts, “phone result card”). */
function MeCard({ icon, tone, big, small, pts }: { icon: IconName; tone: 'ok' | 'bad' | 'accent' | 'gold' | 'team'; big: string; small: string; pts?: string | undefined }) {
  return <div className={`st-me is-${tone}`}><span className="st-me-icon"><Icon name={icon} size={26} /></span>
    <span className="st-me-text"><strong className="st-hd">{big}</strong><span>{small}</span></span>
    {pts && <span className="st-pts">{pts}</span>}</div>;
}

/**
 * A step before a scene or after its reveal (board ST_parts): the title card, the scoreboard first, who got it right, the
 * points this round, or the leader, as a screen of its own on the shared screen and every phone (with the phone's own
 * result). The background and round graphic stay while only the content changes (`key` on the content).
 */
export function SceneStepCard({ state, stage, step, screen, backdrop }: { state: RoomSnapshot; stage: Stage; step: Step; screen: boolean; backdrop?: ReactNode }) {
  const t = useTexts('scene-step') as T;
  const player = (id: string) => state.players.find(entry => entry.id === id);
  const self = state.role === 'player' ? state.selfPlayerId : null;
  const name = momentOf(step.side, step.name);
  const content = screen ? <ScreenStep state={state} stage={stage} step={step} name={name} t={t} player={player} />
    : <PhoneStep state={state} stage={stage} step={step} name={name} t={t} player={player} self={self} />;
  const custom = name === 'customBefore' || name === 'customAfter';
  return <section className={`stage-card step-card st st-${custom ? 'custom' : name}${screen ? ' is-screen' : ' is-phone'}`} aria-labelledby="step-heading">
    {backdrop}
    {/* The author's own pictures and text boxes on the step, placed on the screen as on the editor's canvas. */}
    {screen && <><SlideImages images={ownOf(step).slideImages} /><SlideTextLayer boxes={ownOf(step).textBoxes} /></>}
    <StepChips stage={stage} screen={screen} fallback={state.view.title} />
    <div className="st-body" key={name}>{content}</div>
  </section>;
}

/**
 * What the author made their own on the step (StepOwnSchema): a heading and a line in place of the standard ones, and text
 * boxes and pictures over it. The title card keeps its own text and line in its settings; Who got it right with its settings.
 */
export function ownOf(step: Step): StepOwn {
  if (step.name === 'title') return { ...(step.title?.textBoxes ? { textBoxes: step.title.textBoxes } : {}), ...(step.title?.slideImages ? { slideImages: step.title.slideImages } : {}) };
  if (step.name === 'custom') return step.custom ?? {};
  return (step.name === 'right' ? step.right : step.own) ?? {};
}

type StepProps = { state: RoomSnapshot; stage: Stage; step: Step; name: SceneMoment; t: T; player: (id: string) => Player | undefined };

/** The title card's three lines: where the scene is, its big text, the line under it. */
function titleLines(stage: Stage, step: Step, t: T) {
  const scene = step.scene; const minigame = stage.kind === 'minigame';
  const where = scene ? (scene.count ? t(minigame ? 'minigameSceneOf' : 'sceneOf', { number: scene.number, count: scene.count }) : t(minigame ? 'minigameScene' : 'scene', { number: scene.number })) : minigame ? sceneKindName(stage) : '';
  const big = step.title?.text ?? (minigame || stage.kind === 'duel' ? stage.prompt : sceneKindName(stage));
  const line = step.title?.line ?? titleLine(stage.kind, stage.input?.kind, stage.timerMs, t);
  return { where, big, line, minigame };
}

/** The title card's line when the author wrote none: by kind of scene, a minigame its seconds (also the editor's hint). */
export function titleLine(kind: string, input: string | undefined, timerMs: number | null | undefined, t: T = (key, values) => translate('scene-step', key, values)): string {
  if (kind === 'minigame' && timerMs) return t('lineSeconds', { seconds: Math.round(timerMs / 1000) });
  return t(kind === 'challenge' ? 'lineChallenge' : kind === 'vote' ? 'lineVote' : kind === 'collect' && input === 'text' ? 'lineWriting' : kind === 'collect' && input === 'drawing' ? 'lineDrawing' : 'lineQuiz');
}

/**
 * The editor's canvas types a step's heading and line in place (owner, 16 Dec 2026: "On the canvas"): given, it draws
 * each of them (`shown` is what the step shows now). Absent in the room.
 */
export const StepTextEdit = createContext<((part: 'heading' | 'line', shown: string) => ReactNode) | null>(null);

function ScreenStep({ state, stage, step, name, t, player }: StepProps) {
  const editText = useContext(StepTextEdit);
  const words = (part: 'heading' | 'line', shown: string): ReactNode => editText ? editText(part, shown) : shown;
  // The author's own step is its pictures and text boxes (on the card itself); a heading for screen readers.
  if (name === 'customBefore' || name === 'customAfter') return <h2 id="step-heading" className="visually-hidden">{customHeading(step, t)}</h2>;
  if (name === 'title') {
    const { where, big, line, minigame } = titleLines(stage, step, t);
    return <div className="st-title st-in">
      {minigame && stage.minigame ? <span className="st-cover st-pop"><GameCover game={stage.minigame.game as never} /></span>
        : <span className="st-kind st-pop"><Icon name={kindIcon(stage)} size={68} /></span>}
      {where && <span className="st-kick">{where}</span>}
      <h2 id="step-heading" className={`st-hd st-big${big.length > 8 ? ' is-long' : ''}`}>{words('heading', big)}</h2>
      <span className="st-line">{words('line', line)}</span>
    </div>;
  }
  const own = ownOf(step);
  const head = (kick: string, title: string) => <div className="st-head st-in"><span className="st-kick">{words('line', own.line ?? kick)}</span><h2 id="step-heading" className="st-hd">{words('heading', own.heading ?? title)}</h2></div>;
  const afterRound = stage.round ? t('afterRound', { number: stage.round.number }) : t('afterSide');
  if (name === 'first') {
    const rows = standings(state);
    return <>{head(t('beforeSide'), t('scoreboard'))}<List rows={rows.map((row, i) => ({ id: row.playerId, rank: i + 1, who: player(row.playerId), name: player(row.playerId)?.displayName ?? '?', total: row.amountMilli }))} dense /></>;
  }
  if (name === 'right') {
    const { right, order, times } = rightOf(step, stage);
    const kick = right.length ? t(right.length === 1 ? 'rightKickOne' : 'rightKickMany', { count: right.length, order: t(order === 'fastest' ? 'orderFastest' : 'orderPoints') }) : t('afterSide');
    if (!right.length) {
      const answer = answerText(stage, step);
      return <>{head(kick, t('right'))}<div className="st-nobody st-in"><span className="st-nobody-icon st-pop"><Icon name="circle-help" size={64} /></span>
        <span className="st-nobody-text">{t('nobody')}</span>
        {answer && <span className="st-panel st-answer"><span className="st-answer-check"><Icon name="check" size={18} /></span>{t('answerWas', { answer })}</span>}</div></>;
    }
    const shown = right.slice(0, 12); const size = right.length === 1 ? 'is-one' : right.length <= 8 ? 'is-few' : 'is-many';
    return <>{head(kick, t(right.length === 1 ? 'rightOne' : 'right'))}
      <ul className={`st-faces ${size}`}>{shown.map((award, i) => { const who = player(award.playerId); return <li key={award.playerId} className="st-pop" style={{ '--st-delay': `${i * 40}ms` } as CSSProperties}>
        <span className={`st-face${i === 0 && order === 'fastest' ? ' is-first' : ''}`}>{who && <Avatar look={who.look} size={right.length === 1 ? 200 : right.length <= 8 ? 132 : 92} />}
          {i === 0 && order === 'fastest' && <span className="st-zap"><Icon name="zap" /></span>}</span>
        <span className="st-face-name st-ell">{who?.displayName ?? '?'}</span>
        <span className="st-pts">{plus(award.amountMilli)}</span>
        {times && right.length <= 8 && award.ms !== undefined && <span className="st-face-time">{seconds(award.ms)}</span>}
      </li>; })}</ul>
      {right.length > shown.length && <p className="st-more st-panel">{t('moreRight', { count: right.length - shown.length })}</p>}</>;
  }
  if (name === 'points') {
    const teams = teamRows(stage, step, player);
    if (teams) return <>{head(t('teamGame'), t('pointsTitle'))}<List rows={teams} big /></>;
    const rows = pointRows(state, step, player);
    const kick = step.scene ? t('kindQ', { kind: sceneKindName(stage), number: step.scene.number }) : sceneKindName(stage);
    return <>{head(kick, t('pointsTitle'))}<List rows={rows} big={rows.length <= 3} dense={rows.length > 6} moreText={count => t('morePoints', { count })} /></>;
  }
  // The leader: everyone tied for first side by side; in a team round the leading team.
  const leaders = leadersOf(state, stage, step, player);
  return <>{head(afterRound, t(leaders.length > 1 ? 'tied' : 'leader'))}
    <div className={`st-leaders${leaders.length > 1 ? ' is-tie' : ''}${leaders.length > 2 ? ' is-few' : ''}${leaders.length > 4 ? ' is-many' : ''}`}>{leaders.map((leader, i) => <div key={leader.key} className="st-leader st-pop" style={{ '--st-delay': `${i * 120}ms` } as CSSProperties}>
      <span className="st-crowned"><span className="st-crown"><Icon name="crown" size={72} /></span>
        {leader.who ? <Avatar look={leader.who.look} size={leaders.length > 1 ? 180 : 220} /> : <span className="st-team st-team-big" style={{ background: leader.color }} />}</span>
      <span className="st-hd st-leader-name">{leader.name}</span>
      <span className="st-pts is-total">{leaders.length > 1 ? formatPoints(leader.total) : t('pts', { points: formatPoints(leader.total) })}</span>
      <span className="st-panel st-leader-sub">{leader.sub(t)}</span>
    </div>)}</div></>;
}

type ListRow = { id: string; rank: number; who?: Player | undefined; team?: string | undefined; name: string; pts?: string | undefined; total?: string | undefined; me?: boolean; mates?: Player[] | undefined };
/** One column up to 9 rows, two columns up to 18, then “and N more” (board ST_points). */
function List({ rows, big = false, dense = false, moreText }: { rows: ListRow[]; big?: boolean; dense?: boolean; moreText?: (count: number) => string }) {
  const t = useTexts('scene-step') as T;
  const two = rows.length > 9; const shown = rows.slice(0, 18);
  const columns = two ? [shown.slice(0, 9), shown.slice(9)] : [shown];
  const topPts = rows.some(row => row.pts !== undefined && BigInt(row.pts) > 0n);
  return <><div className={`st-list${two ? ' is-two' : big ? ' is-big' : dense ? ' is-dense' : ''}`}>{columns.map((column, c) => <ol key={c} start={c * 9 + 1}>
    {column.map((row, i) => <Row key={row.id} {...row} top={topPts && row.rank === 1} delay={(c * 9 + i) * 40} />)}</ol>)}</div>
    {rows.length > shown.length && <p className="st-more st-panel">{moreText ? moreText(rows.length - shown.length) : t('more', { count: rows.length - shown.length })}</p>}</>;
}

/** Points this round: every player in the room, +0 too (muted), most first. */
function pointRows(state: RoomSnapshot, step: Step, player: (id: string) => Player | undefined, self?: string | null): ListRow[] {
  const given = new Map((step.awards ?? []).map(award => [award.playerId, award.amountMilli]));
  const rows = state.players.map(entry => ({ playerId: entry.id, amountMilli: given.get(entry.id) ?? '0' })).sort(byAmount);
  return rows.map((row, i) => ({ id: row.playerId, rank: i + 1, who: player(row.playerId), name: player(row.playerId)?.displayName ?? '?', pts: row.amountMilli, me: row.playerId === self }));
}

/** A team round's points this round: the teams with their members (board ST_points, teams). */
function teamRows(stage: Stage, step: Step, player: (id: string) => Player | undefined, ownTeam?: string | null): ListRow[] | null {
  if (!stage.teams || !step.teamAwards?.length) return null;
  const given = new Map(step.teamAwards.map(award => [award.teamId, award.amountMilli]));
  return stage.teams.teams.filter(team => team.teamId).map(team => ({ team, amountMilli: given.get(team.teamId!) ?? '0' })).sort(byAmount)
    .map((row, i) => ({ id: row.team.teamId!, rank: i + 1, team: row.team.color, name: row.team.name, pts: row.amountMilli, me: row.team.teamId === ownTeam,
      mates: row.team.memberIds.map(player).filter((mate): mate is Player => Boolean(mate)) }));
}

type Leader = { key: string; who?: Player | undefined; color?: string; name: string; total: string; sub: (t: T) => string };
/** The leader, everyone tied for first, or the leading team in a team round. */
function leadersOf(state: RoomSnapshot, stage: Stage, step: Step, player: (id: string) => Player | undefined): Leader[] {
  const round = new Map((step.awards ?? []).map(award => [award.playerId, award.amountMilli]));
  if (stage.teams && state.view.teamStandings.length) {
    const teams = [...state.view.teamStandings].sort(byAmount); const top = teams[0]!;
    const tied = teams.filter(team => team.amountMilli === top.amountMilli); const second = teams.find(team => team.amountMilli !== top.amountMilli);
    const teamRound = new Map((step.teamAwards ?? []).map(award => [award.teamId, award.amountMilli]));
    return tied.map(team => ({ key: team.teamId, color: team.color, name: team.name, total: team.amountMilli,
      sub: t => leaderSub(t, teamRound.get(team.teamId) ?? '0', tied.length > 1, second ? BigInt(team.amountMilli) - BigInt(second.amountMilli) : null, second?.name) }));
  }
  const rows = standings(state); const top = rows[0]; if (!top) return [];
  const tied = rows.filter(row => row.amountMilli === top.amountMilli); const second = rows.find(row => row.amountMilli !== top.amountMilli);
  return tied.map(row => ({ key: row.playerId, who: player(row.playerId), name: player(row.playerId)?.displayName ?? '?', total: row.amountMilli,
    sub: t => leaderSub(t, round.get(row.playerId) ?? '0', tied.length > 1, second ? BigInt(row.amountMilli) - BigInt(second.amountMilli) : null, second ? player(second.playerId)?.displayName : undefined) }));
}
function leaderSub(t: T, round: string, tie: boolean, gap: bigint | null, nextName: string | undefined): string {
  const thisRound = t('thisRound', { points: plus(round) });
  if (tie) return t('tiedSub', { round: thisRound });
  return gap !== null && nextName ? t('aheadOf', { round: thisRound, points: formatPoints(gap.toString()), name: nextName }) : thisRound;
}

/** Your place in the standings, with who is just above you (the phone's result on Scoreboard first and Leader). */
function placeCard(state: RoomSnapshot, self: string | null | undefined, player: (id: string) => Player | undefined, t: T, lead: 'name' | 'lead') {
  const rows = standings(state); const at = rows.findIndex(row => row.playerId === self); if (at < 0) return null;
  const mine = rows[at]!; const leader = rows[0]!;
  if (mine.amountMilli === leader.amountMilli) {
    const second = rows.find(row => row.amountMilli !== leader.amountMilli);
    // Level with someone else at the top: no gap to name, the card says so.
    if (rows.filter(row => row.amountMilli === leader.amountMilli).length > 1) return <MeCard icon="trophy" tone="gold" big={t('tied')} small={t('ptsOnly', { points: formatPoints(mine.amountMilli) })} />;
    return <MeCard icon="trophy" tone="gold" big={t('inLead')} small={second ? t('ptsAhead', { points: formatPoints(mine.amountMilli), gap: formatPoints((BigInt(mine.amountMilli) - BigInt(second.amountMilli)).toString()) }) : t('ptsOnly', { points: formatPoints(mine.amountMilli) })} />;
  }
  const place = rows.findIndex(row => row.amountMilli === mine.amountMilli) + 1;
  const above = [...rows.slice(0, at)].reverse().find(row => row.amountMilli !== mine.amountMilli)!;
  const small = lead === 'lead' ? t('behindLead', { points: formatPoints(mine.amountMilli), gap: formatPoints((BigInt(leader.amountMilli) - BigInt(mine.amountMilli)).toString()) })
    : t('behindName', { points: formatPoints(mine.amountMilli), gap: formatPoints((BigInt(above.amountMilli) - BigInt(mine.amountMilli)).toString()), name: player(above.playerId)?.displayName ?? '?' });
  return <MeCard icon="list-ordered" tone="accent" big={t('youreNth', { place: ordinal(place) })} small={small} />;
}

/** The author's own step in words: its first text, or “Look at the screen”. */
const customHeading = (step: Step, t: T) => step.custom?.textBoxes?.map(box => box.text.trim()).find(Boolean) ?? t('lookUp');

function PhoneStep({ state, stage, step, name, t, player, self }: StepProps & { self: string | null | undefined }) {
  if (name === 'customBefore' || name === 'customAfter') return <div className="st-title st-in">
    <span className="st-kind st-pop"><Icon name="monitor" size={44} /></span>
    <h2 id="step-heading" className="st-hd st-big is-long">{customHeading(step, t)}</h2>
    <span className="st-line">{t('lookUp')}</span>
  </div>;
  if (name === 'title') {
    const { where, big, minigame } = titleLines(stage, step, t);
    return <div className="st-title st-in">
      {minigame && stage.minigame ? <span className="st-cover st-pop"><GameCover game={stage.minigame.game as never} /></span>
        : <span className="st-kind st-pop"><Icon name={kindIcon(stage)} size={44} /></span>}
      {where && <span className="st-kick">{where}</span>}
      <h2 id="step-heading" className={`st-hd st-big${big.length > 8 ? ' is-long' : ''}`}>{big}</h2>
      <span className="st-line">{t('lookUp')}</span>
    </div>;
  }
  const title = name === 'first' ? t('scoreboard') : name === 'right' ? t(rightOf(step, stage).right.length === 1 ? 'rightOne' : 'right') : name === 'points' ? t('pointsTitle')
    : t(leadersOf(state, stage, step, player).length > 1 ? 'tied' : 'leader');
  const head = <h2 id="step-heading" className="st-hd st-phone-head st-in">{ownOf(step).heading ?? title}</h2>;
  if (name === 'first') {
    const rows = standings(state);
    return <>{head}{placeCard(state, self, player, t, 'name')}<span className="st-sub">{t('topOf', { shown: Math.min(5, rows.length), count: rows.length })}</span>
      <ol className="st-prows">{rows.slice(0, 5).map((row, i) => <Row key={row.playerId} rank={i + 1} who={player(row.playerId)} name={player(row.playerId)?.displayName ?? '?'} total={row.amountMilli} me={row.playerId === self} delay={i * 40} />)}</ol></>;
  }
  if (name === 'right') {
    const { right } = rightOf(step, stage); const at = right.findIndex(award => award.playerId === self);
    const answer = answerText(stage, step) ?? '';
    const card = !right.length ? <MeCard icon="x" tone="bad" big={t('nobodyShort')} small={answer ? t('answerWas', { answer }) : ''} />
      : at >= 0 ? <MeCard icon="check" tone="ok" big={t('youGotIt')} pts={plus(right[at]!.amountMilli)}
          small={right[at]!.ms !== undefined && step.right?.times !== false ? t(at === 0 ? 'fastestYou' : 'nthFastest', { place: ordinal(at + 1), time: seconds(right[at]!.ms!) }) : t('rightOf', { count: right.length })} />
      : self ? <MeCard icon="x" tone="bad" big={t('notThisTime')} small={answer ? t('answerWas', { answer }) : ''} /> : null;
    return <>{head}{card}{right.length > 0 && <span className="st-sub">{t('gotRight', { count: right.length })}</span>}
      {right.length > 0 && <ul className="st-pfaces">{right.slice(0, 10).map(award => { const who = player(award.playerId); return <li key={award.playerId}>{who && <Avatar look={who.look} size={44} />}<span className="st-ell">{who?.displayName ?? '?'}</span></li>; })}</ul>}
      {right.length > 10 && <span className="st-pmore">{t('more', { count: right.length - 10 })}</span>}</>;
  }
  if (name === 'points') {
    const ownTeam = stage.teams?.teams.find(team => team.index === stage.teams!.ownTeamIndex)?.teamId ?? null;
    const teams = teamRows(stage, step, player, ownTeam);
    if (teams) { const mine = teams.find(row => row.me);
      return <>{head}{mine && <MeCard icon="check" tone="team" big={t('teamPlus', { team: mine.name, points: plus(mine.pts ?? '0') })} small={t('yourTeam')} />}
        <span className="st-sub">{t('thisRoundLabel')}</span><ol className="st-prows">{teams.map((row, i) => <Row key={row.id} {...row} mates={undefined} delay={i * 40} />)}</ol></>; }
    const rows = pointRows(state, step, player, self); const mine = rows.find(row => row.me);
    return <>{head}{mine && <MeCard icon="check" tone={BigInt(mine.pts ?? '0') > 0n ? 'ok' : 'bad'} big={t('thisRound', { points: plus(mine.pts ?? '0') })} small={t('nthThisRound', { place: ordinal(mine.rank), count: rows.length })} />}
      <span className="st-sub">{t('thisRoundLabel')}</span><ol className="st-prows">{rows.slice(0, 5).map((row, i) => <Row key={row.id} {...row} top={i === 0} delay={i * 40} />)}</ol>
      {rows.length > 5 && <span className="st-pmore">{t('more', { count: rows.length - 5 })}</span>}</>;
  }
  const leaders = leadersOf(state, stage, step, player);
  return <>{head}{placeCard(state, self, player, t, 'lead')}
    <div className="st-pleaders st-pop">{leaders.map(leader => <div key={leader.key} className="st-pleader">
      <span className="st-crowned">{leader.who ? <Avatar look={leader.who.look} size={72} /> : <span className="st-team st-team-big" style={{ background: leader.color }} />}<span className="st-crown"><Icon name="crown" size={36} /></span></span>
      <span className="st-pleader-text"><span className="st-hd">{leader.name}</span><span className="st-pts is-total">{formatPoints(leader.total)}</span></span></div>)}</div></>;
}
