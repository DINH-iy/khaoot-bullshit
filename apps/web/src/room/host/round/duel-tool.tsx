import { useState } from 'react';
import { defaultLook, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../../../presentation/icons.js';
import { Avatar } from '../../../players/avatar.js';
import { useTexts } from '../../../i18n/texts.js';
import { PickPair } from '../../duel.js';
import { ToolFrame } from './tool-frame.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;

/**
 * The duel (board HT_tools · Duel): the pair with Change the pair (until someone bets), two big “… wins” buttons and
 * the bets so far. Picking the pair uses the room's own picker. Eight-ball names its winner itself; the host only
 * settles a tie on time.
 */
export function DuelTool({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send }) {
  const t = useTexts('round-tools');
  const [repicking, setRepicking] = useState(false);
  const duel = stage.duel!; const pair = duel.duelistIds;
  const pool = duel.contest.kind === 'game' && duel.contest.game === 'eight-ball';
  const person = (id: string) => state.players.find(player => player.id === id);
  const name = (id: string) => person(id)?.displayName ?? '…';
  const canRepick = stage.status === 'ACTIVE' && stage.submittedCount === 0;
  const meta = !pair ? t('duelPick') : stage.status === 'CLOSED' ? t('duelBetsIn') : t('duelBetting');
  if (!pair || repicking) return <ToolFrame icon="swords" title={t('duel')} meta={meta}>
    <PickPair players={state.players} disabled={disabled} pool={pool} onPick={playerIds => { send('duel.pick', { stageRunId: stage.id, playerIds }); setRepicking(false); }} onCancel={pair ? () => setRepicking(false) : undefined} />
  </ToolFrame>;
  const bets = (id: string) => duel.bets.find(entry => entry.playerId === id)?.count ?? 0;
  const total = bets(pair[0]) + bets(pair[1]);
  const decide = !pool || duel.poolTie;
  return <ToolFrame icon="swords" title={t('duel')} meta={meta}>
    <div className="rt-pair">
      <Avatar look={person(pair[0])?.look ?? defaultLook(pair[0])} size={34} /><span className="rt-pair-name">{name(pair[0])}</span><span className="rt-vs">{t('vs')}</span>
      <Avatar look={person(pair[1])?.look ?? defaultLook(pair[1])} size={34} /><span className="rt-pair-name rt-grow">{name(pair[1])}</span>
      {canRepick && <button type="button" className="rt-chip rt-chip-quiet" disabled={disabled} onClick={() => setRepicking(true)}><Icon name="arrow-left-right" size={13} />{t('changePair')}</button>}
    </div>
    {decide && <><span className="rt-caps">{t('whoWon')}</span>
      <div className="rt-winners">{pair.map(id => <button key={id} type="button" className="rt-winner" disabled={disabled} onClick={() => send('duel.decide', { stageRunId: stage.id, winnerId: id })}>
        <Avatar look={person(id)?.look ?? defaultLook(id)} size={56} /><span><Icon name="trophy" size={14} />{t('wins', { name: name(id) })}</span></button>)}</div></>}
    {duel.betMilli !== '0' && <div className="rt-bets">
      <span className="rt-bets-title">{t('betsOf', { count: stage.submittedCount, total: stage.eligibleCount })}</span>
      <span className="rt-bets-bar" aria-hidden="true"><span style={{ width: `${total ? Math.round(bets(pair[0]) / total * 100) : 50}%` }} /><span /></span>
      <span className="rt-sub">{t('betsSplit', { first: bets(pair[0]), firstName: name(pair[0]), second: bets(pair[1]), secondName: name(pair[1]) })}</span>
    </div>}
    {/* A tie (owner, 21 Dec 2026): nobody gets the winner's points and no bet pays. */}
    {decide && <div><button type="button" className="rt-chip rt-chip-line" disabled={disabled} title={t('tieNote')} onClick={() => send('duel.decide', { stageRunId: stage.id, tie: true })}>{t('tie')}</button></div>}
  </ToolFrame>;
}
