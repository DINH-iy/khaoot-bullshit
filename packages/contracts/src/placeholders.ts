import { z } from 'zod';
import type { SceneTextMark } from './scene-text.js';

/**
 * Placeholders in scene texts and wheel entries: `{player}` and friends. The server picks each value once when the scene
 * opens (every screen shows the same name) and fills them in before the texts leave it; `{me}` and `{myTeam}` are each
 * viewer's own. A token it does not know (or has no value for) stays as written, so braces in ordinary text are safe.
 */
export const PLACEHOLDERS = [
  // People, at random (different from each other): `{name}` is another word for `{player}`.
  'player', 'player2', 'name', 'team', 'team2', 'captain',
  // From the scores: first and last place now; the best and worst of the previous scored round.
  'leader', 'last', 'leaderTeam', 'lastTeam', 'winner', 'loser',
  // About the room, and per viewer.
  'round', 'roundName', 'players', 'me', 'myTeam',
  // Chance.
  'dice',
] as const;
export type Placeholder = typeof PLACEHOLDERS[number];
/** With a value: `{number:1-10}`, `{pick:sing|dance|mime}`, and the player or team in a place of the scores (`{place:4}`, `{teamPlace:2}`). */
export const PLACEHOLDER_FORMS = ['number', 'pick', 'place', 'teamPlace'] as const;

// `{name}`, `{place:4}`, `{player:A}`/`{everyone:A}`, `{number:1-10}`, `{pick:a|b}`, and a chain `{players | startsWith:A | list}`.
const TOKEN = /\{(?:([A-Za-z][A-Za-z0-9]*)|(?:place|teamPlace):[1-9]\d?|(?:player|everyone):[^{}|:\n]{1,30}|number:(-?\d{1,6})-(-?\d{1,6})|pick:([^{}|]{1,60}(?:\|[^{}|]{1,60}){1,19})|\s*[A-Za-z][A-Za-z0-9]*\s*\|[^{}\n]{1,200})\}/g;

/**
 * The game's own fields (Game settings → Fields): a name and its values; `{fruits}` in a text is one of them at random,
 * picked anew on every scene. A name is a word (letters and digits) that is not one of the placeholders above.
 */
export const RESERVED_FIELD_NAMES: readonly string[] = [...PLACEHOLDERS, 'players', 'teams', 'everyone', 'number', 'pick', 'place', 'teamPlace'];
export const MAX_PLACEHOLDER_FIELDS = 20;
export const PlaceholderFieldsSchema = z.array(z.object({
  name: z.string().regex(/^[A-Za-z][A-Za-z0-9]{0,29}$/).refine(name => !RESERVED_FIELD_NAMES.some(word => word.toLowerCase() === name.toLowerCase()), 'Already a placeholder'),
  values: z.array(z.string().trim().min(1).max(80)).min(1).max(200),
}).strict()).max(MAX_PLACEHOLDER_FIELDS)
  .refine(fields => new Set(fields.map(field => field.name.toLowerCase())).size === fields.length, 'Field names must be unique');
export type PlaceholderField = z.infer<typeof PlaceholderFieldsSchema>[number];

/**
 * A chain: where it starts (`players`, `teams` or one of the game's fields), its filters, how many to pick, and what it
 * shows: one of them, a list (*Anna, Bo & Cleo*) or how many there are. `{player:A}` is `{players | startsWith:A | pick}`,
 * `{everyone:A}` is `{players | startsWith:A | list}`.
 */
export const CHAIN_FILTERS = ['startsWith', 'endsWith', 'contains', 'team'] as const;
/** Comparisons on the scores (players and teams): `points>=10`, `place<=3`; `>`, `>=`, `<`, `<=`, `=` and `!=`. */
export const CHAIN_COMPARISONS = ['points', 'place'] as const;
export const CHAIN_OPERATORS = ['>=', '<=', '!=', '>', '<', '='] as const;
export const CHAIN_ENDINGS = ['pick', 'list', 'count'] as const;
/**
 * How a game went, for players and teams: `won:last` / `lost:last` (the previous scored round) or `won:Karaoke` (the
 * last time the scene of that name was played; quotes for several words: `lost:"Reaction duel"`). Won is the most points
 * in it, lost the fewest (ties share it; when everyone has the same, nobody won or lost).
 */
export const CHAIN_OUTCOMES = ['won', 'lost'] as const;
type ChainFilter = { kind: typeof CHAIN_FILTERS[number]; text: string } | { kind: typeof CHAIN_COMPARISONS[number]; op: typeof CHAIN_OPERATORS[number]; value: number }
  | { kind: typeof CHAIN_OUTCOMES[number]; game: string };
