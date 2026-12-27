import type { PlaceholderField } from '@party/contracts';
import type { IconName } from '../../../presentation/icons.js';
import type { TextKeyOf } from '../../../i18n/texts.js';
import { fold, rankMatch } from '../../../ui/dropdown-search.js';

/**
 * What the menu *Filled in by the room* offers (canvas page 75): per tab its rows, each with the placeholder it writes
 * (packages/contracts/src/placeholders.ts). No drawing here, so a test can go through every row.
 */
export const FILL_TABS = ['people', 'scores', 'round', 'chance', 'lists', 'custom'] as const;
export type FillTab = typeof FILL_TABS[number];
export type FillScope = 'player' | 'team';

/** What the steppers, number boxes and word tiles in the rows hold while the menu is open. */
export interface FillValues { place: number; teamPlace: number; from: string; to: string; words: string[]; counts: Readonly<Record<string, number>> }

export interface FillRow {
  id: string; tab: FillTab; icon: IconName;
  /** Its name: a text of the app, or (a list of the game) the list's own name. */
  label: { key: TextKeyOf<'placeholders'> } | { list: PlaceholderField };
  /** The names the room knows it by, for finding it by typing: `{leader` finds *First place*. */
  names: readonly string[];
  /** Scores: which half of the tab it is in. */
  scope?: FillScope;
  control?: 'place' | 'teamPlace' | 'number' | 'words' | 'count';
  /** What stands at the right: who or which team it becomes in the made-up room, its value there, or a fixed text. */
  shows?: 'player' | 'team' | 'value' | 'phone' | 'dice';
  /** What it writes, or null while it cannot be put in (one word is no choice). */
  token: (values: FillValues) => string | null;
}

type Key = TextKeyOf<'placeholders'>;
const plain = (tab: FillTab, icon: IconName, name: string, key: Key, shows: NonNullable<FillRow['shows']>, scope?: FillScope): FillRow =>
  ({ id: name, tab, icon, label: { key }, names: [name], shows, token: () => `{${name}}`, ...(scope ? { scope } : {}) });

const PEOPLE = [
  plain('people', 'user', 'player', 'player', 'player'), plain('people', 'user', 'player2', 'player2', 'player'),
  plain('people', 'users', 'team', 'team', 'team'), plain('people', 'users', 'team2', 'team2', 'team'),
  plain('people', 'crown', 'captain', 'captain', 'player'),
  plain('people', 'smartphone', 'me', 'me', 'phone'), plain('people', 'smartphone', 'myTeam', 'myTeam', 'phone'),
];
const SCORES: FillRow[] = [
  plain('scores', 'crown', 'leader', 'first', 'player', 'player'), plain('scores', 'arrow-down', 'last', 'last', 'player', 'player'),
  { id: 'place', tab: 'scores', icon: 'medal', label: { key: 'place' }, names: ['place'], scope: 'player', control: 'place', token: values => `{place:${values.place}}` },
  plain('scores', 'star-outline', 'winner', 'winner', 'player', 'player'), plain('scores', 'star-outline', 'loser', 'loser', 'player', 'player'),
  plain('scores', 'crown', 'leaderTeam', 'first', 'team', 'team'), plain('scores', 'arrow-down', 'lastTeam', 'last', 'team', 'team'),
  { id: 'teamPlace', tab: 'scores', icon: 'medal', label: { key: 'place' }, names: ['teamPlace'], scope: 'team', control: 'teamPlace', token: values => `{teamPlace:${values.teamPlace}}` },
];
const ROUND = [plain('round', 'hash', 'round', 'round', 'value'), plain('round', 'text', 'roundName', 'roundName', 'value'), plain('round', 'users', 'players', 'players', 'value')];

/** The words as they go in the text: without the signs a placeholder uses, and without empty tiles. */
const cleanWords = (words: readonly string[]) => words.map(cleanWord).map(word => word.trim()).filter(Boolean);
export const cleanWord = (word: string) => word.replace(/[{}|\r\n]/g, '').slice(0, 60);
export const MAX_WORDS = 20;
const NUMBER = /^-?\d{1,6}$/;
const CHANCE: FillRow[] = [
  plain('chance', 'dices', 'dice', 'dice', 'dice'),
  { id: 'number', tab: 'chance', icon: 'hash', label: { key: 'number' }, names: ['number'], control: 'number', token: ({ from, to }) => NUMBER.test(from) && NUMBER.test(to) ? `{number:${from}-${to}}` : null },
  { id: 'pick', tab: 'chance', icon: 'split', label: { key: 'pick' }, names: ['pick'], control: 'words', token: values => { const words = cleanWords(values.words); return words.length > 1 ? `{pick:${words.join('|')}}` : null; } },
];
const CUSTOM: FillRow[] = ([
  ['{player:A}', 'playerA'], ['{everyone:A}', 'everyoneA'], ['{players | startsWith:A | list}', 'chainList'], ['{players | team:Red | pick:2 | list}', 'chainTeam'],
  ['{players | contains:an | count}', 'chainCount'], ['{players | points>=10 | list}', 'chainPoints'], ['{teams | place<=3 | list}', 'chainPlace'],
  ['{players | won:last}', 'chainWon'], ['{players | lost:Karaoke | list}', 'chainLost'],
] as const).map(([token, key]) => ({ id: token, tab: 'custom', icon: 'sliders-horizontal', label: { key }, names: [token.slice(1, -1)], token: () => token }));

/** How many of a list can come up at once: all it has (a chain takes at most 50). */
export const listMost = (field: PlaceholderField) => Math.min(50, Math.max(1, field.values.length));
const listRow = (field: PlaceholderField): FillRow => ({ id: `list:${field.name}`, tab: 'lists', icon: 'list-boxes', label: { list: field }, names: [field.name], control: 'count',
  token: values => { const count = values.counts[field.name] ?? 1; return count > 1 ? `{${field.name} | pick:${count} | list}` : `{${field.name}}`; } });

/** Every row there is, in the order of the tabs. */
export const fillRows = (fields: readonly PlaceholderField[]): FillRow[] => [...PEOPLE, ...SCORES, ...ROUND, ...CHANCE, ...fields.map(listRow), ...CUSTOM];

/** A list's name as the menu writes it: `fruits` is Fruits. */
export const listName = (name: string) => name.charAt(0).toLocaleUpperCase() + name.slice(1);

/** A row found by typing, and where the typed letters are in its name (none when only the placeholder's own name matched). */
export interface FoundRow { row: FillRow; lit: { at: number; length: number } | null }
/**
 * The rows for what was typed after `{`, over all tabs: the game's own lists first, then whose placeholder starts with it,
 * then whose name has it. The Custom examples only when nothing else fits, so the list stays short.
 */
export function findRows(rows: readonly FillRow[], typed: string, nameOf: (row: FillRow) => string): FoundRow[] {
  const wanted = fold(typed);
  const hits = rows.flatMap((row, order) => {
    const word = rankMatch([nameOf(row)], typed); const token = row.names.some(name => fold(name).startsWith(wanted));
    if (!word && !token) return [];
    return [{ row, lit: word && { at: word.at, length: word.length }, order, weight: 'list' in row.label ? 0 : token ? 1 : 2 + word!.weight }];
  });
  const own = hits.filter(hit => hit.row.tab !== 'custom');
  return (own.length ? own : hits).sort((a, b) => a.weight - b.weight || a.order - b.order).map(({ row, lit }) => ({ row, lit }));
}
