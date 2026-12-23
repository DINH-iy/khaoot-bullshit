import { CountUp, useListMotion, useSlidingChoice } from '../ui/motion-hooks.js';
import { useEffect, useRef, useState } from 'react';
import { ARCADE_TERRITORY, arcadeTerritoryMinutes, ARCADE_PASSWORD_MIN, ARCADE_PASSWORD_MAX, ARCADE_MAX_TEAMS, ArcadeLobbyViewSchema, HEAD_TO_HEAD_KEYS, MINIGAME_KEYS, ARCADE_GEO_PLAYS, SHARED_SCREEN_MINIGAMES, SOLO_MINIGAMES, arcadeGeoPlay, arcadeSettings, TEAM_MINIGAMES, isHeadToHeadKey, isMinigameKey, type ArcadeGame, type ArcadeGameSettings, type ArcadeLobbyView, type ArcadePick, type ArcadeTeams, type GraphLibraryEntry, ArcadeGraphsSchema } from '@party/contracts';
import { newId, roomApi } from '../room/api.js';
import { isUnavailablePageError, navigate, replaceWithHome } from '../navigation.js';
import { CopyButton, useQr } from '../room/join-qr.js';
import { Avatar } from '../players/avatar.js';
import { gameName, gameDescription } from '../presentation/game-names.js';
import { GameCover } from '../presentation/game-cover.js';
import { MAP_GAME, mapCover, mapName, mapStart } from './map-games.js';
import { Icon } from '../presentation/icons.js';
import { BottomSheet } from '../room-extras/bottom-sheet.js';
import { useSiteLookFrame } from '../presentation/site-look.js';
import { useTexts } from '../i18n/texts.js';
import { ArcadeJoinPage } from './arcade-join.js';
import { arcadeProblem, arcadeResult } from './arcade-text.js';
import { ArcadeGameSettingsFields, arcadeSettingsSummary, hasArcadeSettings, settingsChanged } from './game-settings.js';
import './arcade-home.css';
import './arcade-lobby.css';

// The lobby checks in every few seconds: that keeps this browser present (and the leader the leader).
const POLL_MS = 2500;
type Words = ReturnType<typeof useTexts<'arcade-lobby'>>;
const whole = (milli: string) => { const value = Number(milli) / 1000; return Number.isInteger(value) ? String(value) : value.toFixed(1); };

/**
 * One lobby (page 27: Arc_lead, Arc_leadTeams, Arc_watch): a short bar (players, invite and settings behind icon
 * buttons), the next round's card, the rounds played, and the one action pinned at the bottom. Lists open in sheets.
 */
