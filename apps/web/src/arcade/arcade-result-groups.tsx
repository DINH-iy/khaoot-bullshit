import type { CSSProperties } from 'react';
import { defaultLook, MINIGAMES, type ArcadeRoundSummary, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { ordinal } from '../i18n/ordinal.js';
import { formatPoints } from '../room/results.js';
import { minigameOff, minigameResult, minigameShort } from '../minigames/shared/result-label.js';
import { teamScored } from '../minigames/shared/frame/team-frame.js';
import { Icon } from '../presentation/icons.js';
import { Avatar } from '../players/avatar.js';
import { useArcadeDetails } from './arcade-answer-details.js';

export type Stage = NonNullable<RoomSnapshot['view']['stage']>;
export type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;
export const signed = (milli: bigint) => `${milli < 0n ? '' : '+'}${formatPoints(String(milli))}`;
const awarded = (stage: Stage, playerId: string) => (stage.reveal?.awards ?? []).filter(award => award.playerId === playerId).reduce((sum, award) => sum + BigInt(award.amountMilli), 0n);
const lookOf = (state: RoomSnapshot, id: string) => state.players.find(player => player.id === id)?.look ?? defaultLook(id);
const pointsText = (t: ReturnType<typeof useTexts<'arcade-round'>>, milli: bigint) => t(milli === 1000n ? 'pointOne' : 'points', { points: signed(milli) });

/**
 * A round in teams: your team's place and your points, then every team with its members (and each member's result
 * where the team's is made of them), the team's result and what each member got.
 */
export function TeamResults({ state, stage, answer }: { state: RoomSnapshot; stage: Stage; answer: Answer }) {
  const t = useTexts('arcade-round'); const a = useTexts('arcade-answers'); const answers = useArcadeDetails(state, stage, answer);
  const game = answer.game; const settings = (stage.minigame?.settings ?? MINIGAMES[game].defaults) as MinigameSettings;
  // A map round counts all its places: the room's totals (page 49).
  const map = game === 'where-in-the-world' && Boolean(stage.minigame?.geoPlace);
  const pointsOf = (playerId: string) => map ? BigInt(state.view.standings.find(row => row.playerId === playerId)?.amountMilli ?? '0') : awarded(stage, playerId);
  const byMember = teamScored(stage);
  const nameOf = (playerId: string) => state.players.find(player => player.id === playerId)?.displayName ?? '';
  const rows = (stage.teams?.teams ?? []).filter(team => team.teamId && team.memberIds.length).map(team => {
    const entry = answer.entries.find(candidate => candidate.playerId === null && candidate.teamId === team.teamId);
    const points = team.memberIds.map(pointsOf); const same = points.every(value => value === points[0]);
    const total = points.reduce((sum, value) => sum + value, 0n);
    const did = map ? null : answers({ teamId: team.teamId! });
    const result = did ? did.text : !map && entry?.value != null ? minigameResult(game, entry.value, settings, true) : '';
    // Each member's own result where the team's is made of them (best, average or total of the members').
    const members = team.memberIds.map(id => { const own = byMember ? answer.entries.find(candidate => candidate.playerId === id) : undefined;
      return own?.value != null ? `${nameOf(id)} ${minigameShort(game, minigameOff(game, own.value, settings), settings)}` : nameOf(id); });
    return { team, place: map ? null as number | null : entry?.place ?? null, result, picture: did?.picture, points: same ? points[0] ?? 0n : total, each: same && points.length > 1, total, members };
  }).map((row, _, all) => map ? { ...row, place: 1 + all.filter(other => other.total > row.total).length } : row)
    .sort((x, y) => (x.place ?? 999) - (y.place ?? 999) || (y.total > x.total ? 1 : y.total < x.total ? -1 : 0));
  const self = state.selfPlayerId ?? ''; const mine = rows.find(row => row.team.memberIds.includes(self));
  return <>
    <h1>{mine?.place ? a('teamCame', { place: ordinal(mine.place) }) : t('roundOver')}</h1>
    {mine && <p className="ar-sub">{mine.team.name} · <strong>{pointsText(t, pointsOf(self))}</strong></p>}
    <section aria-label={t('results')}><ol className="ar-list ar-teams">{rows.map(row => <li key={row.team.teamId} className={row === mine ? 'you' : undefined} style={{ '--ar-team': row.team.color } as CSSProperties}>
      <span className={`ar-place p${row.place ?? 0}`}>{row.place ?? '–'}</span>
      <span className="ar-team-mark" aria-hidden="true" />
      <span className="ar-name"><strong>{row === mine ? t('youName', { name: row.team.name }) : row.team.name}</strong>
        {row.result && <small>{row.result}</small>}
        <span className="ar-members"><span className="ar-member-faces" aria-hidden="true">{row.team.memberIds.slice(0, 5).map(id => <Avatar key={id} look={lookOf(state, id)} size={20} />)}</span>
          <small>{row.members.join(', ')}</small></span></span>
      {row.picture}
      <span className="ar-points"><strong>{signed(row.points)}</strong>{row.each && <small>{a('each')}</small>}</span>
    </li>)}</ol></section>
  </>;
}

/**
 * A duel: both players with the winner, then everyone else's pick (the bets: who they thought would win), whether it
 * was right and what it paid. The picks are only in the view once the duel is shown (duel.ts `backers`).
 */
export function DuelResults({ state, stage, summary }: { state: RoomSnapshot; stage: Stage; summary: ArcadeRoundSummary | null }) {
  const t = useTexts('arcade-round'); const a = useTexts('arcade-answers');
  const duel = stage.duel!; const pair = duel.duelistIds!; const winner = duel.tie ? null : duel.winnerId;
  const playerOf = (id: string) => state.players.find(player => player.id === id);
  const totalOf = (id: string, points: bigint) => summary ? BigInt(summary.totals.find(total => total.playerId === id)?.totalMilli ?? '0') + points : null;
  const duelists = [...pair].sort((x, y) => (x === winner ? -1 : y === winner ? 1 : 0)).map(id => ({ id, place: winner ? (id === winner ? 1 : 2) : null, points: awarded(stage, id) }));
  const pickOf = (id: string) => duel.backers?.find(row => row.ids.includes(id))?.playerId ?? null;
  const voters = state.players.filter(player => !pair.includes(player.id)).map(player => {
    const pick = pickOf(player.id); const points = awarded(stage, player.id);
    return { player, pick, right: pick !== null && winner ? pick === winner : null, points };
  }).sort((x, y) => Number(y.right === true) - Number(x.right === true) || (y.points > x.points ? 1 : y.points < x.points ? -1 : 0));
  const self = state.selfPlayerId ?? ''; const ownDuel = duelists.find(row => row.id === self); const ownPick = voters.find(row => row.player.id === self);
  const total = (id: string, points: bigint) => { const sum = totalOf(id, points); return sum === null ? null : <small>{t('total', { points: formatPoints(String(sum)) })}</small>; };
  const you = (id: string, name: string) => id === self ? t('youName', { name }) : name;
  return <>
    <h1>{ownDuel?.place === 1 ? a('youWon') : ownDuel?.place ? t('youCame', { place: ordinal(ownDuel.place) }) : ownPick?.right === true ? a('pickRight') : t('roundOver')}</h1>
    {(ownDuel || ownPick) && <p className="ar-sub">{ownPick ? (ownPick.pick ? a('picked', { name: playerOf(ownPick.pick)?.displayName ?? '' }) : a('noPick')) : winner ? '' : a('tie')}
      {(ownPick || !winner) && ' · '}<strong>{pointsText(t, (ownDuel ?? ownPick)!.points)}</strong></p>}
    <section aria-label={t('results')}><ol className="ar-list">{duelists.map(row => { const player = playerOf(row.id);
      return <li key={row.id} className={row.id === self ? 'you' : undefined}>
        <span className={`ar-place p${row.place ?? 0}`}>{row.place ?? '–'}</span>
        <Avatar look={lookOf(state, row.id)} size={32} />
        <span className="ar-name"><strong>{you(row.id, player?.displayName ?? '')}</strong><small>{!winner ? a('tie') : row.place === 1 ? a('won') : a('lost')}</small></span>
        {row.place === 1 && <Icon name="crown" size={20} className="ar-crown" label={a('won')} />}
        <span className="ar-points"><strong>{signed(row.points)}</strong>{total(row.id, row.points)}</span>
      </li>; })}</ol></section>
    {voters.length > 0 && <section className="ar-picks" aria-label={a('picks')}>
      <h2 className="ar-places-head">{a('picks')}</h2>
      <ol className="ar-list">{voters.map(row => <li key={row.player.id} className={row.player.id === self ? 'you' : undefined}>
        <Avatar look={row.player.look} size={32} />
        <span className="ar-name"><strong>{you(row.player.id, row.player.displayName)}</strong>
          <small>{row.pick ? a('picked', { name: playerOf(row.pick)?.displayName ?? '' }) : a('noPick')}</small></span>
        {row.right !== null && <span className={`ar-mark${row.right ? ' is-right' : ''}`}><Icon name={row.right ? 'check' : 'x'} size={18} label={a(row.right ? 'right' : 'wrong')} /></span>}
        <span className="ar-points">{row.pick && <strong>{signed(row.points)}</strong>}{total(row.player.id, row.points)}</span>
      </li>)}</ol>
    </section>}
  </>;
}
