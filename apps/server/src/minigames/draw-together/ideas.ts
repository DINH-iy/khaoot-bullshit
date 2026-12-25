import { DRAW_IDEAS, DrawIdeaSchema, ideaKey, type DrawTogetherSettings } from '@party/contracts';

type Random = (max: number) => number;
export function shuffled<T>(items: readonly T[], random: Random): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) { const other = random(index + 1); [copy[index], copy[other]] = [copy[other]!, copy[index]!]; }
  return copy;
}
/** The host's own drawing ideas for this room (kept with the room's state) and whether ready-made ones may fill up. */
export function roomIdeas(roomState: unknown): { ideas: string[]; fill: boolean | undefined } {
  const own = (roomState as { ownWords?: { ideas?: unknown; fillIdeas?: unknown } } | null)?.ownWords;
  return { ideas: Array.isArray(own?.ideas) ? own.ideas.flatMap(idea => { const parsed = DrawIdeaSchema.safeParse(idea); return parsed.success ? [parsed.data] : []; }) : [],
    fill: typeof own?.fillIdeas === 'boolean' ? own.fillIdeas : undefined };
}

/**
 * The ideas a round can deal, best first: the room's own, then the game's, then the ready-made ones. Each idea once
 * (whatever its capitals and punctuation), none that was played in this room before. `needed`: with the ready-made ones
 * switched off, they still step in when there is not even one idea for every team, and so do played ones after that:
 * a round never stops for lack of ideas.
 */
export function ideaPool(settings: DrawTogetherSettings, roomState: unknown, played: readonly string[], needed: number, random: Random): string[] {
  const room = roomIdeas(roomState); const before = new Set(played.map(ideaKey)); const seen = new Set<string>(); const pool: string[] = []; const again: string[] = [];
  const add = (ideas: readonly string[]) => { for (const idea of shuffled(ideas, random)) { const key = ideaKey(idea); if (seen.has(key)) continue; seen.add(key); (before.has(key) ? again : pool).push(idea); } };
  add(room.ideas); add(settings.ideas ?? []);
  if ((room.fill ?? settings.fill ?? true) || pool.length < needed) add(DRAW_IDEAS[settings.wordLanguage ?? 'en']);
  return pool.length < needed ? [...pool, ...again] : pool;
}
/** Deals the pool: as many per team as asked, or fewer when there are not enough, and never the same idea twice. */
export function dealIdeas(pool: readonly string[], teams: number, choices: number): string[][] {
  const each = Math.min(choices, Math.floor(pool.length / Math.max(1, teams)));
  // Round the table, so the room's own ideas (first in the pool) are spread over the teams.
  return Array.from({ length: teams }, (_, team) => Array.from({ length: each }, (_unused, at) => pool[at * teams + team]!));
}
