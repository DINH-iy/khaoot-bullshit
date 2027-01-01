import { visiblePoints } from './scoring/visible-points.js';
import { randomInt } from 'node:crypto';
import { fillPlaceholders, outcomeGame, outcomeGames, placeholderChain, placeholderForm, placeholderTokens, runPlaceholderChain, type SessionView } from '@party/contracts';
import type { GameDefinition, StageDefinition } from './definition.js';
import { EligibilitySchema, type Transaction } from './model.js';
import { currentGameLineup } from './teams/teams.js';
import { teamStandings } from './teams/team-views.js';

/**
 * Placeholders (`{player}`, `{team}`, `{dice}`…) in a scene's texts. Their values are picked once, when the scene opens,
 * and kept on its stage run (`fill`), so every screen and every later view shows the same; `{round}`, `{me}` and
 * `{myTeam}` are filled in per view. See packages/contracts/src/placeholders.ts for the list.
 */
type Fill = Record<string, string>;
const revealedOnly = visiblePoints;
const shuffled = <T,>(items: readonly T[]) => { const copy = [...items]; for (let i = copy.length - 1; i > 0; i--) { const j = randomInt(i + 1); [copy[i], copy[j]] = [copy[j]!, copy[i]!]; } return copy; };

/**
 * Every text of a scene that may hold placeholders: its title and text, text boxes (its screens' too), the phone's own
 * title and text, answers, route options, intro, host notes, translations and the wheel it spins.
 */
export function stageTexts(definition: GameDefinition, stage: StageDefinition): string[] {
  const texts = [stage.prompt];
  if (stage.kind === 'info') texts.push(stage.title);
  if (stage.kind === 'route') for (const option of stage.options) texts.push(option.label);
  if (stage.hostNotes) texts.push(stage.hostNotes);
  for (const translation of Object.values(stage.translations ?? {})) {
    texts.push(...[translation?.prompt, translation?.title, translation?.explanation].filter((value): value is string => Boolean(value)), ...Object.values(translation?.labels ?? {}),
      ...Object.values(translation?.screens ?? {}).flatMap(boxes => Object.values(boxes ?? {})));
  }
  if ('textBoxes' in stage) for (const box of stage.textBoxes ?? []) texts.push(box.text);
  // The intro's and the results' own text boxes, and the phone's own title and text (the scene's screens, 14 Dec 2026).
  for (const look of Object.values(('screens' in stage ? stage.screens : undefined) ?? {})) for (const box of look?.textBoxes ?? []) texts.push(box.text);
  const phone = 'phone' in stage ? stage.phone : undefined;
  if (phone?.title) texts.push(phone.title);
  if (phone?.text) texts.push(phone.text);
  if (stage.kind === 'collect' && stage.input) {
    const input = stage.input as { options?: { label: string }[]; items?: { label: string }[] };
    for (const entry of [...(input.options ?? []), ...(input.items ?? [])]) texts.push(entry.label);
  }
  if ('explain' in stage && stage.explain?.text) texts.push(stage.explain.text);
  const spin = 'spin' in stage ? stage.spin : undefined;
  const wheel = spin ? definition.wheels?.find(candidate => candidate.key === spin.wheel) : undefined;
  for (const entry of wheel?.entries ?? []) texts.push(entry.label);
  return texts;
}

/** Who won (most points) and lost (fewest) among those who took part; ties share it, and when all have the same nobody did. */
function winnersAndLosers<K>(points: Map<K, bigint>): Map<K, 'won' | 'lost'> {
  const values = [...points.values()]; const result = new Map<K, 'won' | 'lost'>();
  if (values.length < 2) return result;
  const most = values.reduce((a, b) => b > a ? b : a); const fewest = values.reduce((a, b) => b < a ? b : a);
  if (most === fewest) return result;
  for (const [key, value] of points) { if (value === most) result.set(key, 'won'); else if (value === fewest) result.set(key, 'lost'); }
  return result;
}

