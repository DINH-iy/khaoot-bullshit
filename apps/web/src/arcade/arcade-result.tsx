import { useEffect, useState, type CSSProperties } from 'react';
import { ArcadeRoundSummarySchema, MINIGAMES, type ArcadeRoundSummary, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { ordinal } from '../i18n/ordinal.js';
import { roomApi } from '../room/api.js';
import { navigate } from '../navigation.js';
import { formatPoints } from '../room/results.js';
import { minigameResult } from '../minigames/shared/result-label.js';
import { gameName } from '../presentation/game-names.js';
import { Icon } from '../presentation/icons.js';
import { Avatar } from '../players/avatar.js';
import { PlayAgain, useLeaderStep } from './arcade-round.js';
import './arcade-result.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
// Games whose result is one number per player: their phones get the arcade's own result list (board Arc_result).
// Games with a reveal of their own on the phone (the dots, the coin, the wheel, Hangman's word) and team rounds keep the game kit's.
const LIST_GAMES = new Set<string>(['tap-race', 'reaction', 'clap-beat', 'speed-run', 'brick-rally', 'stop-clock', 'perfect-circle', 'cut-the-line', 'match-the-angle']);

/** Whether this phone shows the arcade's result list now: a revealed minigame round played alone, of a one-number game. */
export function arcadeResultShown(state: RoomSnapshot): boolean {
  const stage = state.view.stage; const answer = stage?.reveal?.answer;
  return Boolean(state.arcade && state.role === 'player' && state.view.status === 'RUNNING' && stage?.revealed && !stage.teams && answer?.kind === 'minigame' && LIST_GAMES.has(answer.game));
}

/**
 * An arcade round's result on every phone (boards Arc_result for the leader, Arc_resultWait for the others): the
 * lobby's bar, your place and points, everyone's result with their points and lobby total; at the foot the leader goes
 * back to the lobby (or plays again), the others wait for that or go now.
 */
export function ArcadeResult({ state, disabled, className, style }: { state: RoomSnapshot; disabled: boolean; className: string; style?: CSSProperties }) {
  const t = useTexts('arcade-round'); const kit = useTexts('minigame-kit');
  const stage = state.view.stage as Stage; const reveal = stage.reveal!; const answer = reveal.answer as Extract<typeof reveal.answer, { kind: 'minigame' }>;
  const arcade = state.arcade!; const { act, busy, error } = useLeaderStep(state);
  const [summary, setSummary] = useState<ArcadeRoundSummary | null>(null);
  useEffect(() => {
    let mounted = true;
    void roomApi(`/api/arcade/rounds/${state.view.sessionId}/summary`).then(data => { if (mounted) setSummary(ArcadeRoundSummarySchema.parse(data)); }).catch(() => {});
    return () => { mounted = false; };
  }, [state.view.sessionId]);
  const game = answer.game; const settings = (stage.minigame?.settings ?? MINIGAMES[game].defaults) as MinigameSettings;
  const value = (reading: number | null) => reading === null ? '' : game === 'tap-race' ? kit('tapsN', { count: reading }) : minigameResult(game, reading, settings);
  const pointsOf = (playerId: string) => reveal.awards.filter(award => award.playerId === playerId).reduce((sum, award) => sum + BigInt(award.amountMilli), 0n);
  const rows = state.players.map(player => {
    const entry = answer.entries.find(candidate => candidate.playerId === player.id); const points = pointsOf(player.id);
    const before = BigInt(summary?.totals.find(total => total.playerId === player.id)?.totalMilli ?? '0');
    return { player, place: entry?.place ?? null, result: entry ? value(entry.value ?? null) : '', played: Boolean(entry), points, total: before + points };
  }).sort((a, b) => (a.place ?? 999) - (b.place ?? 999) || (b.points > a.points ? 1 : b.points < a.points ? -1 : 0));
  const mine = rows.find(row => row.player.id === state.selfPlayerId);
  const signed = (milli: bigint) => `+${formatPoints(String(milli))}`;
  const status = !summary ? '' : summary.locked ? t('locked') : summary.protected ? t('openPassword') : t('open');
  const goNow = () => navigate(`/?arcade=${arcade.lobbyId}`, { replace: true });
  const back = arcade.leader ? () => act('end') : goNow;
  return <main className={`room room-player arcade ar-result ${className}`} style={style}>
    <header className="ar-bar">
      <button type="button" className="ar-icon" aria-label={t('toLobby')} disabled={arcade.leader && (disabled || busy)} onClick={back}><Icon name="chevron-left" /></button>
      <span className="ar-bar-name"><strong>{summary?.title ?? ''}</strong>{status && <small><Icon name={summary?.locked ? 'lock' : 'lock-open'} />{status}</small>}</span>
      {summary && summary.members.length > 0 && <span className="ar-faces" role="img" aria-label={t('players', { count: summary.members.length })}>
        <span aria-hidden="true">{summary.members.slice(0, 2).map((member, index) => <Avatar key={index} look={member.look} size={26} />)}</span><span aria-hidden="true">{summary.members.length}</span></span>}
    </header>
    <div className="ar-page">
      <p className="ar-kicker">{summary ? t('roundGame', { number: summary.number, game: gameName(game) }) : gameName(game)}</p>
      <h1>{mine?.place ? t('youCame', { place: ordinal(mine.place) }) : t('roundOver')}</h1>
      {mine && <p className="ar-sub">{mine.result}{mine.result && ' · '}<strong>{t(mine.points === 1000n ? 'pointOne' : 'points', { points: signed(mine.points) })}</strong></p>}
      <section aria-label={t('results')}><ol className="ar-list">{rows.map(row => <li key={row.player.id} className={row.player.id === state.selfPlayerId ? 'you' : undefined}>
        <span className={`ar-place p${row.place ?? 0}`}>{row.place ?? '–'}</span>
        <Avatar look={row.player.look} size={32} />
        <span className="ar-name"><strong>{row.player.id === state.selfPlayerId ? t('youName', { name: row.player.displayName }) : row.player.displayName}</strong>
          <small>{row.played ? row.result : t('noResult')}</small></span>
        <span className="ar-points">{row.played && <strong>{signed(row.points)}</strong>}{summary && <small>{t('total', { points: formatPoints(String(row.total)) })}</small>}</span>
      </li>)}</ol></section>
    </div>
    <footer className="ar-foot">
      {error && <p role="alert" className="error">{error}</p>}
      {arcade.leader ? <div className="ar-foot-row">
        <button type="button" className="ar-main" disabled={disabled || busy} onClick={() => act('end')}>{t('backToLobby')}</button>
        <PlayAgain lobbyId={arcade.lobbyId} disabled={disabled || busy} />
      </div> : <p className="ar-wait" role="status">{summary?.leaderName ? t('waitingFor', { name: summary.leaderName }) : t('waitingLeader')}
        <button type="button" className="ar-now" onClick={goNow}>{t('goNow')}</button></p>}
    </footer>
  </main>;
}