export function ArcadeLobby({ lobbyId }: { lobbyId: string }) {
  const t = useTexts('arcade-lobby');
  const frame = useSiteLookFrame();
  const [lobby, setLobby] = useState<ArcadeLobbyView | null>(null); const [error, setError] = useState(''); const [gone, setGone] = useState(false);
  const [tick, setTick] = useState(0); const refresh = () => setTick(value => value + 1);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const memberList = useRef<HTMLUListElement>(null);
  useListMotion(memberList, (lobby?.members ?? []).map(member => member.id).join());
  const [roundIndex, setRoundIndex] = useState(0);
  const entering = useRef(false);
  useEffect(() => {
    let mounted = true;
    const leave = () => { setGone(true); replaceWithHome(); };
    const load = () => { void roomApi(`/api/arcade/lobbies/${lobbyId}`).then(data => {
      if (!mounted) return;
      const next = ArcadeLobbyViewSchema.parse(data);
      if (next.closed) leave();
      else setLobby(next);
    }).catch(cause => {
      if (!mounted) return;
      if (isUnavailablePageError(cause)) leave();
      else setError(arcadeProblem(cause));
    }); };
    load(); const timer = setInterval(load, POLL_MS);
    return () => { mounted = false; clearInterval(timer); };
  }, [lobbyId, tick]);
  // A round this browser plays in: straight into its room.
  useEffect(() => {
    if (!lobby?.round?.seated || entering.current) return; entering.current = true;
    void roomApi<{ sessionId: string }>(`/api/arcade/lobbies/${lobbyId}/enter`, {}).then(result => navigate(`/?room=${result.sessionId}`))
      .catch(cause => { entering.current = false; setError(arcadeProblem(cause)); });
  }, [lobby?.round?.seated, lobby?.round?.number]);
  // A round that just finished: back to the newest card.
  const newest = lobby?.rounds[0]?.number;
  useEffect(() => { setRoundIndex(0); }, [newest]);
  const act = (path: string, body: unknown = {}) => { setError(''); void roomApi(`/api/arcade/lobbies/${lobbyId}/${path}`, body).then(refresh).catch(cause => setError(arcadeProblem(cause))); };
  const close = () => setSheet(null);

  if (gone) return null;
  if (!lobby || !lobby.me) return <ArcadeJoinPage lobby={lobby} error={error} onJoined={refresh} />;

  const me = lobby.me; const leader = lobby.members.find(member => member.leader);
  const rounds = lobby.rounds.length ? lobby.rounds : lobby.lastRound ? [lobby.lastRound] : [];
  // The round shown in the history (0 = newest); a new round coming in keeps the view on the newest.
  const shownIndex = Math.min(roundIndex, Math.max(0, rounds.length - 1)); const shown = rounds[shownIndex];
  const url = `${location.origin}/?arcade=${lobby.id}`;
  // The player count is on the avatar button next to it, so the status stays one short word.
  const status = lobby.locked ? t('statusLocked') : lobby.protected ? t('statusPassword') : t('statusOpen');
  const leaderName = leader?.displayName ?? t('theLeader');
  const leave = () => { void roomApi(`/api/arcade/lobbies/${lobbyId}/leave`, {}).then(() => navigate('/?arcade')).catch(cause => setError(arcadeProblem(cause))); };
  return <main className={`room ah al arcade arcade-lobby ${frame.className}`} style={frame.style}>
    <header className="al-bar">
      <a className="al-icon" href="/?arcade" aria-label={t('allLobbies')}><Icon name="chevron-left" /></a>
      <div className="al-name"><h1>{lobby.title}</h1>
        <p><Icon name={lobby.locked ? 'lock' : 'lock-open'} />{status}</p></div>
      <button type="button" className="al-people" aria-haspopup="dialog" onClick={() => setSheet('players')}>
        <span className="al-stack" aria-hidden="true">{lobby.members.slice(0, 2).map(member => <Avatar key={member.id} look={member.look} size={26} />)}</span>
        <span><span className="visually-hidden">{t('players')} </span>{lobby.members.length}</span></button>
      <button type="button" className="al-icon" aria-label={t('invite')} aria-haspopup="dialog" onClick={() => setSheet('invite')}><Icon name="user-plus" /></button>
      <button type="button" className="al-icon" aria-label={t('lobbySettings')} aria-haspopup="dialog" onClick={() => setSheet('settings')}><Icon name="settings" /></button>
    </header>

    <div className="al-main">
      {error && <p role="alert" className="join-error">{error}</p>}
      {lobby.round ? <section className="al-card al-next" aria-live="polite" aria-labelledby="round-heading">
        <p className="al-kicker">{t('roundOn', { number: lobby.round.number })}</p>
        <div className="al-game static"><GameCover game={lobby.round.game} />
          <span className="al-game-text"><strong id="round-heading">{gameName(lobby.round.game)}</strong><small>{lobby.round.seated ? t('goingIn') : t('startedBefore')}</small></span></div>
      </section>
        : <PickRound lobbyId={lobby.id} players={lobby.members.length} pick={lobby.pick}
          {...(me.leader ? { onPick: (pick: ArcadePick) => act('pick', pick), onStart: (game: ArcadeGame, teams: ArcadeTeams | null, graph?: string, settings?: ArcadeGameSettings) => act('rounds', { roundId: newId(), game, teams, ...(graph ? { graph } : {}), ...(settings ? { settings } : {}) }) }
            : { chooser: leader?.displayName ?? t('theLeaderStart') })} />}

      {rounds.length > 0 && <RoundHistory rounds={rounds} me={me.memberId} index={shownIndex} onIndex={setRoundIndex} onScores={() => setSheet('scores')} />}
    </div>

    {/* The one action of this screen, always in reach at the bottom (the leader's Play sits in the picker form). */}
    {(lobby.round || !me.leader) && <div className="al-action">
      {lobby.round ? me.leader && !lobby.round.seated ? <button type="button" className="al-play quiet" onClick={() => act('round/end')}>{t('endRound')}</button>
        : <p className="al-waiting" role="status">{lobby.round.seated ? t('goingIn') : t('roundInProgress')}</p>
        : me.leader ? null
        : <p className="al-waiting" role="status">{t('waitingFor', { name: leaderName })}</p>}
    </div>}

    {sheet === 'players' && <BottomSheet title={t('playersTitle', { count: lobby.members.length })} onClose={close}>
      <ul ref={memberList} className="al-members">{lobby.members.map(member => <li key={member.id} data-flip-key={member.id} className={member.connected ? undefined : 'away'}>
        <span className="al-member-face"><Avatar look={member.look} size={40} /><span className={`al-dot${member.connected ? '' : ' off'}`} role="img" aria-label={member.connected ? t('online') : t('away')} /></span>
        <span className="al-member-name">{member.id === me.memberId ? t('youName', { name: member.displayName }) : member.displayName}</span>
        {member.leader && <span className="al-tag">{t('leader')}</span>}{member.playing && <span className="al-tag">{t('playing')}</span>}
        {!member.connected && <span className="al-tag" aria-hidden="true">{t('away')}</span>}</li>)}</ul>
    </BottomSheet>}
    {sheet === 'invite' && <BottomSheet title={t('invite')} onClose={close}>
      <InviteCard url={url} lobby={lobby} leader={me.leader} onLock={locked => act('lock', { locked })} /></BottomSheet>}
    {sheet === 'settings' && <BottomSheet title={t('lobbySettings')} onClose={close}>
      <div className="al-settings">
        {me.leader ? <>
          <SettingSwitch label={t('lock')} hint={t('lockedHint')} on={lobby.locked} onChange={locked => act('lock', { locked })} />
          <LobbyPassword lobby={lobby} onChanged={refresh} />
        </> : <p className="al-meta">{t('runsLobby', { name: leaderName })}</p>}
        <div className="al-foot"><button type="button" className="al-leave" onClick={leave}>{t('leave')}</button><button type="button" className="al-done" onClick={close}>{t('done')}</button></div>
        <p className="al-meta">{t('closesAfter')}</p>
      </div>
    </BottomSheet>}
    {sheet === 'scores' && <BottomSheet title={t('scores')} onClose={close}>
      <ScoresSheet lobby={lobby} shown={shown} me={me.memberId} t={t} />
    </BottomSheet>}
  </main>;
}