/**
 * For each game asked about: `last` is the previous scored round, a name the last time the scene of that name (its
 * question or title, or its key) was played. Players who took part are those it was open to; a team's points in it are
 * its own and its members'.
 */
async function gameOutcomes(tx: Transaction, sessionId: string, definition: GameDefinition, games: string[]) {
  const players = new Map<string, Record<string, 'won' | 'lost'>>(); const teams = new Map<string, Record<string, 'won' | 'lost'>>();
  for (const game of games) {
    const nodeKeys = game === 'last' ? null : definition.nodes.filter(node => outcomeGame(node.key) === game
      || node.stages.some(stage => outcomeGame(stage.prompt) === game || (stage.kind === 'info' && outcomeGame(stage.title) === game))).map(node => node.key);
    if (nodeKeys && !nodeKeys.length) continue;
    const run = await tx.stageRun.findFirst({ where: { sessionId, revealedAt: { not: null }, ...(nodeKeys ? { nodeKey: { in: nodeKeys } } : { scores: { some: {} } }) },
      orderBy: { revealedAt: 'desc' }, select: { id: true, eligibility: true, lineupId: true } });
    if (!run) continue;
    const entries = await tx.scoreEntry.findMany({ where: { stageRunId: run.id }, select: { recipientPlayerId: true, recipientTeamId: true, amountMilli: true } });
    const byPlayer = new Map<string, bigint>((EligibilitySchema.safeParse(run.eligibility).data?.playerIds ?? []).map(id => [id, 0n]));
    for (const entry of entries) if (entry.recipientPlayerId) byPlayer.set(entry.recipientPlayerId, (byPlayer.get(entry.recipientPlayerId) ?? 0n) + entry.amountMilli);
    for (const [id, outcome] of winnersAndLosers(byPlayer)) players.set(id, { ...players.get(id), [game]: outcome });
    const lineup = run.lineupId ? await tx.teamLineup.findUnique({ where: { id: run.lineupId }, include: { members: true } }) : null;
    if (!lineup) continue;
    const names = new Map((await tx.sessionTeam.findMany({ where: { id: { in: [...new Set(lineup.members.map(member => member.teamId))] } }, select: { id: true, name: true } })).map(team => [team.id, team.name]));
    const byTeam = new Map<string, bigint>([...names.values()].map(name => [name, 0n]));
    for (const entry of entries) {
      const teamId = entry.recipientTeamId ?? lineup.members.find(member => member.playerId === entry.recipientPlayerId)?.teamId;
      const name = teamId ? names.get(teamId) : undefined; if (name) byTeam.set(name, byTeam.get(name)! + entry.amountMilli);
    }
    for (const [name, outcome] of winnersAndLosers(byTeam)) teams.set(name, { ...teams.get(name), [game]: outcome });
  }
  return { players, teams };
}

/** Each with its place by points (1 = most; ties share a place, the next skips: 1, 1, 3). */
const placed = <T extends { points: number }>(items: T[]) => items.map(item => ({ ...item, place: 1 + items.filter(other => other.points > item.points).length }));

