import { Dropdown } from '../ui/dropdown.js';
import { lazy, Suspense, useState } from 'react';
import { HEAD_TO_HEAD_GAMES, type HeadToHeadMove, type RoomSnapshot } from '@party/contracts';
import { useText } from '../presentation/look.js';
import { Avatar } from '../players/avatar.js';
import { translate, useTexts } from '../i18n/texts.js';
import { HOSTED_POOL_TEXTS } from '../head-to-head/eight-ball/hosted.text.js';
import { teamName } from './teams.js';
import { PLAY_TEXTS } from './play.text.js';
import { gameName } from '../presentation/catalog.text.js';
const p = (key: keyof typeof PLAY_TEXTS.en, values?: Record<string, string | number>) => translate(PLAY_TEXTS, key, values);
import { formatPoints } from './results.js';
import { Icon } from '../presentation/icons.js';
import { h } from '../head-to-head/h2h.text.js';
import { SOCIAL_TEXTS } from './social.text.js';
import './social-stages.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra: Record<string, unknown>) => void;
// The game boards (and their replays) load only when a duel is played as a game.
const HeadToHead = lazy(() => import('../head-to-head/boards.js').then(module => ({ default: module.HeadToHead })));

/**
 * A duel on every screen. The host picks the pair (unless the scene picked at
 * random) and names the winner; everyone else bets on one of the two while
 * betting is open, with the bets on each shown live. When the duel is a game,
 * the two duelists play it on their phones once betting closes, and everyone
 * else watches the board; the game names the winner itself.
 */