type Sheet = 'players' | 'invite' | 'settings' | 'scores';
type RoundResults = ArcadeLobbyView['rounds'][number];

/**
 * Scores (Arc_scores): the lobby's totals, with wins under the points and your own row lit; under it the full
 * results of the round shown in the history (its card only has the top three and you).
 */
function ScoresSheet({ lobby, shown, me, t }: { lobby: ArcadeLobbyView; shown: RoundResults | undefined; me: string; t: Words }) {
  const roundCount = Math.max(0, ...lobby.rounds.map(round => round.number), lobby.lastRound?.number ?? 0);
  const table = useRef<HTMLOListElement>(null);
  useListMotion(table, lobby.totals.map(row => row.memberId).join());
  return <div className="al-scores">
    {lobby.totals.length > 0 && <section aria-label={t('totalIn')}>
      <p className="al-meta">{t('totalIn')} · {roundCount === 1 ? t('roundOne') : t('roundsN', { count: roundCount })}</p>
      <ol ref={table} className="al-table">{lobby.totals.map((row, index) => <li key={row.memberId} data-flip-key={row.memberId} className={row.memberId === me ? 'mine' : undefined}>
        <span className={`al-place p${index + 1}`}>{index + 1}</span><Avatar look={row.look} size={32} />
        <span className="al-row-name"><strong>{row.memberId === me ? t('youName', { name: row.displayName }) : row.displayName}</strong></span>
        <span className="al-row-value"><strong><CountUp value={Number(row.pointsMilli)} format={milli => t('pts', { count: whole(String(milli)) })} /></strong><small>{row.wins === 1 ? t('winOne') : t('wins', { count: row.wins })}</small></span></li>)}</ol>
    </section>}
    {shown && <section aria-label={t('roundOf', { number: shown.number, game: gameName(shown.game) })}>
      <p className="al-meta">{t('roundOf', { number: shown.number, game: gameName(shown.game) })}</p>
      <ol className="al-table">{shown.results.map(row => <li key={row.memberId} className={row.memberId === me ? 'mine' : undefined}>
        <span className={`al-place p${row.place ?? 0}`}>{row.place ? `${row.place}. ` : '–'}</span><Avatar look={row.look} size={32} />
        <span className="al-row-name"><strong>{row.memberId === me ? t('youName', { name: row.displayName }) : row.displayName}</strong>
          {!shown.teams && isMinigameKey(shown.game) && <small>{arcadeResult(shown.game, row.value)}</small>}</span>
        <span className="al-row-value"><strong className="al-plus">{t('plus', { points: whole(row.pointsMilli) })}</strong></span></li>)}</ol>
    </section>}
  </div>;
}

