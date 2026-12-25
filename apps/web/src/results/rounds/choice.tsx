import type { AnswerOption } from '@party/contracts';
import { useLook } from '../../presentation/look.js';
import { AnswerOptionLabel } from '../../presentation/scene-text.js';
import { Icon } from '../../presentation/icons.js';
import { arrival, columns, fitFaces, standing } from '../measure.js';
import type { Answer as GameAnswer, Entrant, Stage } from '../model.js';
import { NobodyResult } from '../cases.js';
import { at, f, Face, More, Person, Points, Small, u, when, Words } from '../parts.js';
import { counted, resultText as t } from '../words.js';
import { everyone, RoundScreen, seat, TeamName, TeamPoints, tile, TileMark, type RoundProps } from './shared.js';

type AnyAnswer = NonNullable<NonNullable<Stage['reveal']>['answer']>;
export type ChoiceAnswer = Extract<Exclude<AnyAnswer, GameAnswer>, { kind: 'choice' }>;
const options = (stage: Stage): AnswerOption[] => stage.input?.kind === 'choice' ? stage.input.options : [];
const rgb = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
/** A style whose accent is (nearly) the colour of this answer: the points on it need the tile's own colours, turned round. */
export const sameColour = (one: string, other: string): boolean => { const [a, b] = [rgb(one), rgb(other)]; return Math.hypot(...a.map((value, at) => value - b[at]!)) < 90; };
const countOf = (answer: ChoiceAnswer, key: string) => answer.counts.find(row => row.choiceKey === key)?.count ?? 0;

/** Who had it right, fastest first, after what the host overruled. A wrong answer of a player is only ever a number. */
export function whoKnew(stage: Stage, answer: ChoiceAnswer): { playerId: string | null; teamId: string | null }[] {
  const right = answer.teamPicks ? answer.teamPicks.filter(pick => pick.choiceKey === answer.correctChoiceKey).map(pick => ({ playerId: null, teamId: pick.teamId })) : (answer.correctIds ?? []).map(playerId => ({ playerId, teamId: null }));
  const verdicts = stage.reveal?.verdicts ?? []; const same = (row: { playerId: string | null; teamId: string | null }) => (who: { playerId: string | null; teamId: string | null }) => row.playerId ? who.playerId === row.playerId : who.teamId === row.teamId;
  return [...right.filter(who => !verdicts.some(verdict => !verdict.correct && same(who)(verdict))), ...verdicts.filter(verdict => verdict.correct && !right.some(same(verdict))).map(({ playerId, teamId }) => playerId ? { playerId, teamId: null } : { playerId: null, teamId })];
}

