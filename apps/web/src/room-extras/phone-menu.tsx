import { useState, type CSSProperties, type ReactNode } from 'react';
import { defaultLook, formatRoomCode, type PhoneMenuAction, type RoomSnapshot } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { useLanguage, type Language } from '../i18n/language.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { filterPlayers, HOST_LIST_SEARCH_FROM, PHONE_PLAYERS_SHOWN } from '../ui/growing-lists.js';
import { formatPoints } from '../room/results.js';
import { SheetRound, SheetRow, SheetRows, SheetTabs } from './sheet-parts.js';
import type { Unread } from './chat-feed.js';

// The phone's menu and the pages under it (canvas page 51): the menu itself, Scores (players and teams), Players and Leave.
// This phone, the chat, reactions and the side games have their own files; phone-dock.tsx puts them in one sheet.

const m = (key: TextKeyOf<'phone-menu'>, values?: Record<string, string | number>) => translate('phone-menu', key, values);
const x = (key: TextKeyOf<'room-extras'>, values?: Record<string, string | number>) => translate('room-extras', key, values);

/** 1st, 2nd… / 2e / 2. / locul 2: a place in the phone's language. */
export function place(n: number, language: Language) {
  if (language === 'nl') return `${n}e`; if (language === 'de') return `${n}.`; if (language === 'ro') return `locul ${n}`;
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${tail}`;
}
const points = (milli: string | bigint) => formatPoints(String(milli));

/** Everyone by points, most first (equal points: by name), and where each stood before the last scored round. */
export function standingsOf(state: RoomSnapshot) {
  const name = (id: string) => state.players.find(player => player.id === id)?.displayName ?? '';
  const totals = new Map((state.view.standings ?? []).map(entry => [entry.playerId, BigInt(entry.amountMilli)]));
  const order = (value: (id: string) => bigint) => (a: string, b: string) => { const difference = value(b) - value(a); return difference > 0n ? 1 : difference < 0n ? -1 : name(a).localeCompare(name(b)); };
  const ids = [...new Set([...state.players.map(player => player.id), ...totals.keys()])];
  const now = [...ids].sort(order(id => totals.get(id) ?? 0n));
  const gains = new Map((state.view.lastAwards ?? []).map(award => [award.playerId, BigInt(award.amountMilli)]));
  const before = gains.size ? [...ids].sort(order(id => (totals.get(id) ?? 0n) - (gains.get(id) ?? 0n))) : now;
  return now.map((id, index) => ({ id, name: name(id), milli: totals.get(id) ?? 0n, place: index + 1, moved: gains.size ? before.indexOf(id) - index : 0, gain: gains.get(id) ?? 0n }));
}

/** Your team now: its name and colour, from the scores' teams or the round's. */
export function teamOf(state: RoomSnapshot, playerId: string | null) {
  if (!playerId) return null;
  const standing = state.view.teamStandings?.find(team => team.memberIds.includes(playerId));
  if (standing) return { name: standing.name, color: standing.color };
  const round = state.view.stage?.teams?.teams.find(team => team.memberIds.includes(playerId));
  return round ? { name: round.name, color: round.color } : null;
}

export type MenuHomeProps = {
  state: RoomSnapshot; lobby: boolean; canSeeScores: boolean; chatOn: boolean; unread: Unread;
  sideGames: boolean; chips: number | null; challengesWaiting: number; needed: boolean;
  breakVotes: { votes: number; needed: number; voted: boolean } | null; onBreak: (vote: boolean) => void;
  birthday: ReactNode; reacting: boolean; icon: (action: PhoneMenuAction) => ReactNode;
  onChangeLook: () => void; onClose: () => void; go: (page: 'scores' | 'chat' | 'players' | 'games' | 'challenges' | 'react' | 'settings' | 'leave') => void;
};

/**
 * The menu (boards 51/01–05): you, Scores and Chat as two cards that say how it stands, the rest as a list (an option that is
 * off leaves no hole), This phone and Leave. While a round needs you, side games and challenges wait “After this round”.
 */
export function MenuHome({ state, lobby, canSeeScores, chatOn, unread, sideGames, chips, challengesWaiting, needed, breakVotes, onBreak, birthday, reacting, icon, onChangeLook, onClose, go }: MenuHomeProps) {
  const language = useLanguage();
  const me = state.players.find(player => player.id === state.selfPlayerId);
  const team = lobby ? null : teamOf(state, state.selfPlayerId);
  const mine = canSeeScores && !lobby ? standingsOf(state).find(row => row.id === state.selfPlayerId) : undefined;
  const here = state.players.filter(player => player.connected).length;
  const last = unread.last; const lastName = last ? (last.from === state.selfPlayerId ? m('you') : last.name) : '';
  const lastText = last ? (last.picture ? m('aPhoto') : last.gif ? m('aGif') : last.text) : '';
  const waits = needed ? m('afterRound') : undefined;
  return <div className="menu-home">
    <div className="menu-head">
      {me && <Avatar look={me.look} size={56} />}
      <span className="menu-head-text"><strong>{me?.displayName ?? ''}</strong>
        <small>{team ? <><span className="menu-team-dot" style={{ background: team.color }} />{team.name}</> : m('room', { code: formatRoomCode(state.roomCode) })}</small></span>
      <SheetRound label={x('changeLook')} onClick={() => { onClose(); onChangeLook(); }}><Icon name="pencil" size={20} /></SheetRound>
      <SheetRound label={translate('phone-sheet', 'close')} onClick={onClose}><Icon name="x" size={20} /></SheetRound>
    </div>
    {(canSeeScores || chatOn) && <div className="menu-cards">
      {canSeeScores && <button type="button" className="menu-card" onClick={() => go('scores')}>
        <span className="menu-card-label">{icon('scores')}{x('dockScores')}</span>
        <strong>{mine ? place(mine.place, language) : m('notYet')}</strong>
        <small>{mine ? x('pointsLine', { points: points(mine.milli) }) : m('startsWithGame')}</small></button>}
      {chatOn && <button type="button" className="menu-card" onClick={() => go('chat')}>
        <span className="menu-card-label">{icon('chat')}{translate('room-chat', 'title')}</span>
        <strong>{unread.total ? m('newCount', { count: unread.total > 99 ? '99+' : unread.total }) : m('nothingNew')}</strong>
        <small>{last ? `${lastName}: ${lastText}` : m('sayHi')}</small></button>}
    </div>}
    <SheetRows>
      <SheetRow icon={icon('players')} label={x('dockPlayers')} value={m('here', { count: here })} onClick={() => go('players')} />
      {sideGames && <SheetRow icon={icon('games')} label={x('sideGames')} dimmed={needed} value={waits ?? (chips === null ? undefined : translate('side-games', chips === 1 ? 'chip' : 'chipsN', { count: chips.toLocaleString() }))} onClick={() => go('games')} />}
      {sideGames && !state.arcade && <SheetRow icon={icon('challenge')} label={x('challenges')} dimmed={needed} value={waits} onClick={() => go('challenges')}>
        {!needed && challengesWaiting > 0 && <span className="menu-count" aria-label={m('waiting', { count: challengesWaiting })}>{challengesWaiting}</span>}</SheetRow>}
      {breakVotes && <SheetRow icon={icon('break')} label={m('break')} value={<span className="menu-break-count">{m('breakCount', { votes: breakVotes.votes, needed: breakVotes.needed })}</span>}>
        <button type="button" className={`menu-break-ask${breakVotes.voted ? ' is-voted' : ''}`} aria-pressed={breakVotes.voted} onClick={() => onBreak(!breakVotes.voted)}>{m(breakVotes.voted ? 'takeBack' : 'ask')}</button></SheetRow>}
      {birthday}
      {lobby && reacting && <SheetRow icon={icon('react')} label={m('reactionsAndSounds')} onClick={() => go('react')} />}
    </SheetRows>
    <div className={`menu-foot${state.arcade ? ' is-alone' : ''}`}>
      <button type="button" className="menu-foot-button" onClick={() => go('settings')}><Icon name="smartphone" size={20} />{x('thisPhone')}</button>
      {!state.arcade && <button type="button" className="menu-foot-button is-leave" onClick={() => go('leave')}><Icon name="log-out" size={20} />{x('leave')}</button>}
    </div>
  </div>;
}

/** Scores (boards 51/07–08): everyone with how they moved since the last round, yours lit; in teams also the teams. */
export function ScoresPage({ state, lobby }: { state: RoomSnapshot; lobby: boolean }) {
  const teams = state.view.teamStandings ?? [];
  const [tab, setTab] = useState<'players' | 'teams'>('players');
  const rows = standingsOf(state);
  const top = teams.reduce((most, team) => { const value = BigInt(team.amountMilli); return value > most ? value : most; }, 0n);
  const look = (id: string) => state.players.find(player => player.id === id)?.look ?? defaultLook(id);
  const ownTeam = teams.find(team => team.memberIds.includes(state.selfPlayerId ?? ''));
  // Before the game there is nothing to rank; once it runs everyone is listed, at 0 until the first points.
  if (lobby) return <p className="sheet-note">{translate('phone-dock', 'scoresLater')}</p>;
  return <>
    {teams.length > 0 && <SheetTabs label={x('dockScores')} value={tab} onChange={setTab} options={[{ value: 'players', label: x('dockPlayers') }, { value: 'teams', label: m('teams') }]} />}
    {tab === 'players' || !teams.length ? <ol className="menu-scores">{rows.map(row => <li key={row.id} className={row.id === state.selfPlayerId ? 'is-you' : undefined} data-top={row.place <= 3 || undefined}>
      <span className="menu-score-place">{row.place}</span><Avatar look={look(row.id)} size={38} />
      <span className="menu-score-name"><span>{row.name}{row.id === state.selfPlayerId ? x('you') : ''}</span>
        {row.moved !== 0 && <span className={`menu-score-move ${row.moved > 0 ? 'is-up' : 'is-down'}`}><Icon name={row.moved > 0 ? 'arrow-up' : 'arrow-down'} size={14} />
          <span className="visually-hidden">{translate('room', row.moved > 0 ? 'movedUp' : 'movedDown')} </span>{Math.abs(row.moved)}</span>}</span>
      {/* What the last round gave (page 53: the place card opens Scores with everyone's points this round). */}
      {row.gain !== 0n && <span className={`menu-score-gain${row.gain < 0n ? ' is-minus' : ''}`}>{row.gain > 0n ? '+' : ''}{points(row.gain)}</span>}
      <strong className="menu-score-points">{points(row.milli)}</strong></li>)}</ol>
    : <ul className="menu-teams">{[...teams].sort((a, b) => (BigInt(b.amountMilli) > BigInt(a.amountMilli) ? 1 : BigInt(b.amountMilli) < BigInt(a.amountMilli) ? -1 : 0)).map(team => {
      const share = top > 0n ? Math.max(0, Number(BigInt(team.amountMilli) * 1000n / top) / 10) : 0;
      return <li key={team.teamId} className={team === ownTeam ? 'is-yours' : undefined} style={{ '--team': team.color } as CSSProperties}>
        <div className="menu-team-top"><span className="menu-team-mark" aria-hidden="true">{team.celebration?.emoji ?? team.name.slice(0, 1).toUpperCase()}</span>
          <strong>{team.name}</strong><strong className="menu-team-points">{points(team.amountMilli)}</strong></div>
        <span className="menu-team-bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></span>
        <span className="menu-team-members">{team.memberIds.map(id => <span key={id}><Avatar look={look(id)} size={24} />{state.players.find(player => player.id === id)?.displayName ?? ''}</span>)}</span>
      </li>; })}</ul>}
  </>;
}

/**
 * Players (board 51/09): by team with the captain's crown, a private message and a challenge one tap away; someone away is
 * dimmed with “Away, seat kept”. A big room gets the search box and “and N more”.
 */
export function PlayersPage({ state, canChallenge, chatOn, onMessage, onChallenge }: {
  state: RoomSnapshot; canChallenge: boolean; chatOn: boolean; onMessage: (id: string) => void; onChallenge: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const searchable = state.players.length >= HOST_LIST_SEARCH_FROM;
  const found = searchable ? filterPlayers(state.players, query, 'all') : state.players;
  const shown = searchable && !query.trim() ? found.slice(0, PHONE_PLAYERS_SHOWN) : found;
  const captains = new Set((state.view.stage?.teams?.teams ?? []).map(team => team.captainId).filter(Boolean));
  const teams = state.view.teamStandings?.length ? state.view.teamStandings : (state.view.stage?.teams?.teams ?? []).map(team => ({ teamId: team.teamId ?? String(team.index), name: team.name, color: team.color, memberIds: team.memberIds }));
  const row = (player: RoomSnapshot['players'][number]) => { const self = player.id === state.selfPlayerId;
    return <li key={player.id} className={player.connected ? undefined : 'is-away'}>
      <Avatar look={player.look} size={40} />
      <span className="menu-player-text"><span className="menu-player-name">{self ? translate('phone-dock', 'you', { name: player.displayName }) : player.displayName}
        {captains.has(player.id) && <Icon name="crown" size={16} label={translate('room', 'captain')} />}</span>
        {!player.connected && <small>{m('away')}</small>}</span>
      {!self && player.connected && chatOn && <SheetRound label={m('messageTo', { name: player.displayName })} onClick={() => onMessage(player.id)}><Icon name="message-square" size={20} /></SheetRound>}
      {!self && player.connected && canChallenge && <SheetRound label={translate('phone-dock', 'challengeName', { name: player.displayName })} onClick={() => onChallenge(player.id)}><Icon name="swords" size={20} /></SheetRound>}
    </li>; };
  const grouped = teams.length > 0 && !query.trim() && !(searchable && found.length > shown.length);
  return <>
    {searchable && <label className="sheet-search"><Icon name="search" size={18} /><input type="search" value={query} placeholder={translate('phone-dock', 'findPlayer')} aria-label={translate('phone-dock', 'findPlayer')}
      onChange={event => setQuery(event.target.value)} /></label>}
    {grouped ? teams.map(team => { const members = shown.filter(player => team.memberIds.includes(player.id));
      return members.length > 0 && <section key={team.teamId} className="menu-player-group" aria-label={team.name}>
        <h3><span className="menu-team-dot" style={{ background: team.color }} />{team.name}<span className="menu-player-count">{members.length}</span></h3>
        <ul className="sheet-rows menu-players">{members.map(row)}</ul></section>; })
      : <ul className="sheet-rows menu-players">{shown.map(row)}</ul>}
    {grouped && shown.some(player => !teams.some(team => team.memberIds.includes(player.id))) && <ul className="sheet-rows menu-players">{shown.filter(player => !teams.some(team => team.memberIds.includes(player.id))).map(row)}</ul>}
    {searchable && !query.trim() && found.length > shown.length && <p className="sheet-note">{translate('phone-dock', 'morePlayers', { count: found.length - shown.length })}</p>}
    {searchable && query.trim() && !found.length && <p className="sheet-note">{translate('phone-dock', 'noPlayer')}</p>}
  </>;
}

/** Leave (board 51/18): your seat and points stay; Stay or Leave (red). */
export function LeavePage({ state, onStay }: { state: RoomSnapshot; onStay: () => void }) {
  const me = state.players.find(player => player.id === state.selfPlayerId);
  const mine = standingsOf(state).find(row => row.id === state.selfPlayerId);
  return <>
    <div className="menu-leave-card">{me && <Avatar look={me.look} size={40} />}
      <p>{mine && mine.milli > 0n ? translate('phone-dock', 'leaveText', { points: points(mine.milli) }) : translate('phone-dock', 'leaveTextNoPoints')}</p></div>
    <div className="menu-leave-buttons"><button type="button" className="menu-stay" onClick={onStay}>{translate('phone-dock', 'stay')}</button>
      <a className="menu-leave" href="/"><Icon name="log-out" size={20} />{x('leave')}</a></div>
  </>;
}