/**
 * Draw the Graph: which chart. "Random" takes one from all collections (every graph in the games authors made, and the
 * built-in sample); or one chart, picked from the list grouped by collection. Only questions and labels come here.
 */
function GraphChoice({ lobbyId, value, disabled, onChange }: { lobbyId: string; value: string | undefined; disabled: boolean; onChange: (value: string | undefined) => void }) {
  const t = useTexts('arcade-lobby');
  const [graphs, setGraphs] = useState<GraphLibraryEntry[] | null>(null); const [open, setOpen] = useState(false);
  useEffect(() => { void roomApi(`/api/arcade/lobbies/${lobbyId}/graphs`).then(data => setGraphs(ArcadeGraphsSchema.parse(data).graphs)).catch(() => setGraphs([])); }, [lobbyId]);
  const chosen = value ? graphs?.find(entry => entry.id === value) : undefined;
  const collections = [...new Set((graphs ?? []).map(entry => entry.collection))];
  const label = chosen ? chosen.question : value && !graphs ? t('loading') : t('randomGraph');
  return <div className="al-row"><span className="al-row-label" aria-hidden="true">{t('graph')}</span>
    {disabled ? <p className="al-graph static">{label}</p>
      : <button type="button" className="al-graph" aria-haspopup="dialog" onClick={() => setOpen(true)}><span><span className="visually-hidden">{t('graphIs')}</span>{label}</span><span className="al-change">{t('change')}</span></button>}
    {open && <BottomSheet title={t('chooseGraph')} onClose={() => setOpen(false)} resizable>
      <button type="button" className="arcade-graph-option" aria-pressed={!value} onClick={() => { onChange(undefined); setOpen(false); }}>
        <strong>{t('randomGraph')}</strong><small>{graphs ? graphs.length === 1 ? t('graphOne') : t('graphsN', { count: graphs.length }) : t('loading')}</small></button>
      {collections.map(collection => <div key={collection} role="group" aria-label={collection} className="arcade-game-group"><h3>{collection}</h3>
        <div className="arcade-graph-list">{graphs!.filter(entry => entry.collection === collection).map(entry => <button key={entry.id} type="button" className="arcade-graph-option" aria-pressed={entry.id === value}
          onClick={() => { onChange(entry.id); setOpen(false); }}><strong>{entry.question}</strong>
          {(entry.yLabel || entry.startLabel) && <small>{[entry.yLabel, entry.startLabel && entry.endLabel ? `${entry.startLabel}–${entry.endLabel}` : entry.startLabel].filter(Boolean).join(' · ')}</small>}</button>)}</div></div>)}
    </BottomSheet>}
  </div>;
}

/**
 * The lobby's rounds, newest first, as cards to swipe through (older to the right), each with its top three and your
 * own place. The arrows and dots do the same for a mouse or keyboard; Scores opens the lobby's totals and the shown round.
 */