/** A question with a right answer: its tile opens up with everyone who knew it on it; of a wrong answer only how many chose it (teams stand on theirs). */
export function QuizResult({ state, stage, answer }: RoundProps & { answer: ChoiceAnswer }) {
  const { theme: { colors } } = useLook(); const list = options(stage); const right = list.findIndex(option => option.key === answer.correctChoiceKey); const picks = answer.teamPicks; const knew = whoKnew(stage, answer).map(who => seat(state, stage, who));
  const near = sameColour(colors.accent, colors.answers[right % colors.answers.length] ?? '') ? ' is-near' : '';
  const count = answer.correctIds || picks ? knew.length : countOf(answer, answer.correctChoiceKey ?? ''); const only = picks && knew.length === 1 && picks.length > 1;
  const title = !count ? t('knewNone') : count === 1 ? (knew[0] ? t(only ? 'knewOnly' : 'knewOne', { name: knew[0].name }) : counted('knewMany', { count })) : counted('knewMany', { count });
  const wrong = list.map((option, index) => ({ option, index, count: countOf(answer, option.key), teams: (picks ?? []).filter(pick => pick.choiceKey === option.key && !knew.some(entrant => entrant.team?.id === pick.teamId)).map(pick => seat(state, stage, { playerId: null, teamId: pick.teamId })) })).filter(row => row.index !== right);
  const shown = picks && wrong.some(row => row.teams.length) ? wrong.filter(row => row.teams.length) : wrong; const option = list[right];
  return <RoundScreen state={state} stage={stage} kind="quiz" title={title} look={picks ? { top: 84, size: 76 } : { top: 88, size: 84 }} entrants={knew} facts={option?.label}>
    {!picks && <TeamPoints state={state} stage={stage} />}
    {picks ? <div className={`res-tile res-column res-in${near}`} style={{ ...at(64, 220, shown.length ? 860 : 1312, 510), background: tile(right), '--on': tile(right), ...when(0) } as never}>
      <span className="res-tile-head" style={{ gap: u(22), maxWidth: u(780) }}><TileMark index={right} count={list.length} size={44} />{option && <Words text={option.label} width={700} height={150} largest={64} smallest={22}><AnswerOptionLabel option={option} /></Words>}</span>
      <TeamsRight teams={knew} /></div>
      : <div className={`res-tile res-in${near}`} style={{ ...at(64, 214, shown.length ? 860 : 1312, 520), background: tile(right), '--on': tile(right), ...when(0) } as never}>
        <span className="res-tile-head" style={{ height: u(110), padding: `0 ${u(34)}`, gap: u(22) }}><TileMark index={right} count={list.length} size={44} /><span style={{ flex: 1, minWidth: 0 }}>{option && <Words text={option.label} width={shown.length ? 630 : 1080} height={100} largest={64} smallest={22} left><AnswerOptionLabel option={option} /></Words>}</span>
          <span className="res-tick" style={{ width: u(64), height: u(64) }}><Icon name="check" size={40} /></span></span>
        <Knew people={knew} count={count} width={shown.length ? 800 : 1250} /></div>}
    {picks && shown.some(row => row.teams.length) ? <WrongTeams rows={shown} total={list.length} /> : shown.map((row, index) => { const gap = shown.length > 4 ? 10 : 20; const height = (520 - gap * (shown.length - 1)) / Math.max(1, shown.length); const size = Math.min(1, height / 90);
      return <div key={row.option.key} className="res-tile is-wrong res-row res-in" style={{ ...at(952, 214 + index * (height + gap), 424, height), padding: `0 ${u(28)}`, gap: u(16), '--tile': tile(row.index), ...when(.3 + index * .1) } as never}>
        <TileMark index={row.index} count={list.length} size={26 * size} /><span style={{ flex: 1, minWidth: 0 }}><Words text={row.option.label} width={240} height={height - 6} largest={32 * size} smallest={14} left><AnswerOptionLabel option={row.option} /></Words></span>
        <span className="res-tile-count" style={{ gap: u(12), fontSize: u(Math.max(18, 28 * size)) }}><i style={{ width: u(Math.max(18, 28 * size)), height: u(Math.max(18, 28 * size)) }}><Icon name="user" /></i>{row.count}</span></div>; })}
  </RoundScreen>;
}
function Knew({ people, count, width }: { people: readonly Entrant[]; count: number; width: number }) {
  // Without who (a mixed team round of an older room): only how many.
  if (!people.length) return <span className="res-faces res-tile-room"><span className="res-tile-count" style={{ gap: u(16), fontSize: u(64) }}>{count > 0 && <><i style={{ width: u(64), height: u(64) }}><Icon name="user" /></i>{count}</>}</span></span>;
  const size = standing(people.length, width, 386); const fastest = (index: number) => index === 0 && people.length > 1 && people[0]!.person ? t('labelFastest') : undefined;
  if (size) return <span className="res-faces res-tile-room" style={{ gap: `${u(18)} ${u(size.gap)}`, padding: `0 ${u(30)} ${u(24)}` }}>{people.map((entrant, index) => <Person key={entrant.key} entrant={entrant} width={Math.max(size.face + size.gap - 8, 120)} value={fastest(index)} delay={arrival(index, people.length)} sizes={{ face: size.face, name: size.name, value: size.name * .9, pill: size.pill }} />)}</span>;
  const rest = people.slice(3); const fit = fitFaces(rest.length, width, 170, { largest: 68, gap: 8 });
  return <span className="res-column res-tile-room" style={{ padding: `0 ${u(30)} ${u(14)}` }}><span style={{ display: 'flex', gap: u(60), marginBottom: u(20) }}>{people.slice(0, 3).map((entrant, index) => <Person key={entrant.key} entrant={entrant} width={200} value={fastest(index)} delay={1.5 - index * .2} sizes={{ face: index ? 100 : 124, name: 26, value: 23, pill: 33 }} />)}</span>
    <span className="res-faces" style={{ gap: u(8), width: u(width) }}>{rest.slice(0, fit.shown).map((entrant, index) => <Small key={entrant.key} entrant={entrant} size={fit.size} delay={arrival(index, fit.shown, .3)} />)}<More count={fit.more} /></span></span>;
}
function TeamsRight({ teams }: { teams: readonly Entrant[] }) {
  if (teams.length === 1) { const team = teams[0]!; const people = team.team!.members; const fit = fitFaces(people.length, 780, 130, { largest: 130, gap: 14 });
    return <span className="res-column res-in" style={{ gap: u(18), marginTop: u(44), flex: 'none', ...when(.5) }}><TeamName entrant={team} size={48} /><Members entrant={team} size={fit.size} gap={14} most={8} /><Points milli={team.milli} size={38} /></span>; }
  const height = Math.min(110, 360 / Math.max(1, teams.length)); const scale = height / 110;
  return <span className="res-column" style={{ marginTop: u(26), flex: 'none', alignItems: 'stretch' }}>{teams.map((team, index) => <span key={team.key} className="res-row-in res-in" style={{ height: u(height), gap: u(22), ...when(arrival(index, teams.length)) }}>
    <TeamName entrant={team} size={Math.max(22, 40 * scale)} /><span style={{ flex: 1 }} /><Members entrant={team} size={Math.max(40, 84 * scale)} gap={6} most={5} /><Points milli={team.milli} size={Math.max(20, 28 * scale)} /></span>)}</span>;
}
const Members = ({ entrant, size, gap, most, out = false }: { entrant: Entrant; size: number; gap: number; most: number; out?: boolean }) => { const members = entrant.team?.members ?? []; const shown = members.length > most ? most - 1 : members.length;
  return <span style={{ display: 'flex', alignItems: 'center', gap: u(gap) }}>{members.slice(0, shown).map(person => <Face key={person.id} entrant={{ person, team: null }} size={size} out={out} />)}{members.length > shown && <b className="res-more" style={{ color: 'inherit' }}>+{members.length - shown}</b>}</span>; };
