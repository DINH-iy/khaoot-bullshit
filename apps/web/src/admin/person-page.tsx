import { accuracy, HEAD_TO_HEAD_GAMES, isHeadToHeadKey, winRate, type PersonRow, type PersonStanding, type RankingKey } from '@party/contracts';
import type { Role } from '@party/contracts';
import { RoleSelect } from './roles-panel.js';
import { fullMoment, seenThisWeek, shortMoment } from './people-time.js';

/** What the owner can do with a person; the People panel runs them (with their confirmations). */
export interface PersonActions {
  rename: (person: PersonRow) => void; viewKey: (person: PersonRow) => void; newKey: (person: PersonRow) => void;
  setRole: (person: PersonRow, roleId: string | null) => void; setSimpleEditor: (person: PersonRow, on: boolean) => void; roles: Role[] | undefined; signOut: (person: PersonRow) => void; remove: (person: PersonRow) => void;
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]!.toUpperCase()).join('');

/** "Today 10:04" (green dot when seen this week), the full moment on hover; "never" when never signed in. */
export function LastSeen({ at }: { at: string | null }) {
  return at ? <span className={seenThisWeek(at) ? 'seen-recent' : undefined} title={fullMoment(at)}>{shortMoment(at)}</span> : <span className="seen-never">never</span>;
}

/** One person's own page: their numbers, what they may do, their key and the rest of the actions. */
export function PersonPage({ person, busy, actions, standing, onOpen }: { person: PersonRow; busy: boolean; actions: PersonActions; standing: PersonStanding | undefined; onOpen?: (id: string) => void }) {
  const stats = standing?.stats;
  /** "#2 of 16" under a number, when the person has one (the place among everyone, worked out by the server). */
  const rank = (key: RankingKey) => { const place = standing?.places[key]; return place ? `#${place.toLocaleString()} of ${standing!.of.toLocaleString()}` : undefined; };
  const percent = (value: number | null) => value === null ? '–' : `${value}%`;
  const groups: [string, [string, React.ReactNode, (string | undefined)?][]][] = stats ? [
    ['Games', [
      ['Played', stats.games, rank('games')], ['Won', stats.wins, rank('wins')], ['Win %', percent(winRate(stats))],
      ['Top 3', stats.podiums, rank('podiums')], ['Points', stats.points.toLocaleString(), rank('points')], ['Minigames', stats.minigames],
    ]],
    ['Answers', [
      ['Right', stats.right, rank('right')], ['Wrong', stats.wrong, rank('wrong')], ['Right %', percent(accuracy(stats))],
    ]],
    ['Challenges', [
      ['Played', stats.duelsWon + stats.duelsLost + stats.duelsDrawn, rank('duelsPlayed')],
      ['Won', stats.duelsWon, rank('duelsWon')], ['Lost', stats.duelsLost, rank('duelsLost')], ['Draws', stats.duelsDrawn],
      ...stats.duelGames.map(game => [isHeadToHeadKey(game.game) ? HEAD_TO_HEAD_GAMES[game.game].name : game.game,
        `${game.won} won · ${game.lost} lost${game.drawn ? ` · ${game.drawn} draw` : ''}`] as [string, React.ReactNode]),
      ['Main rival', stats.rival ? <>{stats.rival.personId && onOpen ? <button type="button" className="person-link-button" onClick={() => onOpen(stats.rival!.personId!)}>{stats.rival.name}</button> : stats.rival.name}
        <small>{stats.rival.times}× played · {stats.rival.won} won, {stats.rival.lost} lost</small></> : '–'],
    ]],
    ['Arcade and side games', [
      ['Arcade rounds', stats.arcadeRounds], ['Arcade wins', stats.arcadeWins, rank('arcadeWins')],
      ['Side games', stats.sideRounds], ['Biggest win', `${stats.biggestWin.toLocaleString()} chips`], ['Chips now', person.chips.toLocaleString()],
    ]],
  ] : [];
  const facts: [string, React.ReactNode][] = [
    ['Last seen', <LastSeen at={person.lastSeenAt} />],
    ['Last game', stats?.lastGame ? <>{stats.lastGame.title} <small title={fullMoment(stats.lastGame.at)}>{shortMoment(stats.lastGame.at)}</small></> : '–'],
    ['Favourite game', stats?.favouriteGame ? <>{stats.favouriteGame.title} <small>{stats.favouriteGame.times}×</small></> : '–'],
    ['Phones', person.devices],
  ];
  return <article className="person-page" aria-labelledby="person-page-name">
    <header className="person-page-head">
      <span className={`person-initials large${person.canEdit ? ' is-editor' : ''}`} aria-hidden="true">{initials(person.name)}</span>
      <div><h2 id="person-page-name">{person.name}</h2>
        <p>{person.roleName ? `Player · ${person.roleName}` : 'Player'} · added <span title={fullMoment(person.createdAt)}>{shortMoment(person.createdAt)}</span></p></div>
    </header>

    <section className="person-card" aria-labelledby="person-stats"><h3 id="person-stats">Stats</h3>
      <dl className="person-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {!stats && <p className="person-hint">Loading the totals…</p>}
      {groups.map(([heading, items]) => <div key={heading} className="person-stat-group"><h4>{heading}</h4>
        <dl className="person-stats">{items.map(([label, value, place]) => <div key={label}><dt>{label}</dt><dd>{value}</dd>{place && <small className="person-rank">{place}</small>}</div>)}</dl></div>)}
      <p className="person-hint">Counted over finished games with a personal key; practice rooms do not count.</p></section>

    <section className="person-card" aria-labelledby="person-access"><h3 id="person-access">What {person.name} may do</h3>
      <label className="person-role">Role <RoleSelect value={person.roleId ?? null} roles={actions.roles} label={`Role of ${person.name}`} disabled={busy} onChange={roleId => actions.setRole(person, roleId)} /></label>
      {/* Only for someone who can work on games: the same editor with fewer choices (redesign 7.7). */}
      {person.roleId && <label className="person-check"><input type="checkbox" checked={person.simpleEditor === true} disabled={busy} onChange={event => actions.setSimpleEditor(person, event.target.checked)} /> Simple editor <small>Templates and plain words; the full editor’s options are hidden.</small></label>}
      <p className="person-hint">What each role may do is set under Admin → Roles. Without a role, {person.name} is a player only. Nobody but you sees the admin menu.</p></section>

    <section className="person-card" aria-labelledby="person-key"><h3 id="person-key">Personal key</h3>
      {person.key && <p className="person-key"><code>{person.key}</code></p>}
      <p className="person-hint">Typed once on a phone (or opened as a link), that phone always joins as {person.name}.</p>
      <div className="person-buttons">
        <button type="button" className="quiet" disabled={busy || !person.hasKey || person.key === null} onClick={() => actions.viewKey(person)}>Share key</button>
        <button type="button" className="quiet" disabled={busy} onClick={() => actions.newKey(person)}>New key…</button>
        <button type="button" className="quiet" disabled={busy || !person.devices} onClick={() => actions.signOut(person)}>Sign out phones…</button>
      </div></section>

    <section className="person-card" aria-labelledby="person-account"><h3 id="person-account">Account</h3>
      <div className="person-buttons">
        <button type="button" className="quiet" disabled={busy} onClick={() => actions.rename(person)}>Rename…</button>
        <button type="button" className="danger" disabled={busy} onClick={() => actions.remove(person)}>Remove {person.name}…</button>
      </div></section>
  </article>;
}