/** Picks the values of the placeholders the scene uses, as it opens. A placeholder without a value stays as written. */
export async function pickPlaceholders(tx: Transaction, sessionId: string, definition: GameDefinition, stage: StageDefinition, playerIds: string[], lineupId: string | null): Promise<Fill | null> {
  const fieldNames = (definition.fields ?? []).map(field => field.name);
  const tokens = new Set(stageTexts(definition, stage).flatMap(text => placeholderTokens(text, fieldNames)));
  if (!tokens.size) return null;
  const fill: Fill = {};
  const wants = (...names: string[]) => names.some(name => tokens.has(`{${name}}`));
  const players = new Map((await tx.sessionPlayer.findMany({ where: { sessionId }, select: { id: true, displayName: true } })).map(player => [player.id, player.displayName]));
  const present = playerIds.filter(id => players.has(id));
  const named = (id: string | undefined) => id ? players.get(id) : undefined;
  const set = (name: string, value: string | undefined) => { if (value !== undefined && tokens.has(`{${name}}`)) fill[`{${name}}`] = value; };

  // People at random: two different players, two different teams, and the captain of the first team.
  if (wants('player', 'name', 'player2')) {
    const [first, second] = shuffled(present);
    set('player', named(first)); set('name', named(first)); set('player2', named(second));
  }
  if (wants('team', 'team2', 'captain')) {
    const lineup = lineupId ? await tx.teamLineup.findUnique({ where: { id: lineupId }, include: { members: true } }) : await currentGameLineup(tx, sessionId);
    if (lineup) {
      const teams = await tx.sessionTeam.findMany({ where: { id: { in: [...new Set(lineup.members.map(member => member.teamId))] } }, select: { id: true, name: true } });
      const [first, second] = shuffled(teams);
      set('team', first?.name); set('team2', second?.name);
      const members = first ? lineup.members.filter(member => member.teamId === first.id && present.includes(member.playerId)) : [];
      set('captain', named((members.find(member => member.isCaptain) ?? shuffled(members)[0])?.playerId));
    }
  }
  // From the scores: first and last place among those playing; the previous scored round's best and worst.
  const forms = [...tokens].map(token => ({ token, form: placeholderForm(token) }));
  const places = forms.filter(entry => entry.form?.kind === 'place' || entry.form?.kind === 'teamPlace');
  if (wants('leader', 'last', 'leaderTeam', 'lastTeam') || places.length) {
    const totals = await tx.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId, recipientPlayerId: { not: null }, ...revealedOnly }, _sum: { amountMilli: true } });
    const byPlayer = new Map(totals.map(row => [row.recipientPlayerId!, row._sum.amountMilli ?? 0n]));
    const ranked = shuffled(present).sort((a, b) => { const x = byPlayer.get(a) ?? 0n; const y = byPlayer.get(b) ?? 0n; return x === y ? 0 : x > y ? -1 : 1; });
    set('leader', named(ranked[0])); set('last', named(ranked.at(-1)));
    // `{place:4}`: the player in 4th place (left as written when fewer play).
    for (const { token, form } of places) if (form?.kind === 'place') { const name = named(ranked[form.place - 1]); if (name) fill[token] = name; }
    if (wants('leaderTeam', 'lastTeam') || places.some(entry => entry.form?.kind === 'teamPlace')) {
      const teams = await teamStandings(tx, sessionId, byPlayer);
      set('leaderTeam', teams[0]?.name); set('lastTeam', teams.at(-1)?.name);
      for (const { token, form } of places) if (form?.kind === 'teamPlace') { const name = teams[form.place - 1]?.name; if (name) fill[token] = name; }
    }
  }
  if (wants('winner', 'loser')) {
    const round = await tx.stageRun.findFirst({ where: { sessionId, revealedAt: { not: null }, scores: { some: { recipientPlayerId: { not: null } } } }, orderBy: { revealedAt: 'desc' }, select: { id: true } });
    if (round) {
      const awards = await tx.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { stageRunId: round.id, recipientPlayerId: { not: null } }, _sum: { amountMilli: true } });
      const gained = new Map(awards.map(row => [row.recipientPlayerId!, row._sum.amountMilli ?? 0n]));
      const ranked = shuffled(present).sort((a, b) => { const x = gained.get(a) ?? 0n; const y = gained.get(b) ?? 0n; return x === y ? 0 : x > y ? -1 : 1; });
      set('winner', named(ranked[0])); set('loser', named(ranked.at(-1)));
    }
  }
  set('players', String(present.length));
  // Chance: a die, a number in a range, one of the options.
  set('dice', String(randomInt(1, 7)));
  // The game's own fields: one value at random, anew on every scene.
  for (const field of definition.fields ?? []) if (tokens.has(`{${field.name}}`)) fill[`{${field.name}}`] = field.values[randomInt(field.values.length)]!;
  // Chains (`{players | startsWith:A | list}`, `{player:A}`, `{fruits | pick:2 | list}`): from the players here, with their team.
  const chains = [...tokens].map(token => ({ token, chain: placeholderChain(token, fieldNames) })).filter(entry => entry.chain);
  if (chains.length) {
    const lineup = lineupId ? await tx.teamLineup.findUnique({ where: { id: lineupId }, include: { members: true } }) : await currentGameLineup(tx, sessionId);
    const teamRows = lineup ? await tx.sessionTeam.findMany({ where: { id: { in: [...new Set(lineup.members.map(member => member.teamId))] } }, select: { id: true, name: true } }) : [];
    const teamName = new Map(teamRows.map(team => [team.id, team.name]));
    const teamOf = new Map(lineup?.members.map(member => [member.playerId, teamName.get(member.teamId)]) ?? []);
    // Scores (revealed only), for `points>=10` and `place<=3`: in points, and the place shared by ties (1, 1, 3).
    const totals = await tx.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId, recipientPlayerId: { not: null }, ...revealedOnly }, _sum: { amountMilli: true } });
    const byPlayer = new Map(totals.map(row => [row.recipientPlayerId!, row._sum.amountMilli ?? 0n]));
    const standings = lineup ? await teamStandings(tx, sessionId, byPlayer) : [];
    const teamPoints = new Map(standings.map(team => [team.name, Number(BigInt(team.amountMilli)) / 1000]));
    // How the games asked about went (`won:last`, `lost:Karaoke`), per player and per team.
    const outcomes = await gameOutcomes(tx, sessionId, definition, outcomeGames([...tokens], fieldNames));
    const players_ = present.map(id => ({ name: players.get(id)!, team: teamOf.get(id), points: Number(byPlayer.get(id) ?? 0n) / 1000, outcomes: outcomes.players.get(id) }));
    const room = { players: placed(players_), teams: placed(teamRows.map(team => ({ name: team.name, points: teamPoints.get(team.name) ?? 0, outcomes: outcomes.teams.get(team.name) }))),
      fields: Object.fromEntries((definition.fields ?? []).map(field => [field.name, field.values])) };
    for (const { token, chain } of chains) fill[token] = runPlaceholderChain(chain!, room, randomInt);
  }
  for (const token of tokens) {
    const form = placeholderForm(token);
    if (form?.kind === 'number') fill[token] = String(randomInt(form.min, form.max + 1));
    if (form?.kind === 'pick' && form.options.length) fill[token] = form.options[randomInt(form.options.length)]!;
  }
  return fill;
}