function WrongTeams({ rows, total }: { rows: readonly { option: AnswerOption; index: number; teams: Entrant[] }[]; total: number }) {
  const lines = rows.reduce((sum, row) => sum + row.teams.length, 0); const one = lines === 1; const gap = 16; const room = (510 - gap * (rows.length - 1)) / (rows.length * .7 + lines);
  return <>{rows.map((row, index) => { const above = rows.slice(0, index).reduce((sum, other) => sum + (.7 + other.teams.length) * room + gap, 0); const height = (.7 + row.teams.length) * room; const small = Math.min(1, room / 130);
    return <div key={row.option.key} className="res-tile is-wrong res-column res-in" style={{ ...at(952, 220 + above, 424, height), '--tile': tile(row.index), padding: `0 ${u(20)}`, ...when(.3 + index * .1) } as never}>
      <span className="res-tile-head" style={{ gap: u(14), maxWidth: u(384) }}><TileMark index={row.index} count={total} size={28 * small} /><b className="res-cut" style={{ fontSize: f(Math.max(20, 36 * small)) }}><AnswerOptionLabel option={row.option} /></b></span>
      {row.teams.map(team => <span key={team.key} className={one ? 'res-column' : 'res-row-in'} style={one ? { flex: 'none', gap: u(14), marginTop: u(30) } : { gap: u(14), marginTop: u(8) }}><TeamName entrant={team} size={Math.max(20, 34 * small)} /><Members entrant={team} size={one ? 84 : Math.max(40, 64 * small)} gap={one ? 8 : 4} most={one ? 4 : 3} /></span>)}</div>; })}</>;
}

