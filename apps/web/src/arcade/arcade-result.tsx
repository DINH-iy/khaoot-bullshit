import { useEffect, useState, type CSSProperties } from 'react';
import { geoKm } from '../minigames/where-in-the-world/people.js';
import { PLACE_ANSWER_MS, lastPlace } from './arcade-map-reveal.js';
import { ArcadeRoundSummarySchema, MINIGAMES, type ArcadeRoundSummary, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { translate, useTexts } from '../i18n/texts.js';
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
export function arcadeResultShown(state: RoomSnapshot, mapDone = false): boolean {
  const stage = state.view.stage; const answer = stage?.reveal?.answer;
  return Boolean(state.arcade && state.role === 'player' && state.view.status === 'RUNNING' && stage?.revealed && !stage.teams && answer?.kind === 'minigame'
    && (LIST_GAMES.has(answer.game) || (mapDone && answer.game === 'where-in-the-world')));
}

/**
 * A map round's last place (page 49): its answer shows for a few seconds like the others, then the result page.
 * True once that time is over (counted from the server's reveal time, as the phones' countdown is).
 */
export function useArcadeMapDone(state: RoomSnapshot | undefined): boolean {
  const stage = state?.view.stage;
  const key = state?.arcade && stage?.revealed && stage.minigame?.geoPlace && lastPlace(stage) ? stage.id : null;
  const at = stage?.reveal?.at; const serverTime = state?.view.serverTime;
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    if (!key) return;
    const left = at && serverTime ? Date.parse(at) + PLACE_ANSWER_MS - Date.parse(serverTime) : 0;
    const timer = setTimeout(() => setDone(key), Math.max(0, left));
    return () => clearTimeout(timer);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- counted once per place, from when its answer arrived
  return Boolean(key && done === key);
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
  // A map round counts all its places: the room's totals (page 49, board 11).
  const map = game === 'where-in-the-world' && Boolean(stage.minigame?.geoPlace);
  const pointsOf = (playerId: string) => map ? BigInt(state.view.standings.find(row => row.playerId === playerId)?.amountMilli ?? '0')
    : reveal.awards.filter(award => award.playerId === playerId).reduce((sum, award) => sum + BigInt(award.amountMilli), 0n);
  const rows = state.players.map(player => {
    const entry = answer.entries.find(candidate => candidate.playerId === player.id); const points = pointsOf(player.id);
    const before = BigInt(summary?.totals.find(total => total.playerId === player.id)?.totalMilli ?? '0');
    const most = summary?.maxMilli ? t('ofMost', { points: formatPoints(String(points)), most: formatPoints(summary.maxMilli) }) : '';
    const played = map ? Boolean(summary?.places.some(place => place.rows.some(row => row.playerId === player.id))) || points > 0n : Boolean(entry);
    return { player, place: map ? null as number | null : entry?.place ?? null, result: map ? most : entry ? value(entry.value ?? null) : '', played, points, total: before + points };
  }).map((row, _, all) => map ? { ...row, place: 1 + all.filter(other => other.points > row.points).length } : row).sort((a, b) => (a.place ?? 999) - (b.place ?? 999) || (b.points > a.points ? 1 : b.points < a.points ? -1 : 0));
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
      {/* Your places (page 49, board 11): each with how far off and its points. */}
      {map && summary && summary.places.length > 0 && <section className="ar-places" aria-label={t('yourPlaces', { count: summary.places.length })}>
        <h2 className="ar-places-head">{t('yourPlaces', { count: summary.places.length })}</h2>
        <ol>{summary.places.map((place, index) => { const own = place.rows.find(entry => entry.playerId === state.selfPlayerId);
          return <li key={index}><span className="ar-place-pin" aria-hidden="true"><Icon name="map-pin" /></span><span className="ar-place-name">{place.name}</span>
            <small>{own?.value === null || own?.value === undefined ? '' : own.value === 0 ? translate('where-in-the-world', 'spotOn') : geoKm(own.value)}</small>
            <strong>{formatPoints(own?.pointsMilli ?? '0')}</strong></li>; })}</ol>
      </section>}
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