export function DuelPanel({ state, stage, disabled, send, quiet = false, preview = false }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send; quiet?: boolean;
  /** Drawn in the host's preview of the shared screen, which cannot be clicked: the host's controls are in DuelHostControls instead. */
  preview?: boolean }) {
  const t = useText(); const poolText = useTexts(HOSTED_POOL_TEXTS); const so = useTexts(SOCIAL_TEXTS); const duel = stage.duel; const [repicking, setRepicking] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  if (!duel) return null;
  const host = state.role === 'host' && !preview; const me = state.selfPlayerId;
  const player = (id: string) => state.players.find(entry => entry.id === id);
  const name = (id: string) => player(id)?.displayName ?? '…';
  const pair = duel.duelistIds; const winner = duel.winnerId;
  // A game someone gave up: the banner says who.
  const outcome = duel.contest.kind === 'game' ? duel.contest.view?.outcome : undefined;
  const gaveUp = outcome && outcome.kind !== 'draw' && outcome.reason === 'resigned' ? name(pair?.[outcome.seat === 0 ? 1 : 0] ?? '') : null;
  const pool = duel.contest.kind === 'game' && duel.contest.game === 'eight-ball';
  if (duel.practicePlayerId && duel.contest.kind === 'game' && duel.contest.view) return <div className="duel duel-pool-playing" role="region" aria-label={p('duel')}>
    {(state.role !== 'player' || me === duel.practicePlayerId) ? <Suspense fallback={<p role="status">{p('opening')}</p>}>
      <HeadToHead view={duel.contest.view} names={[poolText('sideA'), poolText('sideB')]} showTurnName
        live={{ match: stage.id, seats: [duel.practicePlayerId, duel.practicePlayerId] }}
        busy={disabled || state.view.status !== 'RUNNING'} onMove={move => send('duel.move', { stageRunId: stage.id, move })} />
    </Suspense> : <p className="duel-note">{poolText('watch')}</p>}
  </div>;
  const teamPool = duel.pick === 'teams';
  const winnerPoints = formatPoints(duel.placesMilli[0] ?? '0');
  const votePoints = formatPoints(duel.betMilli);
  const stakes = pool ? <p className="hint duel-stakes">{poolText(teamPool ? 'teamPoints' : 'winnerPoints', { points: winnerPoints })}
    {!teamPool && duel.betMilli !== '0' && <> · {poolText('votePoints', { points: votePoints })}</>}</p>
    : <div className="duel-stakes-row">
      {/* What is at stake, as small chips; how the game is played only while bets are still open. */}
      <ul className="duel-chips" aria-label={p('stakesLabel')}>
        <li><Icon name="trophy" /> {p('chipWinner', { points: winnerPoints })}</li>
        {duel.placesMilli[1] && duel.placesMilli[1] !== '0' && <li>{p('chipRunnerUp', { points: formatPoints(duel.placesMilli[1]) })}</li>}
        {duel.betMilli !== '0' && <li><Icon name="check" /> {p('chipBet', { points: votePoints })}</li>}
      </ul>
      {duel.contest.kind === 'game' && stage.status === 'ACTIVE' && <p className="hint">{p('playedAs', { game: gameName(duel.contest.game) || HEAD_TO_HEAD_GAMES[duel.contest.game].name }).trim()}</p>}
    </div>;
  if (!pair || repicking) return <div className="duel" role="region" aria-label={p('duel')}>
    {teamPool ? <p role="status">{poolText('needTeams')}</p>
      : host ? <PickPair players={state.players} disabled={disabled} onPick={playerIds => { send('duel.pick', { stageRunId: stage.id, playerIds }); setRepicking(false); }} onCancel={pair ? () => setRepicking(false) : undefined} pool={pool} />
      : <p>{t('duel.picking')}</p>}
    {stakes}
  </div>;
  const [a, b] = pair; const total = duel.bets.reduce((sum, entry) => sum + entry.count, 0);
  const own = state.view.ownSubmission?.value.kind === 'bet' ? state.view.ownSubmission.value.playerId : null;
  const duelist = me !== null && pair.includes(me);
  const canBet = !teamPool && !duelist && state.role === 'player' && stage.status === 'ACTIVE' && !own && !winner && state.view.status === 'RUNNING';
  const playing = duel.contest.kind === 'game' && duel.contest.view;
  const poolPlaying = pool && Boolean(playing) && stage.status === 'CLOSED';
  // Pool is watched on the screen; with none watching (the arcade, a room without a host screen) every phone shows the table.
  const showBoard = !pool || duelist || Boolean(state.arcade) || !state.screenConnected || state.role !== 'player';
  // While a board game is being played (chess, tic-tac-toe…): the two players as one compact line, so the board fits.
  const boardUp = Boolean(playing) && showBoard && stage.status === 'CLOSED' && !winner && !pool;
  // Bets open, in the boards' layout (SPhone_duel, SPhone_duelist, STv_duel): two big sides with VS, the stakes, one button at the bottom.
  if (quiet && !repicking) {
    const share = (id: string) => total ? Math.round((duel.bets.find(entry => entry.playerId === id)?.count ?? 0) / total * 100) : 50;
    const other = duelist ? pair.find(id => id !== me)! : null;
    return <div className="duel duel-board" role="region" aria-label={p('duel')}>
      {duelist && other ? <div className="db-duelist">
        <span className="db-pair">{[a, b].map((id, index) => <span key={id} style={{ order: index * 2 }}>{player(id) && <Avatar look={player(id)!.look} size={70} />}</span>)}<span className="db-vs-mark" aria-hidden="true">VS</span></span>
        <strong>{so('youDuel', { name: name(other) })}</strong>
        {duel.contest.kind === 'game' && <span className="db-sub">{p('playedAs', { game: gameName(duel.contest.game) || HEAD_TO_HEAD_GAMES[duel.contest.game].name }).trim()}{p('startsWhenClosed')}</span>}
      </div>
      : <div className="db-vs" role={canBet ? 'radiogroup' : 'group'} aria-label={so('whoWins')}>
        {[a, b].map((id, index) => { const bets = duel.bets.find(entry => entry.playerId === id)?.count ?? 0; const chosen = (own ?? choice) === id;
          const inner = <>{player(id) && <Avatar look={player(id)!.look} size={76} />}<strong>{name(id)}</strong><span className="db-sub">{p(bets === 1 ? 'betOne' : 'betMany', { count: bets })}</span></>;
          return canBet ? <button key={id} type="button" role="radio" aria-checked={chosen} className={`db-side${chosen ? ' chosen' : ''}`} style={{ order: index * 2 }} disabled={disabled} onClick={() => setChoice(id)}>{inner}</button>
            : <div key={id} className={`db-side${chosen ? ' chosen' : ''}`} style={{ order: index * 2 }}>{inner}</div>; })}
        <span className="db-vs-mark" aria-hidden="true">VS</span>
      </div>}
      {state.role !== 'player' && <div className="db-split" aria-hidden="true"><span style={{ width: `${share(a)}%` }} /><span style={{ width: `${share(b)}%` }} /></div>}
      <div className="db-stakes">{stakes}</div>
      {host && !winner && <div className="actions db-host">{!pool && pair.map(id => <button key={id} type="button" disabled={disabled} onClick={() => send('duel.decide', { stageRunId: stage.id, winnerId: id })}>{p('wins', { name: name(id) })}</button>)}
        {stage.submittedCount === 0 && <button type="button" className="ghost small-button" onClick={() => setRepicking(true)}>{p('changePair')}</button>}</div>}
      {canBet && <button type="button" className="primary db-submit" disabled={disabled || !choice} onClick={() => { if (choice) send('submission.submit', { stageRunId: stage.id, value: { kind: 'bet', playerId: choice } }); }}>
        {choice ? p('betOn', { name: name(choice) }) : so('pickWinner')}</button>}
    </div>;
  }
  return <div className={`duel${poolPlaying ? ' duel-pool-playing' : ''}`} role="region" aria-label={p('duel')}>
    <div className={`duel-vs${boardUp ? ' duel-compact' : ''}`}>{[a, b].map((id, index) => { const bets = duel.bets.find(entry => entry.playerId === id)?.count ?? 0;
      return <div key={id} className={`duel-side${winner === id ? ' winner' : winner ? ' loser' : ''}`}>
        {player(id) && <Avatar look={player(id)!.look} size={boardUp ? 32 : 72} />}<strong>{name(id)}</strong>
        <span className="duel-bets">{pool ? poolText('votes', { count: bets }) : p(bets === 1 ? 'betOne' : 'betMany', { count: bets })}</span>
        <span className="duel-bar" aria-hidden="true"><span style={{ width: `${total ? Math.round(bets / total * 100) : 0}%` }} /></span>
        {canBet && <button type="button" className="primary" disabled={disabled} onClick={() => send('submission.submit', { stageRunId: stage.id, value: { kind: 'bet', playerId: id } })}>{pool ? poolText('vote', { name: name(id) }) : p('betOn', { name: name(id) })}</button>}
        {host && !pool && !winner && <button type="button" disabled={disabled} onClick={() => send('duel.decide', { stageRunId: stage.id, winnerId: id })}>{p('wins', { name: name(id) })}</button>}
        {index === 0 && <span className="duel-vs-mark" aria-hidden="true">VS</span>}
      </div>; })}</div>
    {duel.teamIds && !winner && <p className="duel-note">{duel.teamIds.map(id => teamName(state, id)).join(' · ')}</p>}
    {duel.poolTie ? <div className="duel-tie">
      <p className="duel-note" role="status">{poolText('timeTie')}</p>
      {host && <div className="actions">{pair.map(id => <button type="button" key={id} disabled={disabled}
        onClick={() => send('duel.decide', { stageRunId: stage.id, winnerId: id })}>{p('wins', { name: name(id) })}</button>)}</div>}
    </div> : winner ? <div className="duel-result" role="status">
      {/* One winner banner: who won (and who gave up), then this phone's own news (points, a bet). */}
      <span className="duel-result-icon" aria-hidden="true"><Icon name="trophy" /></span>
      <strong>{duel.teamIds ? poolText('wonTeam', { team: teamName(state, duel.teamIds[winner === b ? 1 : 0]), points: winnerPoints }) : t('duel.won', { name: name(winner) })}</strong>
      {gaveUp && <small>{h('gaveUp', { name: gaveUp })}</small>}
      {((pool && !teamPool && me === winner && winnerPoints !== '0') || (own && state.role === 'player')) && <small className="duel-result-mine">
        {pool && !teamPool && me === winner && winnerPoints !== '0' ? `+${winnerPoints} ` : ''}{own && state.role === 'player' ? (own === winner ? t('duel.betRight', { points: votePoints }) : t('duel.betWrong')) : ''}</small>}
    </div>
      : poolPlaying ? (!showBoard && !stage.revealed ? <p className="duel-note">{poolText('watch')}</p> : null)
      : duelist && !boardUp ? <p className="duel-note">{t('duel.youDuel', { name: name(pair.find(id => id !== me)!) })}{duel.contest.kind === 'game' && stage.status === 'ACTIVE' ? p('startsWhenClosed') : ''}</p>
      : own ? <p className="duel-note">{t('duel.youBet', { name: name(own) })}</p>
      : canBet ? <p className="duel-note">{t('duel.bet')}</p> : null}
    {playing && showBoard && (stage.status === 'CLOSED' || winner) && <Suspense fallback={<p role="status">{p('opening')}</p>}>
      <HeadToHead view={playing} names={[name(a), name(b)]} resultElsewhere={Boolean(winner)} titleElsewhere live={a && b ? { match: stage.id, seats: [a, b] } : undefined} busy={disabled || Boolean(winner) || state.view.status !== 'RUNNING'}
        onMove={(move: HeadToHeadMove) => send('duel.move', { stageRunId: stage.id, move })} onResign={() => send('duel.resign', { stageRunId: stage.id })} />
    </Suspense>}
    {host && !pool && !winner && duel.contest.kind === 'game' && duel.contest.view?.outcome?.kind === 'draw' && <p className="hint">{p('draw')}</p>}
    {host && !winner && stage.status === 'ACTIVE' && stage.submittedCount === 0 && <button type="button" className="ghost small-button" onClick={() => setRepicking(true)}>{p('changePair')}</button>}
    {stakes}
  </div>;
}

