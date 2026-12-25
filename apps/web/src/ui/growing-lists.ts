/**
 * Lists that grow with the room (docs/design/style.md › Growing lists). Nothing assumes a maximum: seats shrink in
 * steps, then become a wall of names; long lists show their first part and “and N more”. Small rooms keep the
 * layout they always had.
 */

/** Lobby seats on the shared screen. Up to 12 players: big seats, always a few empty ones (as before). 13–20: smaller
 * seats, 5 a row; 21–30: 6 a row; past 30: a wall of name chips, newest first, the first 48 and “and N more”. */
export type LobbyLayout =
  | { kind: 'seats'; size: 'large' | 'medium' | 'small'; columns: number | null; empty: number }
  | { kind: 'wall'; shown: number; more: number };
export const NAME_WALL_FROM = 31;
export const NAME_WALL_SHOWN = 48;
export function lobbyLayout(joined: number): LobbyLayout {
  if (joined >= NAME_WALL_FROM) return { kind: 'wall', shown: Math.min(joined, NAME_WALL_SHOWN), more: Math.max(0, joined - NAME_WALL_SHOWN) };
  if (joined <= 12) return { kind: 'seats', size: 'large', columns: null, empty: Math.max(8 - joined, joined < 24 ? 4 - (joined % 4) : 0) };
  const columns = joined <= 20 ? 5 : 6;
  return { kind: 'seats', size: joined <= 20 ? 'medium' : 'small', columns, empty: (columns - (joined % columns)) % columns };
}

/** The scoreboard on the shared screen: one column up to 12 players (everyone), then two columns of 8 and
 * “and N more” (each player sees their own place on their phone). The host's own list always shows everyone. */
export function scoreboardLayout(players: number, onSharedScreen: boolean): { columns: 1 | 2; shown: number; more: number } {
  if (!onSharedScreen || players <= 12) return { columns: 1, shown: players, more: 0 };
  return { columns: 2, shown: Math.min(players, 16), more: Math.max(0, players - 16) };
}

/** Who answered (open answers, drawings, uploads) on the shared screen: up to 18 seats; past that 17 and a “+N more” seat. */
export function answeredSeats(players: number, max = 18): { shown: number; more: number } {
  return players > max ? { shown: max - 1, more: players - max + 1 } : { shown: players, more: 0 };
}

/** The host's player list: past 12 players it gets search and filters and three columns where there is room. */
export const HOST_LIST_SEARCH_FROM = 13;
/** A phone's Players sheet with search shows this many rows, then “and N more” (board DockPlayers). */
export const PHONE_PLAYERS_SHOWN = 9;
export type PlayerFilter = 'all' | 'away' | 'loading';
export function filterPlayers<T extends { id?: string; displayName: string; connected: boolean }>(players: readonly T[], query: string, filter: PlayerFilter, loading?: ReadonlySet<string>): T[] {
  const wanted = fold(query.trim());
  return players.filter(player => (filter === 'all' || (filter === 'away' ? !player.connected : Boolean(player.id && loading?.has(player.id)))) && (!wanted || fold(player.displayName).includes(wanted)));
}
/** Lower case without accents, so “noor” finds “Nóor”. */
const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