/** The values for one view: the scene's picks, the round, and the viewer's own name and team (players only). */
export async function viewFill(tx: Transaction, run: { presentation: unknown }, view: SessionView, viewerId: string | null,
  // The viewer's name from the room's names, read once for every screen (views.ts), instead of a read per phone.
  nameOf: (playerId: string) => Promise<string | undefined> = async playerId => (await tx.sessionPlayer.findUnique({ where: { id: playerId }, select: { displayName: true } }))?.displayName): Promise<Fill> {
  const stored = (run.presentation as { fill?: unknown } | null)?.fill;
  const fill: Fill = stored && typeof stored === 'object' ? { ...(stored as Fill) } : {};
  const round = view.stage?.round;
  if (round) { fill['{round}'] = String(round.number); if (round.name) fill['{roundName}'] = round.name; }
  if (viewerId) {
    const me = await nameOf(viewerId);
    if (me !== undefined) fill['{me}'] = me;
    // This round's team, else the game's team (a round played alone in a team game).
    const team = view.stage?.teams?.teams.find(entry => entry.memberIds.includes(viewerId))?.name
      ?? view.teamStandings.find(entry => entry.memberIds.includes(viewerId))?.name;
    if (team) fill['{myTeam}'] = team;
  }
  return fill;
}

/** The view with the placeholders filled in: the scene's texts, answers, route options, intro, host notes, translations and wheel. */
export function filledView(view: SessionView, fill: Fill): SessionView {
  const stage = view.stage; if (!stage || !Object.keys(fill).length) return view;
  const text = (value: string) => fillPlaceholders(value, fill).text;
  const styled = <T extends { marks?: { start: number; end: number }[] | undefined }>(value: string, style: T | undefined): [string, T | undefined] => {
    if (!style?.marks) return [text(value), style];
    const filled = fillPlaceholders(value, fill, style.marks);
    return [filled.text, { ...style, marks: filled.marks }];
  };
  const [prompt, promptStyle] = styled(stage.prompt, stage.promptStyle);
  const [title, titleStyle] = stage.info ? styled(stage.info.title, stage.titleStyle) : [undefined, stage.titleStyle];
  const input = stage.input && 'options' in stage.input && stage.input.options ? { ...stage.input, options: stage.input.options.map(option => {
    if (!option.marks) return { ...option, label: text(option.label) };
    const filled = fillPlaceholders(option.label, fill, option.marks);
    return { ...option, label: filled.text, ...(filled.marks?.length ? { marks: filled.marks } : {}) };
  }) } : stage.input && 'items' in stage.input && stage.input.items ? { ...stage.input, items: stage.input.items.map(item => ({ ...item, label: text(item.label) })) } : stage.input;
  const wheelEntries = (entries: string[]) => entries.map(text);
  const wheel = view.wheel;
  const translations = stage.translations ? Object.fromEntries(Object.entries(stage.translations).map(([language, translation]) => [language, translation && {
    ...translation, ...(translation.prompt ? { prompt: text(translation.prompt) } : {}), ...(translation.title ? { title: text(translation.title) } : {}),
    ...(translation.explanation ? { explanation: text(translation.explanation) } : {}),
    ...(translation.labels ? { labels: Object.fromEntries(Object.entries(translation.labels).map(([key, label]) => [key, text(label)])) } : {}),
    ...(translation.screens ? { screens: Object.fromEntries(Object.entries(translation.screens).map(([screen, boxes]) => [screen, boxes && Object.fromEntries(Object.entries(boxes).map(([key, value]) => [key, text(value)]))])) } : {}) }])) as typeof stage.translations : undefined;
  return {
    ...view,
    stage: { ...stage, prompt, ...(promptStyle ? { promptStyle } : {}), ...(stage.info && title !== undefined ? { info: { ...stage.info, title } } : {}), ...(titleStyle ? { titleStyle } : {}),
      input: input as typeof stage.input,
      ...(stage.textBoxes ? { textBoxes: stage.textBoxes.map(box => { const [boxText, style] = styled(box.text, box); return { ...style!, text: boxText }; }) } : {}),
      ...(stage.explain?.text ? { explain: { ...stage.explain, text: text(stage.explain.text) } } : {}),
      ...(stage.phone ? { phone: { ...stage.phone, ...(stage.phone.title ? { title: text(stage.phone.title) } : {}), ...(stage.phone.text ? { text: text(stage.phone.text) } : {}) } } : {}),
      ...(stage.screens ? { screens: Object.fromEntries(Object.entries(stage.screens).map(([screen, look]) => [screen, look && { ...look,
        ...(look.textBoxes ? { textBoxes: look.textBoxes.map(box => { const [boxText, style] = styled(box.text, box); return { ...style!, text: boxText }; }) } : {}) }])) as typeof stage.screens } : {}),
      ...(translations ? { translations } : {}), ...(stage.hostNotes ? { hostNotes: text(stage.hostNotes) } : {}),
      ...(stage.route ? { route: { ...stage.route, options: stage.route.options.map(option => ({ ...option, label: text(option.label) })) } } : {}) },
    wheel: { ...wheel,
      ...(wheel.ready ? { ready: { ...wheel.ready, entries: wheelEntries(wheel.ready.entries) } } : {}),
      ...(wheel.spin ? { spin: { ...wheel.spin, entries: wheelEntries(wheel.spin.entries), label: text(wheel.spin.label) } } : {}),
      ...(wheel.current ? { current: { ...wheel.current, label: text(wheel.current.label) } } : {}) },
  };
}