/**
 * The host's own duel controls beside the preview of the shared screen: pick the pair (again), say who won, settle a tie.
 * The same controls as the duel itself shows on a host's phone; the preview cannot be clicked.
 */
export function DuelHostControls({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send }) {
  const [repicking, setRepicking] = useState(false);
  const duel = stage.duel;
  if (!duel || duel.practicePlayerId || duel.pick === 'teams') return null;
  const pool = duel.contest.kind === 'game' && duel.contest.game === 'eight-ball';
  const pair = duel.duelistIds; const winner = duel.winnerId;
  const name = (id: string) => state.players.find(entry => entry.id === id)?.displayName ?? '…';
  if (!pair || repicking) return <PickPair players={state.players} disabled={disabled} pool={pool}
    onPick={playerIds => { send('duel.pick', { stageRunId: stage.id, playerIds }); setRepicking(false); }} onCancel={pair ? () => setRepicking(false) : undefined} />;
  if (winner) return null;
  const decide = (!pool || duel.poolTie) && <div className="actions">{pair.map(id => <button key={id} type="button" disabled={disabled}
    onClick={() => send('duel.decide', { stageRunId: stage.id, winnerId: id })}>{p('wins', { name: name(id) })}</button>)}</div>;
  const repick = stage.status === 'ACTIVE' && stage.submittedCount === 0 && <button type="button" className="ghost small-button" onClick={() => setRepicking(true)}>{p('changePair')}</button>;
  if (!decide && !repick) return null;
  return <div className="duel-host-controls">{decide}{repick}</div>;
}

