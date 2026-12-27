import { outcomeGame, placeholderChain, placeholderForm, placeholderTokens, type PlaceholderField } from '@party/contracts';
import { listMost, type FillScope, type FillTab, type FillValues } from './rows.js';

/**
 * The Custom tab (canvas page 75) as data: who, which of them and how many, written as a chain (`{players | team:Red |
 * pick:2 | list}`, packages/contracts/src/placeholders.ts) and read back from one. No drawing here.
 */
export type Filter = { kind: 'team'; text: string } | { kind: 'points' | 'place'; op: '>=' | '<=' | '='; value: string }
  | { kind: 'won' | 'lost'; game: string } | { kind: 'name'; how: 'startsWith' | 'endsWith' | 'contains'; text: string };
export type FilterKind = Filter['kind'];
export type HowMany = 'all' | '1' | '2' | '3' | 'count';
/** `who` is `players`, `teams` or one of the game's lists. */
export interface Custom { who: string; filters: Filter[]; many: HowMany }
export const HOW_MANY: readonly HowMany[] = ['all', '1', '2', '3', 'count'];
export const newCustom = (): Custom => ({ who: 'players', filters: [], many: 'all' });

/** What can be asked: a team has no team of its own, and a word of a list only has its letters. */
export const filterKinds = (who: string): readonly FilterKind[] =>
  who === 'players' ? ['team', 'points', 'place', 'won', 'lost', 'name'] : who === 'teams' ? ['points', 'place', 'won', 'lost', 'name'] : ['name'];
export const newFilter = (kind: FilterKind, team: string): Filter => kind === 'team' ? { kind, text: team } : kind === 'points' ? { kind, op: '>=', value: '10' }
  : kind === 'place' ? { kind, op: '<=', value: '3' } : kind === 'name' ? { kind, how: 'startsWith', text: 'A' } : { kind, game: 'last' };
/** Others to choose from: the filters that make no sense for them go. */
export const withWho = (custom: Custom, who: string): Custom => ({ ...custom, who, filters: custom.filters.filter(filter => filterKinds(who).includes(filter.kind)) });

/** Letters as they can stand in a chain: without the signs it is made of. */
export const cleanLetters = (text: string) => text.replace(/[{}|\r\n]/g, '').slice(0, 60);
const SCORE = /^-?\d{1,6}(\.\d{1,3})?$/;
function step(filter: Filter): string | null {
  if ('op' in filter) return SCORE.test(filter.value) ? `${filter.kind}${filter.op}${filter.value}` : null;
  if ('game' in filter) { const game = filter.game.trim(); return game ? `${filter.kind}:${/\s/.test(game) ? `"${game}"` : game}` : null; }
  const text = filter.text.trim(); return text ? `${filter.kind === 'team' ? 'team' : filter.how}:${text}` : null;
}

/** Whether a text is one placeholder the room knows (typed by hand, or too long to be one). */
export const isToken = (text: string, fields: readonly PlaceholderField[]) => placeholderTokens(text, fields.map(field => field.name))[0] === text;

/** What it writes, or null while something is missing (no letter, no number) or it is too long for one placeholder. */
export function writeCustom({ who, filters, many }: Custom, fields: readonly PlaceholderField[]): string | null {
  const steps = filters.map(step); if (steps.includes(null)) return null;
  const end = many === 'all' ? ['list'] : many === 'count' ? ['count'] : many === '1' ? steps.length ? [] : ['pick'] : [`pick:${many}`, 'list'];
  const token = `{${[who, ...steps, ...end].join(' | ')}}`;
  return isToken(token, fields) ? token : null;
}

/** A chain as the tab shows it, or null when it cannot (`points>10`, five at a time): that one stays as it is written. */
export function readCustom(token: string, fields: readonly PlaceholderField[]): Custom | null {
  const chain = placeholderChain(token, fields.map(field => field.name)); if (!chain) return null;
  const many: HowMany | null = chain.show === 'count' ? chain.pick === null ? 'count' : null : chain.pick === null ? 'all' : chain.pick <= 3 ? String(chain.pick) as HowMany : null;
  const filters = chain.filters.map((filter): Filter | null => 'op' in filter ? filter.op === '>=' || filter.op === '<=' || filter.op === '=' ? { kind: filter.kind, op: filter.op, value: String(filter.value) } : null
    : 'game' in filter ? { kind: filter.kind, game: filter.game } : filter.kind === 'team' ? { kind: 'team', text: filter.text } : { kind: 'name', how: filter.kind, text: filter.text });
  return many && !filters.includes(null) ? { who: chain.source, filters: filters as Filter[], many } : null;
}

/** Where the menu opens for a placeholder that is already in the text: its row with its numbers or words, or Custom. */
export interface OpenAt { tab: FillTab; scope?: FillScope; row?: string; values?: Partial<FillValues>; custom?: Custom; code?: string }
export function openAt(token: string, fields: readonly PlaceholderField[]): OpenAt {
  const name = token.slice(1, -1); const form = placeholderForm(token);
  if (form?.kind === 'place') return { tab: 'scores', scope: 'player', row: 'place', values: { place: form.place } };
  if (form?.kind === 'teamPlace') return { tab: 'scores', scope: 'team', row: 'teamPlace', values: { teamPlace: form.place } };
  // As written, so `{number:10-1}` stays so.
  if (form?.kind === 'number') { const [, from, to] = /^number:(-?\d+)-(-?\d+)$/.exec(name)!; return { tab: 'chance', row: 'number', values: { from: from!, to: to! } }; }
  if (form?.kind === 'pick') return { tab: 'chance', row: 'pick', values: { words: form.options } };
  const list = fields.find(field => field.name === name); if (list) return { tab: 'lists', row: `list:${list.name}` };
  const chain = placeholderChain(token, fields.map(field => field.name));
  if (!chain) return { ...PLAIN_AT(name), row: name === 'name' ? 'player' : name };
  const own = fields.find(field => field.name === chain.source); const count = chain.pick ?? 0;
  if (own && !chain.filters.length && chain.show === 'list' && count > 1 && count <= listMost(own)) return { tab: 'lists', row: `list:${own.name}`, values: { counts: { [own.name]: count } } };
  const custom = readCustom(token, fields); return custom ? { tab: 'custom', custom } : { tab: 'custom', code: token };
}
const PLAIN_AT = (name: string): Pick<OpenAt, 'tab' | 'scope'> => ['leader', 'last', 'winner', 'loser'].includes(name) ? { tab: 'scores', scope: 'player' } : name === 'leaderTeam' || name === 'lastTeam' ? { tab: 'scores', scope: 'team' }
  : ['round', 'roundName', 'players'].includes(name) ? { tab: 'round' } : name === 'dice' ? { tab: 'chance' } : { tab: 'people' };

/** The scene a `won:`/`lost:` names, however it was written. */
export const sameGame = (a: string, b: string) => outcomeGame(a) === outcomeGame(b);
