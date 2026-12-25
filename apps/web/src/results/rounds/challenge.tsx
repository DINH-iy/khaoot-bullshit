import { Icon } from '../../presentation/icons.js';
import { NobodyResult } from '../cases.js';
import { LanesResult } from '../games/lanes.js';
import { arrival, columns, fitFaces } from '../measure.js';
import type { Entrant } from '../model.js';
import { at, f, More, Person, Points, Small, u, when } from '../parts.js';
import { counted, resultText as t } from '../words.js';
import { everyone, RoundScreen, seat, type RoundProps } from './shared.js';

const LOOK = { top: 92, size: 72 };
/** What the host gave points for: a card per category with who won it, or without categories a lane each, as long as the points. */
export function ChallengeResult({ state, stage }: RoundProps) {
  const criteria = stage.challenge?.criteria; const nobody = <RoundScreen state={state} stage={stage} kind="challenge" title={t('challengeNone')} look={{ top: 110, size: 92 }} entrants={[]}><NobodyResult people={everyone(state, stage)} icon="trophy" sentence={t('noneLine')} tilted={false} /></RoundScreen>;
  const teams = stage.teams?.teams.filter(team => team.teamId) ?? []; const all = teams.length ? teams.map(team => seat(state, stage, { playerId: null, teamId: team.teamId })) : everyone(state, stage);
  if (!criteria) { const points = (entrant: Entrant) => Number(entrant.milli ?? 0); const most = Math.max(0, ...all.map(points)); if (!all.some(points)) return nobody;
    const entrants = all.map(entrant => ({ ...entrant, winner: most > 0 && points(entrant) === most, place: entrant.milli ? 1 + all.filter(other => points(other) > points(entrant)).length : null })).sort((a, b) => points(b) - points(a)); const winners = entrants.filter(entrant => entrant.winner);
    return <RoundScreen state={state} stage={stage} kind="challenge" title={winners.length === 1 ? t('challengeOne', { name: winners[0]!.name }) : winners.length === 2 ? t('tie') : winners.length ? counted('tieMany', { count: winners.length }) : t('challengeNone')} look={{ top: 86, size: 78 }} entrants={entrants}><LanesResult entrants={entrants} label={() => null} share={entrant => most ? Math.max(0, points(entrant)) / most : 0} /></RoundScreen>; }
  const won = criteria.map(criterion => ({ criterion, people: [...criterion.teamIds.map(teamId => seat(state, stage, { playerId: null, teamId })), ...criterion.playerIds.map(playerId => seat(state, stage, { playerId }))].map(entrant => ({ ...entrant, milli: criterion.awardMilli === '0' ? null : criterion.awardMilli })) }));
  const names = new Map(won.flatMap(row => row.people.map(entrant => [entrant.key, entrant.name] as const))); if (!names.size) return nobody;
  const title = names.size === 1 && all.length > 1 ? t('challengeOne', { name: [...names.values()][0]! }) : names.size >= all.length ? t('challengeAll') : counted('challengeMany', { count: names.size });
  const across = won.length <= 4 ? won.length : Math.ceil(won.length / Math.min(5, Math.ceil(won.length / 5))); const down = Math.ceil(won.length / across); const wide = columns(across, down > 1 ? 16 : 26, 420); const gap = down > 1 ? 14 : 26; const height = down > 1 ? (550 - gap * (down - 1)) / down : 470;
  return <RoundScreen state={state} stage={stage} kind="challenge" title={title} look={LOOK} entrants={all.map(entrant => ({ ...entrant, winner: names.has(entrant.key) }))} value={entrant => won.filter(row => row.people.some(person => person.key === entrant.key)).map(row => row.criterion.name).join(', ')}>
    {won.map(({ criterion, people }, index) => { const x = wide.lefts[index % across]!; const y = (down > 1 ? 206 : 226) + Math.floor(index / across) * (height + gap); return down > 1 ? <div key={criterion.key} className={`res-card res-column res-in${people.length ? ' is-won' : ''}`} style={{ ...at(x, y, wide.width, height), gap: u(height * .05), padding: `0 ${u(14)}`, ...when(arrival(index, won.length, .1)) }}>
        <b className="res-cut" style={{ maxWidth: '100%', fontSize: f(Math.min(26, height * .24)) }}>{criterion.name}</b>
        {people.length > 0 && <span className="res-row-in" style={{ gap: u(10), maxWidth: '100%' }}><Group people={people} width={wide.width * (people.length > 1 ? .62 : .3)} height={height * .48} largest={84} />
          {people.length === 1 && <b className="res-cut res-value" style={{ fontSize: f(Math.min(22, height * .2)) }}>{people[0]!.name}</b>}<Points milli={people[0]!.milli} size={Math.max(16, Math.min(22, Math.round(height * .2)))} /></span>}</div>
      : <div key={criterion.key} className={`res-card res-column res-in${people.length ? ' is-won' : ''}`} style={{ ...at(x, y, wide.width, height), ...when(arrival(index, won.length, .1)) }}>
        <span className="res-badge" style={{ width: u(92), height: u(92), borderRadius: u(28), opacity: people.length ? undefined : .4 }}><Icon name="trophy" size={54} /></span><b className="res-head" data-fit="criterion" style={{ margin: `${u(18)} 0 ${u(26)}`, fontSize: f(38), width: u(wide.width - 40), textAlign: 'center' }}>{criterion.name}</b>
        {people.length <= 2 ? <span style={{ display: 'flex', gap: u(22), minHeight: u(230) }}>{people.map((entrant, at) => <Person key={entrant.key} entrant={entrant} width={(wide.width - 40) / Math.max(1, people.length) - 12} delay={.4 + index * .2 + at * .1} sizes={{ face: Math.min(people.length > 1 ? 130 : 170, (wide.width - 60) / people.length), name: 28, pill: 36 }} />)}</span>
          : <span className="res-column" style={{ flex: 'none', gap: u(14), minHeight: u(230) }}><Group people={people} width={wide.width - 40} height={170} largest={92} /><Points milli={people[0]!.milli} size={24} /></span>}</div>; })}
  </RoundScreen>;
}
function Group({ people, width, height, largest }: { people: readonly Entrant[]; width: number; height: number; largest: number }) {
  if (!people.length) return null; const fit = fitFaces(people.length, width, height, { largest, gap: 6 });
  return <span className="res-faces" style={{ gap: u(6), maxWidth: u(width) }}>{people.slice(0, fit.shown).map((entrant, index) => <Small key={entrant.key} entrant={entrant} size={Math.min(fit.size, height)} delay={arrival(index, fit.shown, .4)} />)}<More count={fit.more} /></span>;
}
