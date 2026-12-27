import { isRoundScene, type Definition } from '../model.js';
import { placeholderChain, placeholderForm, placeholderTokens, runPlaceholderChain, type ChainItem, type PlaceholderField } from '@party/contracts';

/**
 * The editor's Example: a made-up room (five players in two teams, with scores and a previous round) that fills in a
 * scene's placeholders, so an author sees what `{player}` or `{players | team:Red | pick:2 | list}` turns into.
 * The room itself picks at random; here the picks are fixed, so the example stays the same while you look at it.
 */
const PLAYERS: ChainItem[] = [
  { name: 'Anna', team: 'Red', points: 12, place: 1, outcomes: { last: 'won' } },
  { name: 'Ahmed', team: 'Blue', points: 12, place: 1 },
  { name: 'Daan', team: 'Red', points: 8, place: 3 },
  { name: 'Bo', team: 'Red', points: 5, place: 4 },
  { name: 'Cleo', team: 'Blue', points: 0, place: 5, outcomes: { last: 'lost' } },
];
const TEAMS: ChainItem[] = [{ name: 'Red', points: 25, place: 1, outcomes: { last: 'won' } }, { name: 'Blue', points: 12, place: 2, outcomes: { last: 'lost' } }];
const PLAIN: Record<string, string> = {
  '{player}': 'Bo', '{name}': 'Bo', '{player2}': 'Cleo', '{team}': 'Red', '{team2}': 'Blue', '{captain}': 'Anna',
  '{leader}': 'Anna', '{last}': 'Cleo', '{leaderTeam}': 'Red', '{lastTeam}': 'Blue', '{winner}': 'Anna', '{loser}': 'Cleo',
  '{round}': '2', '{roundName}': 'Music', '{players}': String(PLAYERS.length), '{dice}': '4',
};

/**
 * The room's placeholders a box may hold alone, as the canvas shows such a box (see LonePlaceholderContext): this round's
 * own number and name. Rounds count along the flow from the start (the first way on at each fork), as a game plays them.
 */
export function loneExamples(definition: Definition, nodeKey: string): Record<string, string> {
  let number = 0; let at: string | undefined = definition.startNodeKey; const seen = new Set<string>();
  while (at && !seen.has(at)) {
    seen.add(at);
    const node = definition.nodes.find(entry => entry.key === at);
    for (const stage of node?.stages ?? []) if (isRoundScene(stage)) number++;
    if (at === nodeKey) break;
    at = definition.edges.find(edge => edge.from === at)?.to;
  }
  const node = definition.nodes.find(entry => entry.key === nodeKey);
  const name = (node?.stages.find(isRoundScene)?.['newRound'] as { name?: string } | undefined)?.name?.trim();
  return { '{round}': at === nodeKey && number > 0 ? String(number) : PLAIN['{round}']!, '{roundName}': name || PLAIN['{roundName}']! };
}

/**
 * The example's value of each placeholder in these texts. `me` and `myTeam` are what the screen shown says (the shared
 * screen speaks to everyone; a phone is Bo's). A game in `won:`/`lost:` by name went as the previous round did; one that
 * names no scene shows "—", as in the room.
 */
export function exampleFill(texts: readonly string[], fields: readonly PlaceholderField[], me: { me: string; myTeam: string }, unknownGames: readonly string[] = []): Record<string, string> {
  const names = fields.map(field => field.name);
  const fill: Record<string, string> = { ...PLAIN, '{me}': me.me, '{myTeam}': me.myTeam };
  for (const field of fields) fill[`{${field.name}}`] = field.values[0] ?? '';
  const tokens = new Set(texts.flatMap(text => placeholderTokens(text, names)));
  const room = { players: PLAYERS, teams: TEAMS, fields: Object.fromEntries(fields.map(field => [field.name, field.values])) };
  for (const token of tokens) {
    const form = placeholderForm(token);
    if (form?.kind === 'number') fill[token] = String(Math.round((form.min + form.max) / 2));
    else if (form?.kind === 'pick') fill[token] = form.options[0] ?? '';
    else if (form?.kind === 'place') fill[token] = [...PLAYERS].sort((a, b) => b.points! - a.points!)[form.place - 1]?.name ?? token;
    else if (form?.kind === 'teamPlace') fill[token] = TEAMS[form.place - 1]?.name ?? token;
    const chain = placeholderChain(token, names);
    if (!chain) continue;
    // Any game asked about by name went as the previous round did.
    const asked = chain.filters.flatMap(filter => 'game' in filter && !unknownGames.includes(filter.game) ? [filter.game] : []);
    const withGames = (items: ChainItem[]) => items.map(item => ({ ...item, outcomes: Object.fromEntries(asked.flatMap(game => item.outcomes?.['last'] ? [[game, item.outcomes['last']]] : [])) }));
    // A team the made-up room does not have (the game's own names) plays as its first one.
    const team = chain.filters.flatMap(filter => filter.kind === 'team' && !TEAMS.some(entry => entry.name.toLowerCase() === filter.text.toLowerCase()) ? [filter.text] : [])[0];
    const players = team ? PLAYERS.map(player => player.team === TEAMS[0]!.name ? { ...player, team } : player) : PLAYERS;
    fill[token] = runPlaceholderChain(chain, { ...room, players: withGames(players), teams: withGames(TEAMS) }, () => 0);
  }
  return fill;
}