function RoundHistory({ rounds, me, index, onIndex, onScores }: { rounds: RoundResults[]; me: string; index: number; onIndex: (index: number) => void; onScores: () => void }) {
  const t = useTexts('arcade-lobby');
  const track = useRef<HTMLDivElement>(null);
  const go = (next: number) => {
    const target = Math.max(0, Math.min(rounds.length - 1, next)); const node = track.current;
    node?.scrollTo({ left: target * node.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    onIndex(target);
  };
  // Keep the shown card in place when the list changes (a new round arrives and the view stays on index 0).
  useEffect(() => { const node = track.current; if (node && Math.round(node.scrollLeft / Math.max(1, node.clientWidth)) !== index) node.scrollLeft = index * node.clientWidth; }, [index, rounds.length]);
  return <section className="al-card al-rounds" aria-label={t('roundsPlayed')} aria-roledescription="carousel">
    <div ref={track} className="al-track" tabIndex={0} aria-label={t('roundsNewest')}
      onScroll={event => { const node = event.currentTarget; const at = Math.round(node.scrollLeft / Math.max(1, node.clientWidth)); if (at !== index) onIndex(at); }}
      onKeyDown={event => { if (event.key === 'ArrowRight') { event.preventDefault(); go(index + 1); } if (event.key === 'ArrowLeft') { event.preventDefault(); go(index - 1); } }}>
      {rounds.map((round, position) => <RoundCard key={round.number} round={round} me={me} newest={position === 0} hidden={position !== index} />)}
    </div>
    <div className="al-rounds-nav">
      <button type="button" className="al-arrow" aria-label={t('newer')} disabled={index === 0} onClick={() => go(index - 1)}><Icon name="chevron-left" /></button>
      <span className="al-dots" aria-hidden="true">{rounds.length <= 10 ? rounds.map((round, position) => <span key={round.number} className={position === index ? 'on' : undefined} />)
        : `${index + 1} / ${rounds.length}`}</span>
      <button type="button" className="al-arrow" aria-label={t('older')} disabled={index === rounds.length - 1} onClick={() => go(index + 1)}><Icon name="chevron-right" /></button>
      <button type="button" className="al-small arcade-last-more" aria-haspopup="dialog" onClick={onScores}>{t('scores')}</button>
    </div>
  </section>;
}

function RoundCard({ round, me, newest, hidden }: { round: RoundResults; me: string; newest: boolean; hidden: boolean }) {
  const t = useTexts('arcade-lobby');
  const top = round.results.slice(0, 3); const mine = round.results.find(row => row.memberId === me);
  const rows = mine && !top.includes(mine) ? [...top, mine] : top;
  const measured = (row: RoundResults['results'][number]) => round.teams || !isMinigameKey(round.game) ? '' : arcadeResult(round.game, row.value);
  const id = `round-${round.number}-heading`;
  return <article className="al-round" aria-labelledby={id} aria-hidden={hidden || undefined}>
    <div className="al-round-head"><Icon name="trophy" /><h2 id={id}>{t('roundOf', { number: round.number, game: gameName(round.game) })}</h2>{newest && <span className="al-tag accent">{t('latest')}</span>}</div>
    {rows.length ? <ol className="al-podium">{rows.map(row => <li key={row.memberId} className={row.memberId === me ? 'mine' : undefined}>
      <span className={`al-place p${row.place ?? 0}`}>{row.place ?? '–'}</span><Avatar look={row.look} size={28} />
      <span className="al-podium-name"><strong>{row.memberId === me ? t('youName', { name: row.displayName }) : row.displayName}</strong>{measured(row) && <small>{measured(row)}</small>}</span>
      <span className="al-plus">{t('plus', { points: whole(row.pointsMilli) })}</span></li>)}</ol>
      : <p className="al-meta">{t('noResults')}</p>}
  </article>;
}

/** A labelled segmented bar: equal parts on one line, the chosen one lit (also shown read-only to the other players). */
function Segments<T extends string | number>({ label, value, options, disabled, onChange }: {
  label: string; value: T; options: { value: T; text: string; name: string }[]; disabled: boolean; onChange: (value: T) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  useSlidingChoice(row, value);
  return <div className="al-row"><span className="al-row-label" aria-hidden="true">{label}</span>
    <div ref={row} className="al-seg" role="group" aria-label={label}>{options.map(option =>
      <button key={option.value} type="button" aria-pressed={option.value === value} aria-label={option.name} disabled={disabled} onClick={() => onChange(option.value)}>{option.text}</button>)}</div></div>;
}

/** An on/off setting as a switch with its label and what it means now. */
function SettingSwitch({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={on} className="al-switch" onClick={() => onChange(!on)}>
    <span><strong>{label}</strong><small>{hint}</small></span><span className="al-switch-track" aria-hidden="true"><span /></span></button>;
}

/**
 * The next round: the game as a cover tile, its settings, and alone or in teams. The leader changes them (each change is
 * sent to the lobby) and starts with the pinned Play button; everyone else sees the same card read-only, following along.
 */
function PickRound({ lobbyId, players, pick, chooser, onPick, onStart }: {
  lobbyId: string; players: number; pick: ArcadePick | null; chooser?: string;
  onPick?: (pick: ArcadePick) => void; onStart?: (game: ArcadeGame, teams: ArcadeTeams | null, graph?: string, settings?: ArcadeGameSettings) => void;
}) {
  const t = useTexts('arcade-lobby');
  const watching = chooser !== undefined;
  const [choosing, setChoosing] = useState(false); const [setting, setSetting] = useState(false);
  const fromPick = () => ({ game: pick?.game ?? 'reaction' as ArcadeGame, teamCount: pick?.teams?.count ?? 0, formation: pick?.teams?.formation ?? 'random' as ArcadeTeams['formation'], graph: pick?.graph, settings: pick?.settings ?? {} });
  // The leader starts from the stored choice (also after taking over) and then keeps their own; watchers always show the stored one.
  const [own, setOwn] = useState(fromPick);
  const { game, teamCount, formation, graph, settings } = watching ? fromPick() : own;
  // Each game keeps its own settings in the lobby (changing one game's never touches another's).
  const chosen = settings[game];
  const choose = (next: Partial<typeof own>) => {
    const value = { ...own, ...next }; setOwn(value);
    onPick?.({ game: value.game, teams: value.teamCount >= 2 ? { count: value.teamCount, formation: value.formation } : null, ...(value.graph ? { graph: value.graph } : {}),
      ...(Object.keys(value.settings).length ? { settings: value.settings } : {}) });
  };
  const setGameSettings = (next: ArcadeGameSettings) => { const { [game]: _old, ...others } = settings; choose({ settings: next.seconds === undefined && !Object.keys(next.values ?? {}).length ? others : { ...others, [game]: next } }); };
  const duel = isHeadToHeadKey(game);
  // Territory as one game (board 16): alone, everyone their own colour, with 2 to 6 players; more play in teams.
  const territory = game === ARCADE_TERRITORY;
  const teamOnly = territory ? players > ARCADE_MAX_TEAMS : !duel && TEAM_MINIGAMES.includes(game);
  // Games always played alone (Undercover, Draw the Graph…) offer no teams.
  const soloOnly = !duel && !territory && SOLO_MINIGAMES.includes(game);
  // Never more teams than players; a team-only minigame needs at least two.
  const most = Math.min(ARCADE_MAX_TEAMS, Math.max(2, players));
  const count = duel || soloOnly ? 0 : teamOnly && teamCount < 2 ? 2 : Math.min(teamCount, most);
  const enough = players >= Math.max(duel || territory ? 2 : 1, count);
  const teamCounts = Array.from({ length: most - 1 }, (_, index) => index + 2);
  // Switching back to teams brings back the last number of teams the leader chose.
  const [lastCount, setLastCount] = useState(Math.max(2, own.teamCount));
  const summary = arcadeSettingsSummary(game, chosen);
  // The map games (page 49) are one game played eight ways: the tile names the way, with its places and minutes.
  const mapPlay = game === MAP_GAME ? arcadeGeoPlay(chosen?.values) : null;
  const mapRound = mapPlay ? arcadeSettings(game, chosen) : null; const mapCount = Number((mapRound?.values['draw'] as { count?: number } | undefined)?.count ?? 0);
  const turns = territory ? Number(arcadeSettings(game, chosen)?.values['turns'] ?? 10) : 0;
  const tile = <><GameCover game={game} look={mapPlay ? mapCover(mapPlay) : undefined} />
    <span className="al-game-text"><strong>{duel ? t('duel', { game: gameName(game) }) : mapPlay ? mapName(mapPlay) : gameName(game)}</strong>
      <small>{mapPlay ? t('mapRound', { count: mapCount, minutes: Math.max(1, Math.round(mapCount * ((mapRound?.seconds ?? 30) + 12) / 60)) })
        : territory ? t('territoryRound', { count: turns, minutes: arcadeTerritoryMinutes(turns) }) : gameDescription(game)}</small></span></>;
  return <><form id="arcade-pick" className="al-card al-next" aria-labelledby="pick-heading"
    onSubmit={event => { event.preventDefault(); if (enough) onStart?.(game, count ? { count, formation } : null, game === 'draw-the-graph' ? graph : undefined, chosen); }}>
    <div className="al-next-head"><h2 id="pick-heading" className="al-kicker">{t('nextRound')}</h2>
      {watching && <p className="al-choosing" role="status"><Icon name="star" /> {t('isChoosing', { name: chooser })}</p>}</div>
    {watching ? <div className="al-game static">{tile}</div>
      : <button type="button" className="al-game" aria-haspopup="dialog" onClick={() => setChoosing(true)}>
        {tile}<span className="al-small">{t('change')}</span></button>}
    {/* The game's own settings (round time, targets, a duel's rules) in one row under the game; the others can look but not change. */}
    {hasArcadeSettings(game) && <button type="button" className="al-settings-row arcade-settings-row" aria-haspopup="dialog" data-changed={Boolean(summary) || undefined}
      onClick={() => setSetting(true)}>
      {/* The spoken name starts with what is visible ("Game settings Standard"), then says which game. */}
      <Icon name="settings" /><span>{t('gameSettings')}</span><small>{summary || t('standard')}</small><span className="visually-hidden">, {gameName(game)}</span><Icon name="chevron-right" /></button>}
    {setting && <BottomSheet title={t('settingsOf', { game: gameName(game) })} onClose={() => setSetting(false)} roomy>
      {watching && <p className="al-meta"><Icon name="star" /> {t('setsThese', { name: chooser })}</p>}
      <ArcadeGameSettingsFields game={game} chosen={chosen} disabled={watching} onChange={setGameSettings} />
      {!watching && <div className="al-foot"><button type="button" className="al-quiet" disabled={!settingsChanged(chosen)} onClick={() => setGameSettings({})}>{t('backToStandard')}</button>
        <button type="button" className="al-done" onClick={() => setSetting(false)}>{t('done')}</button></div>}
    </BottomSheet>}
    {/* Alone or in teams; choosing teams opens how many and how they are made. Others see the same, read-only. */}
    {!duel && !soloOnly && <Segments label={t('play')} value={count > 0 ? 'teams' : 'alone'} disabled={watching}
      onChange={value => choose({ teamCount: value === 'teams' ? Math.min(lastCount, most) : 0 })}
      options={[...(teamOnly ? [] : [{ value: 'alone' as const, text: t('alone'), name: t('alone') }]), { value: 'teams' as const, text: t('inTeams'), name: t('inTeams') }]} />}
    {count > 0 && <>
      <Segments label={t('howManyTeams')} value={count} disabled={watching} onChange={value => { setLastCount(value); choose({ teamCount: value }); }}
        options={teamCounts.map(value => ({ value, text: String(value), name: t('teamsN', { count: value }) }))} />
      <Segments label={t('teamsMade')} value={formation} onChange={value => choose({ formation: value })} disabled={watching}
        options={[{ value: 'random' as const, text: t('random'), name: t('randomTeams') }, { value: 'players' as const, text: t('playersPick'), name: t('playersPickTeams') }]} />
    </>}
    {game === 'draw-the-graph' && <GraphChoice lobbyId={lobbyId} value={graph} disabled={watching} onChange={value => choose({ graph: value })} />}
    {isMinigameKey(game) && SHARED_SCREEN_MINIGAMES.includes(game) && game !== MAP_GAME && <p className="al-note"><Icon name="tv" /> {t('noTv')}</p>}
    {!enough && <p className="al-note">{duel ? t('duelNeedsTwo') : territory && !count ? t('territoryNeedsTwo') : t('teamsNeed', { count })}</p>}
    {/* The leader's Play: pinned at the bottom of the screen (see .al-action). */}
    {onStart && <div className="al-action"><button type="submit" className="al-play" disabled={!enough}><Icon name="play" /> {t('playGame', { game: gameName(game) })}</button></div>}
    {choosing && <BottomSheet title={t('chooseGame')} onClose={() => setChoosing(false)} roomy>
      {/* Maps first (page 49, board 01): each way of playing the map game is a tile of its own; it starts from its standard settings. */}
      <div role="group" aria-label={t('maps')} className="ah-solo"><p className="ah-solo-label">{t('mapsN', { count: ARCADE_GEO_PLAYS.length + 1 })}<span className="al-new">{t('new')}</span></p>
        <div className="ah-solo-grid">{ARCADE_GEO_PLAYS.map(play => <button key={play} type="button" className="ah-solo-game al-pick" aria-pressed={mapPlay === play}
          onClick={() => { choose({ game: MAP_GAME, settings: { ...settings, [MAP_GAME]: { values: mapStart(play) } } }); setChoosing(false); }}>
          <GameCover game={MAP_GAME} look={mapCover(play)} /><span className="ah-solo-name">{mapName(play)}</span></button>)}
          {/* Territory as one game (board 01: “A whole game”). */}
          <button type="button" className="ah-solo-game al-pick" aria-pressed={territory} onClick={() => { choose({ game: ARCADE_TERRITORY }); setChoosing(false); }}>
            <GameCover game={ARCADE_TERRITORY} /><span className="ah-solo-name">{gameName(ARCADE_TERRITORY)}</span><small>{t('wholeGame')}</small></button></div></div>
      {/* Then head-to-head, then the minigames (board 01). */}
      {([['headToHead', 'headToHeadN', HEAD_TO_HEAD_KEYS], ['minigames', 'minigamesN', MINIGAME_KEYS.filter(key => key !== MAP_GAME)]] as const).map(([group, heading, keys]) =>
        <div key={group} role="group" aria-label={t(group)} className="ah-solo"><p className="ah-solo-label">{t(heading, { count: keys.length })}</p>
          <div className="ah-solo-grid">{keys.map(key => <button key={key} type="button" className="ah-solo-game al-pick" aria-pressed={key === game}
            onClick={() => { choose({ game: key }); setChoosing(false); }}>
            <GameCover game={key} /><span className="ah-solo-name">{gameName(key)}</span>{isMinigameKey(key) && TEAM_MINIGAMES.includes(key) ? <small>{t('teamsTag')}</small> : null}</button>)}</div></div>)}
    </BottomSheet>}
  </form>
  {/* What one turn is (board 16): a card of its own under the round card. */}
  {territory && <section className="al-card al-turn" aria-labelledby="turn-heading"><h3 id="turn-heading">{t('oneTurn')}</h3>
    <ol>{(['turnPlay', 'turnPick', 'turnBattle'] as const).map((key, index) => <li key={key}><span aria-hidden="true">{index + 1}</span>{t(key)}</li>)}</ol></section>}
  </>;
}

/** Invite (Arc_invite): the QR code on white, the link with Copy, and whether new players can get in (the leader locks it here too). */
function InviteCard({ url, lobby, leader, onLock }: { url: string; lobby: ArcadeLobbyView; leader: boolean; onLock: (locked: boolean) => void }) {
  const t = useTexts('arcade-lobby');
  const image = useQr(url);
  const shown = url.replace(/^https?:\/\//, '');
  return <section className="al-invite" aria-label={t('inviteLink')}>
    {image && <figure className="al-qr"><img src={image.src} width={image.pixels} height={image.pixels} alt="" /><figcaption>{t('scanToJoin')}</figcaption></figure>}
    <div className="al-line"><a href={url}>{shown}</a><CopyButton text={url} label={t('copyLink')} /></div>
    <div className="al-line"><span><Icon name={lobby.locked ? 'lock' : 'lock-open'} />{lobby.locked ? t('statusLocked') : lobby.protected ? t('openPasswordSet') : t('statusOpen')}</span>
      {leader && <button type="button" className="al-small" onClick={() => onLock(!lobby.locked)}>{lobby.locked ? t('unlockButton') : t('lockButton')}</button>}</div>
    {lobby.locked && <p className="al-meta">{t('unlockFirst')}</p>}
    {lobby.protected && <p className="al-meta">{t('sharePassword')}</p>}
  </section>;
}

/** The lobby password (Arc_lobbySettings): one field; typing a new one offers Save, an empty field with a password set offers Remove. */
function LobbyPassword({ lobby, onChanged }: { lobby: ArcadeLobbyView; onChanged: () => void }) {
  const t = useTexts('arcade-lobby');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const save = async (next: string | null) => {
    setBusy(true); setNotice(''); setError('');
    try {
      await roomApi(`/api/arcade/lobbies/${lobby.id}/password`, { password: next });
      setPassword(''); setNotice(next ? t('passwordSaved') : t('passwordRemoved')); onChanged();
    } catch (cause) { setError(arcadeProblem(cause)); }
    finally { setBusy(false); }
  };
  const typed = password.trim().length > 0;
  return <form className="al-password" onSubmit={event => { event.preventDefault(); if (typed) void save(password); }}>
    <label htmlFor="lobby-password">{t('password')}</label>
    <div className="al-password-field">
      <input id="lobby-password" type="password" autoComplete="new-password" minLength={ARCADE_PASSWORD_MIN} maxLength={ARCADE_PASSWORD_MAX} value={password}
        placeholder={lobby.protected ? '••••••' : t('noPassword')} aria-describedby="lobby-password-state" onChange={event => setPassword(event.target.value)} />
      <span id="lobby-password-state" className="visually-hidden">{lobby.protected ? t('openPasswordSet') : t('noPassword')}</span>
      {typed ? <button type="submit" className="al-inline" disabled={busy}>{t('savePassword')}</button>
        : lobby.protected && <button type="button" className="al-inline danger" aria-label={t('removePasswordName')} disabled={busy} onClick={() => void save(null)}>{t('removePassword')}</button>}
    </div>
    {notice && <p role="status" className="al-meta">{notice}</p>}
    {error && <p role="alert" className="join-error">{error}</p>}
  </form>;
}