/** The game a `won:`/`lost:` step names, as compared: `last`, or a scene's name in lower case without quotes. */
export const outcomeGame = (text: string) => text.trim().replace(/^"(.*)"$/, '$1').trim().toLocaleLowerCase();
/** The games the chains of these tokens ask about (`last`, `karaoke`). */
export function outcomeGames(tokens: readonly string[], fields: readonly string[] = []): string[] {
  return [...new Set(tokens.flatMap(token => placeholderChain(token, fields)?.filters.flatMap(filter => 'game' in filter ? [filter.game] : []) ?? []))];
}
export type PlaceholderChain = {
  source: string;
  filters: ChainFilter[];
  pick: number | null; // how many to keep, at random (null: all)
  show: 'one' | 'list' | 'count';
};
export function placeholderChain(token: string, fields: readonly string[] = []): PlaceholderChain | null {
  const short = /^\{(player|everyone):([^{}|:\n]{1,30})\}$/.exec(token);
  if (short) {
    const text = short[2]!.trim(); if (!text) return null;
    return { source: 'players', filters: [{ kind: 'startsWith', text }], pick: short[1] === 'player' ? 1 : null, show: short[1] === 'player' ? 'one' : 'list' };
  }
  const body = /^\{([^{}]*)\}$/.exec(token)?.[1]; if (!body?.includes('|')) return null;
  const [head, ...steps] = body.split('|').map(part => part.trim());
  const source = fields.find(name => name.toLowerCase() === head!.toLowerCase()) ?? (head === 'players' || head === 'teams' ? head : null);
  if (!source || !steps.length) return null;
  const chain: PlaceholderChain = { source, filters: [], pick: null, show: 'one' };
  let stage = 0; // 0 filters, 1 after pick, 2 after list/count
  for (const step of steps) {
    const compare = /^(points|place)\s*(>=|<=|!=|>|<|=)\s*(-?\d{1,6}(?:\.\d{1,3})?)$/.exec(step);
    if (compare) {
      if (stage !== 0 || (source !== 'players' && source !== 'teams')) return null;
      chain.filters.push({ kind: compare[1] as 'points' | 'place', op: compare[2] as typeof CHAIN_OPERATORS[number], value: Number(compare[3]) });
      continue;
    }
    const [name, ...rest] = step.split(':'); const arg = rest.join(':').trim();
    if ((CHAIN_OUTCOMES as readonly string[]).includes(name!.trim())) {
      const game = outcomeGame(arg);
      if (stage !== 0 || !game || (source !== 'players' && source !== 'teams')) return null;
      chain.filters.push({ kind: name!.trim() as typeof CHAIN_OUTCOMES[number], game });
      continue;
    }
    if ((CHAIN_FILTERS as readonly string[]).includes(name!.trim()) && stage === 0) {
      if (!arg || (name!.trim() === 'team' && source !== 'players')) return null;
      chain.filters.push({ kind: name!.trim() as typeof CHAIN_FILTERS[number], text: arg });
    } else if (name!.trim() === 'pick' && stage === 0) {
      const count = arg ? Number(arg) : 1;
      if (!Number.isInteger(count) || count < 1 || count > 50) return null;
      chain.pick = count; stage = 1;
    } else if ((name!.trim() === 'list' || name!.trim() === 'count') && stage < 2 && !arg) {
      chain.show = name!.trim() as 'list' | 'count'; stage = 2;
    } else return null;
  }
  // Picking several shows them as a list; with no pick and no ending, one at random.
  if (stage === 1 && (chain.pick ?? 1) > 1) chain.show = 'list';
  if (chain.show === 'one') chain.pick = 1;
  return chain;
}

/** A player or team for a chain: its name, team (players), points and place in the scores (1 = first; ties share a place). */
export type ChainItem = { name: string; team?: string | undefined; points?: number | undefined; place?: number | undefined;
  /** By game (`last`, `karaoke`): whether it won or lost it (left out: neither, or not played). */
  outcomes?: Readonly<Record<string, 'won' | 'lost'>> | undefined };
const compared = (value: number | undefined, op: typeof CHAIN_OPERATORS[number], than: number) => value !== undefined
  && (op === '>' ? value > than : op === '>=' ? value >= than : op === '<' ? value < than : op === '<=' ? value <= than : op === '=' ? value === than : value !== than);

