// Which side games this phone played, for the lobby's quick picks (“Played last”, “Your most played · 14×”).
// Kept on this phone only: a convenience, never game state. A missing or blocked storage just means no history.
const KEY = 'party_side_history';
type Entry = { count: number; last: number };
export type SideHistory = Record<string, Entry>;

export function readSideHistory(): SideHistory {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, Entry] =>
      typeof entry[1]?.count === 'number' && typeof entry[1]?.last === 'number'));
  } catch { return {}; }
}

/** Counts one visit to a side game. */
export function recordSidePlay(game: string, now = Date.now()) {
  const history = readSideHistory(); const entry = history[game] ?? { count: 0, last: 0 };
  history[game] = { count: entry.count + 1, last: now };
  try { localStorage.setItem(KEY, JSON.stringify(history)); } catch { /* only a convenience */ }
}

export type QuickPick<G extends string> = { game: G; reason: 'last' | 'most' | 'count' | 'new'; count: number };
/**
 * Three quick picks: the game played last, the most played of the rest, then the next most played; games
 * never played fill the rest in their usual order.
 */
export function quickPicks<G extends string>(games: readonly G[], history: SideHistory, size = 3): QuickPick<G>[] {
  const played = games.filter(game => history[game]?.count);
  const picks: QuickPick<G>[] = [];
  const take = (game: G | undefined, reason: QuickPick<G>['reason']) => { if (game && !picks.some(pick => pick.game === game)) picks.push({ game, reason, count: history[game]?.count ?? 0 }); };
  take([...played].sort((a, b) => history[b]!.last - history[a]!.last)[0], 'last');
  const byCount = [...played].sort((a, b) => history[b]!.count - history[a]!.count || history[b]!.last - history[a]!.last);
  take(byCount.find(game => !picks.some(pick => pick.game === game)), 'most');
  for (const game of byCount) { if (picks.length >= size) break; take(game, 'count'); }
  for (const game of games) { if (picks.length >= size) break; take(game, 'new'); }
  return picks.slice(0, size);
}