/** The host picks the two duelists: by hand, or two at random from everyone in the room. */
function PickPair({ players, disabled, onPick, onCancel, pool }: { players: RoomSnapshot['players']; disabled: boolean; onPick: (ids: [string, string]) => void; onCancel: (() => void) | undefined; pool: boolean }) {
  const poolText = useTexts(HOSTED_POOL_TEXTS);
  const [a, setA] = useState(players[0]?.id ?? ''); const [b, setB] = useState(players[1]?.id ?? '');
  if (players.length < 2) return <p>{p('needTwo')}</p>;
  const random = () => { const shuffled = [...players].sort(() => Math.random() - 0.5); onPick([shuffled[0]!.id, shuffled[1]!.id]); };
  return <form className="duel-pick" onSubmit={event => { event.preventDefault(); if (a && b && a !== b) onPick([a, b]); }}>
    <p className="field-title">{p('pickTwo')}</p>
    <div className="duel-pick-row">
      <label>{p('first')}<Dropdown value={a} onChange={setA} options={players.map(entry => ({ value: entry.id, label: entry.displayName }))} /></label>
      <label>{p('second')}<Dropdown value={b} onChange={setB} options={players.map(entry => ({ value: entry.id, label: entry.displayName }))} /></label>
    </div>
    {a === b && <p className="hint">{p('different')}</p>}
    <div className="actions"><button type="submit" className="primary" disabled={disabled || !a || !b || a === b}>{pool ? poolText('startVotes') : p('startBetting')}</button>
      <button type="button" disabled={disabled} onClick={random}>{p('twoRandom')}</button>{onCancel && <button type="button" className="ghost" onClick={onCancel}>{p('keepPair')}</button>}</div>
  </form>;
}