/** What a chain shows, from the room's players (with their team and score), teams and the game's fields; "—" when nothing is left. */
export function runPlaceholderChain(chain: PlaceholderChain, room: { players: ChainItem[]; teams: ChainItem[]; fields: Readonly<Record<string, readonly string[]>> }, random: (max: number) => number): string {
  const fold = (value: string) => value.trim().toLocaleLowerCase();
  let items: ChainItem[] = chain.source === 'players' ? room.players : chain.source === 'teams' ? room.teams : (room.fields[chain.source] ?? []).map(name => ({ name }));
  for (const filter of chain.filters) {
    if ('op' in filter) { items = items.filter(item => compared(filter.kind === 'points' ? item.points : item.place, filter.op, filter.value)); continue; }
    if ('game' in filter) { items = items.filter(item => item.outcomes?.[filter.game] === filter.kind); continue; }
    const text = fold(filter.text);
    items = items.filter(item => filter.kind === 'startsWith' ? fold(item.name).startsWith(text) : filter.kind === 'endsWith' ? fold(item.name).endsWith(text)
      : filter.kind === 'contains' ? fold(item.name).includes(text) : fold(item.team ?? '') === text);
  }
  if (chain.show === 'count' && chain.pick === null) return String(items.length);
  const shuffled = [...items]; for (let i = shuffled.length - 1; i > 0; i--) { const j = random(i + 1); [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!]; }
  const kept = (chain.pick === null ? items : shuffled.slice(0, chain.pick)).map(item => item.name);
  if (chain.show === 'count') return String(kept.length);
  if (!kept.length) return '—';
  return kept.length === 1 ? kept[0]! : `${kept.slice(0, -1).join(', ')} & ${kept.at(-1)}`;
}

const known = (match: RegExpMatchArray, fields: readonly string[]) => match[1]
  ? (PLACEHOLDERS as readonly string[]).includes(match[1]) || fields.includes(match[1])
  : /^\{\s*[A-Za-z][A-Za-z0-9]*\s*\|/.test(match[0]) || /^\{(player|everyone):/.test(match[0]) ? Boolean(placeholderChain(match[0], fields)) : true;

/** The placeholder tokens in a text, as written (`{player}`, `{number:1-10}`, `{fruits}`), each once. */
export function placeholderTokens(text: string, fields: readonly string[] = []): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(TOKEN)) if (known(match, fields)) found.add(match[0]);
  return [...found];
}

/** Where the known placeholder tokens are in a text (the editor shows them in their own colour). */
export function placeholderRanges(text: string, fields: readonly string[] = []): { start: number; end: number }[] {
  return [...text.matchAll(TOKEN)].filter(match => known(match, fields)).map(match => ({ start: match.index, end: match.index + match[0].length }));
}

/** A `{number:a-b}` or `{pick:…}` token's range or choices (null for a plain placeholder). */
export function placeholderForm(token: string): { kind: 'number'; min: number; max: number } | { kind: 'pick'; options: string[] } | { kind: 'place' | 'teamPlace'; place: number } | null {
  const place = /^\{(place|teamPlace):([1-9]\d?)\}$/.exec(token);
  if (place) return { kind: place[1] as 'place' | 'teamPlace', place: Number(place[2]) };
  const number = /^\{number:(-?\d+)-(-?\d+)\}$/.exec(token);
  if (number) { const a = Number(number[1]); const b = Number(number[2]); return { kind: 'number', min: Math.min(a, b), max: Math.max(a, b) }; }
  const pick = /^\{pick:(.+)\}$/.exec(token);
  return pick ? { kind: 'pick', options: pick[1]!.split('|').map(option => option.trim()).filter(Boolean) } : null;
}

/** Fills in the tokens that have a value; formatting ranges (marks) move with the text around them. */
export function fillPlaceholders<M extends Pick<SceneTextMark, 'start' | 'end'>>(text: string, values: Readonly<Record<string, string>>, marks?: readonly M[]): { text: string; marks?: M[]; filled?: { start: number; end: number }[] } {
  const swaps: { start: number; end: number; value: string }[] = [];
  for (const match of text.matchAll(TOKEN)) {
    const value = values[match[0]];
    if (value !== undefined) swaps.push({ start: match.index, end: match.index + match[0].length, value });
  }
  if (!swaps.length) return marks ? { text, marks: [...marks] } : { text };
  // `filled`: where each value now stands (the editor's Example tints them).
  let filled = ''; let cursor = 0; const ranges: { start: number; end: number }[] = [];
  for (const swap of swaps) { filled += text.slice(cursor, swap.start); ranges.push({ start: filled.length, end: filled.length + swap.value.length }); filled += swap.value; cursor = swap.end; }
  filled += text.slice(cursor);
  if (!marks) return { text: filled, filled: ranges };
  // Where an old position lands: inside a filled token, at the matching place in its value (at most its end).
  const at = (position: number) => {
    let shift = 0;
    for (const swap of swaps) {
      if (position <= swap.start) break;
      if (position < swap.end) return swap.start + shift + Math.min(position - swap.start, swap.value.length);
      shift += swap.value.length - (swap.end - swap.start);
    }
    return position + shift;
  };
  const moved = marks.map(mark => ({ ...mark, start: at(mark.start), end: at(mark.end) })).filter(mark => mark.start < mark.end);
  return { text: filled, marks: moved, filled: ranges };
}