/** A poll: everyone on the answer they gave, the one chosen most in the ring. Nobody is right or wrong. */
export function PollResult({ state, stage, answer }: RoundProps & { answer: ChoiceAnswer }) {
  const list = options(stage); const total = answer.counts.reduce((sum, row) => sum + row.count, 0); const most = Math.max(0, ...answer.counts.map(row => row.count)); const first = list.filter(option => most > 0 && countOf(answer, option.key) === most);
  const columnsOf = list.map(option => (answer.teamPicks ? answer.teamPicks.filter(pick => pick.choiceKey === option.key).map(pick => ({ playerId: null, teamId: pick.teamId })) : (answer.pickers?.find(row => row.choiceKey === option.key)?.playerIds ?? []).map(playerId => ({ playerId, teamId: null }))).map(who => seat(state, stage, who)));
  const people = columnsOf.flat(); const labels = new Map(columnsOf.flatMap((entrants, index) => entrants.map(entrant => [entrant.key, list[index]!.label] as const)));
  if (!total) return <RoundScreen state={state} stage={stage} kind="poll" title={t('voteNone')} look={{ top: 110, size: 92 }} entrants={[]}><NobodyResult people={everyone(state, stage)} icon="vote" sentence={t('noplayLine')} tilted={false} /></RoundScreen>;
  const label = first[0]!.label; const few = list.length <= 4 && most <= 4; const wide = columns(list.length, list.length < 4 ? 60 : list.length > 6 ? 14 : 24, list.length < 4 ? 340 : 310); const faces = few ? 112 : Math.min(...columnsOf.map(entrants => fitFaces(entrants.length, wide.width - 6, 440, { largest: 82, gap: 4 }).size)); const small = Math.min(1, wide.width / 250);
  return <RoundScreen state={state} stage={stage} kind="poll" title={first.length > 1 ? t('pollTie') : t('pollOne', { answer: label.length > 34 ? `${label.slice(0, 33).trimEnd()}…` : label })} look={{ top: 84, size: 84 }} entrants={people} value={entrant => labels.get(entrant.key) ?? ''}>
    {list.map((option, index) => { const entrants = columnsOf[index]!; const won = first.includes(option); const fit = fitFaces(entrants.length, wide.width - 6, 440, { largest: faces, gap: 4 }); const x = wide.lefts[index]!; const bottom = few ? 650 : 640;
      return <div key={option.key}>
        {few ? <div className="res-stack" style={at(x, 220, wide.width, 430)}>{entrants.map((entrant, at) => <span key={entrant.key} className="res-in" style={{ marginTop: u(-14), ...when(.2 + at * .12) }}><Face entrant={entrant} size={112} /></span>)}</div>
          : <div className="res-pile" style={{ ...at(x, bottom - 440, wide.width, 440), gap: u(4) }}>{entrants.slice(0, fit.shown).map((entrant, at) => <Small key={entrant.key} entrant={entrant} size={fit.size} delay={arrival(entrants.length - 1 - at, entrants.length, .3)} />)}<More count={fit.more} /></div>}
        <div className={`res-tile res-row${won ? ' is-ringed' : ''}`} style={{ ...at(x, few ? 646 : 652, wide.width, 96), justifyContent: 'space-between', gap: u(10), padding: `0 ${u(28 * small)}`, borderRadius: `min(${u(24)}, var(--r))`, background: tile(index) }}>
          <Words text={option.label} width={wide.width - 2 * 28 * small - (countOf(answer, option.key) > 9 ? 66 : 40) * Math.max(.6, small)} height={88} largest={(few ? 44 : 40) * small} smallest={14} left><AnswerOptionLabel option={option} /></Words><b style={{ fontSize: u(Math.max(26, 44 * small)), fontWeight: 800 }}>{countOf(answer, option.key)}</b></div>
      </div>; })}
  </RoundScreen>;
}
