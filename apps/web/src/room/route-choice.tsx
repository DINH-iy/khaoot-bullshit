import { answerMark } from '@party/contracts';
import { useLook, useText } from '../presentation/look.js';
import type { RoomSnapshot } from '@party/contracts';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { rich } from '../i18n/rich.js';
const joinAnd = (items: string[]) => items.length > 1 ? p('or', { list: items.slice(0, -1).join(', '), last: items.at(-1)! }) : items[0] ?? '';
const p = (key: TextKeyOf<'play'>, values?: Record<string, string | number>) => translate('play', key, values);
import { SavedVoteBadge, savedVote } from './vote.js';
import { Mark } from '../presentation/mark-icons.js';
import { Icon } from '../presentation/icons.js';
import type { CSSProperties } from 'react';
import './route-choice.css';
import './card-rounds.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Route = NonNullable<Stage['route']>;
type Send = (type: string, extra: Record<string, unknown>) => void;
const labelOf = (route: Route, key: string) => route.options.find(option => option.key === key)?.label ?? key;
const why = { majority: 'byVote', host: 'byHost', default: 'byDefault', random: 'byRandom', draw: 'byDraw' } as const satisfies Record<NonNullable<Route['decision']>['resolution'], TextKeyOf<'play'>>;
const who = { players: 'everyoneVotes', captains: 'captainsVote', host: 'hostDecides', draw: 'drawWho', random: 'randomWho' } as const satisfies Record<Route['method'], TextKeyOf<'play'>>;

/** Counts, the decision, and for the host: choose a route at any time until one is recorded. */
export function RouteChoice({ state, stage, disabled, send, quiet = false }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send; quiet?: boolean }) {
  const t = useText(); const { theme } = useLook();
  const route = stage.route; if (!route) return null;
  const host = state.role === 'host'; const decided = route.decision;
  // A phone (step 10.9): the chosen route once shown; while the host or chance decides, an icon with one line.
  if (state.role === 'player' && decided && stage.revealed) return <RouteResult route={route} decided={decided} />;
  if (state.role === 'player' && !decided && (route.method === 'host' || route.method === 'random')) return <div className="route-wait" role="status">
    <span className="route-wait-icon" aria-hidden="true"><Icon name={route.method === 'host' ? 'gavel' : 'dices'} size={44} /></span>
    <p>{p(who[route.method])}</p></div>;
  const saved = savedVote(state);
  const chosen = saved?.kind === 'choice' ? route.options.find(option => option.key === saved.choiceKey) : undefined;
  return <div className="route-choice" role="region" aria-label={p('routeChoice')}>
    {/* In the board layout (SPhone_route, STv_route) the count is in the head, the choice stays marked and the counts are on the routes. */}
    {quiet ? (state.role === 'player' && !decided && stage.status === 'ACTIVE' && route.method === 'captains' && <p className="ballot-hint route-hint">{p(who[route.method])}</p>)
      : <p>{p(who[route.method])}{route.method !== 'host' && route.method !== 'random' ? p('votedCount', { count: stage.submittedCount, total: stage.eligibleCount }) : ''}</p>}
    {chosen && !quiet && <p className="saved-vote route-saved-vote"><SavedVoteBadge /> <strong>{chosen.label}</strong></p>}
    {route.counts && !quiet && <ul className="plain-list">{route.counts.map(row => <li key={row.optionKey}>{labelOf(route, row.optionKey)} · {p(row.count === 1 ? 'voteOne' : 'voteMany', { count: row.count })}</li>)}</ul>}
    {decided ? <p role="status" className="route-decision">{rich(p('partyGoes', { why: p(why[decided.resolution]) }), { route: <strong>{labelOf(route, decided.optionKey)}</strong> })}{host && !stage.revealed ? p('revealToAnnounce') : ''}</p>
      : stage.status === 'CLOSED' && !host ? <p role="status">{route.method === 'host' ? t('route.hostChoosing') : t('route.closed')}</p> : null}
    {host && route.pending && <p role="alert" className="route-pending">{route.pending === 'tie' ? p('tieBetween', { routes: joinAnd((route.leaders ?? []).map(key => labelOf(route, key))) }) : p(route.pending === 'no-votes' ? 'nobodyVoted' : 'chooseRoute')}</p>}
    {host && !decided && state.view.status === 'RUNNING' && <div className="actions">{route.options.map((option, index) =>
      <button key={option.key} className="route-button" disabled={disabled} onClick={() => send('route.decide', { stageRunId: stage.id, optionKey: option.key })}>{(() => { const mark = answerMark(theme, index, route.options.length, true); return mark === null ? null : <span className="answer-mark" aria-hidden="true"><Mark text={mark} /></span>; })()} {p(stage.status === 'ACTIVE' && route.method !== 'host' ? 'closeAndChoose' : 'choose', { route: option.label })}</button>)}</div>}
  </div>;
}

const decidedBy = { majority: 'routeByVote', host: 'routeByHost', default: 'routeByDefault', random: 'routeByChance', draw: 'routeByDraw' } as const satisfies Record<NonNullable<Route['decision']>['resolution'], TextKeyOf<'play'>>;

/**
 * Phone, the party's choice shown (step 10.9): the chosen route big, in its colour and mark, with how it was chosen, and
 * the votes as bars when the room shows them (as a poll, 53/18). No points and no place card.
 */
function RouteResult({ route, decided }: { route: Route; decided: NonNullable<Route['decision']> }) {
  const { theme } = useLook();
  const index = Math.max(0, route.options.findIndex(option => option.key === decided.optionKey));
  const chosen = route.options[index];
  const total = (route.counts ?? []).reduce((sum, row) => sum + row.count, 0);
  const tile = (at: number) => ({ '--r-tile': `var(--a${at % 8 + 1})` }) as CSSProperties;
  const mark = (at: number) => answerMark(theme, at, route.options.length, true);
  return <div className="r-verdict r-result r-poll r-route">
    <div className="r-verdict-main">
      <p className="route-won" style={tile(index)} role="status">
        {mark(index) !== null && <span className="route-won-mark" aria-hidden="true"><Mark text={mark(index)!} /></span>}
        <strong>{chosen?.label ?? decided.optionKey}</strong>
        <span className="visually-hidden">{p('partyGoes', { route: chosen?.label ?? '', why: p(why[decided.resolution]) })}</span>
      </p>
      <p className="r-verdict-sub" aria-hidden="true">{p(decidedBy[decided.resolution])}</p>
      {route.counts && total > 0 && <ul className="r-poll-bars">{route.options.map((option, at) => { const count = route.counts!.find(row => row.optionKey === option.key)?.count ?? 0;
        const share = Math.round(count / total * 100);
        return <li key={option.key} className={option.key === decided.optionKey ? 'is-yours' : undefined} style={{ ...tile(at), '--share': `${share}%` } as CSSProperties}>
          <span className="r-poll-fill" aria-hidden="true" />
          <span className="r-poll-label">{option.label}</span>
          <b className="r-poll-share">{share}%</b>
          <span className="visually-hidden">{p(count === 1 ? 'voteOne' : 'voteMany', { count })}</span>
        </li>; })}</ul>}
    </div>
  </div>;
}
