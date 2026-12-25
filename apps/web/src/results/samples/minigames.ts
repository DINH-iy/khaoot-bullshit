import { BRICK_CONTROLS, brickMap, LOOK_PARTS, MINIGAMES, startBrickRun, type MinigameKey, type RoomSnapshot } from '@party/contracts';

// For the editor's previews, the Look tab and the design bench (scripts/design/results-bench).
// Made-up rounds with the boards' own numbers (four players) or a crowd (the first three as on the boards).
const NAMES = ['Mila', 'Joris', 'Sam', 'Noor', 'Lotte', 'Bas', 'Emma', 'Daan', 'Sophie', 'Lucas', 'Julia', 'Finn', 'Tess', 'Levi', 'Zoë', 'Milan', 'Eva', 'Luuk', 'Sara', 'Jesse', 'Anna', 'Thijs', 'Lynn', 'Ruben', 'Fleur', 'Stijn', 'Roos', 'Tim', 'Isa', 'Mees'];
const LOOKS = [{ color: 1, body: 'round', eyes: 'happy', mouth: 'grin', hat: 'bow' }, { color: 6, body: 'ghost', eyes: 'dots', mouth: 'o', hat: 'bow' }, { color: 3, body: 'bear', eyes: 'cute', mouth: 'grin', hat: 'tophat' }, { color: 2, body: 'ghost', eyes: 'dots', mouth: 'o', hat: 'none' }];
const id = (index: number) => `5c0a1e00-0000-4000-8000-${String(index + 1).padStart(12, '0')}`; const teamId = (index: number) => `7ea00000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;
export const pick = <T,>(list: readonly T[], seed: number) => list[seed % list.length]!;
const player = (index: number) => ({ id: id(index), displayName: NAMES[index] ?? `Speler ${index + 1}`, connected: true, look: { color: index * 5 % 12, body: pick(LOOK_PARTS.body, index * 3), eyes: pick(LOOK_PARTS.eyes, index * 5), mouth: pick(LOOK_PARTS.mouth, index * 3 + 1), hat: pick(LOOK_PARTS.hat, index * 7), extra: 'none', beard: 'none', ...LOOKS[index] } });
/** A steady scatter: the same picture every time. */
const noise = (index: number) => { const value = Math.sin(index * 127.1 + 3.7) * 43758.5453; return value - Math.floor(value); };
const TEAMS = [['Jets', '#D64550'], ['Sharks', '#2F7BD9'], ['Owls', '#2E9E6B'], ['Foxes', '#C8751A'], ['Bears', '#8B5CF6'], ['Crabs', '#D14D8B']] as const;
const POINTS = [10, 6, 3];
export const KEYS: Record<string, MinigameKey> = { reaction: 'reaction', clap: 'clap-beat', tap: 'tap-race', speed: 'speed-run', brick: 'brick-rally', clock: 'stop-clock', doors: 'lucky-doors', circle: 'perfect-circle', cut: 'cut-the-line', angle: 'match-the-angle', dots: 'count-the-dots', graph: 'draw-the-graph', coin: 'heads-or-tails', roulette: 'red-or-black-roulette', relay: 'relay-drawing', bus: 'bus', majority: 'majority', hangman: 'hangman', undercover: 'undercover' };

type Row = Record<string, unknown> & { value: number | null };
/** Everyone's result: `few` is who had what on the board (Mila, Joris, Sam, Noor), `crowd` makes up the others. */
const GAMES: Record<string, { few: Row[]; crowd: (index: number) => Row; low?: boolean; off?: (row: Row) => number }> = {
  reaction: { few: [{ value: 212 }, { value: 264 }, { value: 391 }, { value: null }], crowd: i => i % 6 === 5 ? { value: null } : { value: 270 + Math.round(noise(i) * 170) }, low: true },
  clap: { few: [6, 4, 2, 5].map(hits), crowd: i => hits(Math.max(1, 6 - Math.floor(noise(i) * 6))) },
  tap: { few: [61, 54, 48, 33].map(value => ({ value })), crowd: i => ({ value: 47 - i }) },
  speed: { few: [{ value: 9570 }, { value: 8420 }, { value: null }, { value: 11860 }], crowd: i => i % 9 === 8 ? { value: null } : { value: 12000 + i * 310 }, low: true },
  brick: { few: [bricks(3), bricks(14), { value: 41200 }, bricks(8)], crowd: i => bricks(15 + i % 20), low: true },
  clock: { few: [9870, 10310, 12400, 8200].map(value => ({ value })), crowd: i => ({ value: Math.round(10000 + (noise(i) - .5) * 5200) }), low: true, off: row => Math.abs(row.value! - 10000) },
  cut: { few: [476, 463, 410, 620].map(cut => ({ cut, value: Math.abs(cut - 470) })), crowd: i => { const cut = Math.round(470 + (noise(i) - .4) * 380); return { cut, value: Math.abs(cut - 470) }; }, low: true },
  angle: { few: [630, 520, 710, 1180].map(angle => ({ angle, value: Math.abs(angle - 600) })), crowd: i => { const angle = Math.round(600 + (noise(i) - .45) * 800); return { angle, value: Math.abs(angle - 600) }; }, low: true },
  dots: { few: [41, 45, 34, 63].map(dotGuess => ({ dotGuess, value: Math.abs(dotGuess - 41) })), crowd: i => { const dotGuess = Math.round(41 + (noise(i) - .4) * 32) + 3; return { dotGuess, value: Math.abs(dotGuess - 41) }; }, low: true },
  circle: { few: [710, 640, 510, 430].map(circle), crowd: i => circle(420 - i * 9, i) },
  bus: { few: [0, 4, 7, 4].map(value => ({ value })), crowd: i => ({ value: 1 + Math.floor(noise(i) * 10) }), low: true },
  hangman: { few: [{ value: 3 }, { value: 4 }, { value: 1 }, { value: null }], crowd: i => i % 9 === 8 ? { value: null } : { value: 1 + Math.floor(noise(i) * 6) }, low: true },
};
function hits(count: number): Row { const order = [0, 3, 5, 2, 1, 4]; return { value: count, beats: (count === 5 ? [0, 1, 2, 4, 5] : count === 2 ? [1, 4] : order.slice(0, count)).toSorted((a, b) => a - b) }; }
function bricks(left: number): Row {
  const run = startBrickRun(brickMap({})); const full = run.tiles.flatMap((health, index) => health ? [index] : []); const keep = new Set(full.filter((_, index) => index * left * 7 % full.length < left * 7).slice(0, left)); let tiles = '';
  for (let at = 0; at < run.tiles.length; at += 6) tiles += BRICK_CONTROLS[Array.from({ length: 6 }, (_, bit) => keep.has(at + bit) ? 1 << bit : 0).reduce((sum, bit) => sum + bit, 0)]!;
  return { value: null, bricks: { left: keep.size, tiles, paddle: 120 + left * 6, balls: [[110 + left * 5, 250]] } };
}
function circle(score: number, seed = score / 70): Row { const wobble = (1000 - score) / 5200; return { value: score, stroke: Array.from({ length: 61 }, (_, index) => { const turn = index / 60 * Math.PI * 2 - 1.5; const radius = 360 * (1 + wobble * (Math.sin(turn * 2 + seed) + .5 * Math.sin(turn * 3 + seed * 2))); return [Math.round(500 + radius * Math.cos(turn)), Math.round(500 + radius * Math.sin(turn))]; }).flat() }; }

export function sample(key: string, count: number, { teams = 0, kind = '', stageId = 'stage' }: { teams?: number; kind?: string; stageId?: string } = {}): { state: RoomSnapshot; answer: unknown } {
  const game = KEYS[key]!; const people = Array.from({ length: Math.max(count, kind === 'noplay' ? 4 : 1) }, (_, index) => player(index)); const spec = GAMES[key]; const extra: Record<string, unknown> = {}; const minigame: Record<string, unknown> = {}; let settings: Record<string, unknown> = { ...MINIGAMES[game].defaults };
  const milli = (points: number) => String(points * 1000); const awards: { playerId: string; amountMilli: string }[] = []; const teamAwards: { teamId: string; amountMilli: string }[] = []; let entries: Record<string, unknown>[] = [];
  const sides = teams ? TEAMS.slice(0, teams).map(([name, color], index) => ({ index, name, color, teamId: teamId(index), memberIds: people.filter((_, at) => at % teams === index).map(entry => entry.id), captainId: null })) : [];
  if (spec) {
    let rows = people.map((entry, index) => ({ playerId: entry.id as string | null, teamId: null as string | null, ...(count <= 4 || index < 3 ? spec.few[index]! : spec.crowd(index)) }));
    if (kind === 'tie') rows[1] = { ...rows[key === 'speed' ? 1 : 0]!, playerId: rows[1]!.playerId }; if (kind === 'all') rows = rows.map(row => ({ ...rows[0]!, playerId: row.playerId })); if (kind === 'none') rows = rows.map(row => ({ ...row, value: key === 'reaction' || key === 'speed' ? null : 0 })); if (kind === 'noplay') rows = [];
    if (kind === 'far') rows[rows.length - 1] = { ...rows.at(-1)!, ...(key === 'dots' ? { dotGuess: 9999, value: 9958 } : key === 'clock' ? { value: 58000 } : { value: 4000 }) };
    if (teams) rows = sides.map((side, index) => ({ playerId: null, teamId: side.teamId, value: [163, 141, 128, 97, 80, 61][index]! })).concat(rows as never[]) as typeof rows;
    const score = (row: Row) => spec.off ? spec.off(row) : row.value!; const ranked = rows.filter(row => row.value !== null && (!teams || row.teamId)).toSorted((a, b) => (spec.low ? 1 : -1) * (score(a) - score(b)));
    // On the board (Brick Rally) unfinished players got points too; the server gives them none.
    entries = rows.map(row => { const at = ranked.findIndex(other => other.value !== null && row.value !== null && score(other) === score(row)); const place = row.value === null || at < 0 ? null : at + 1; const points = place && POINTS[place - 1] && (kind !== 'none') ? POINTS[place - 1]! : 0;
      if (points && row.playerId) awards.push({ playerId: row.playerId, amountMilli: milli(points) }); if (points && row.teamId) teamAwards.push({ teamId: row.teamId, amountMilli: milli(points) }); return { ...row, place }; });
  }
  if (key === 'clock') settings = { ...settings, targetMs: 10_000 }; if (key === 'cut') minigame['cutTarget'] = 47; if (key === 'angle') minigame['angleTarget'] = 60; if (key === 'dots') extra['dotCount'] = 41;
  if (key === 'doors') { extra['doorsMilli'] = [5, 10, 2, 0].map(milli); entries = people.map((entry, index) => { const value = count <= 4 ? [1, 0, 3, 3][index]! : index % 4; const points = [5, 10, 2, 0][value]!; if (points) awards.push({ playerId: entry.id, amountMilli: milli(points) }); return { playerId: entry.id, teamId: null, value, place: null }; }); }
  const chosen = (value: (index: number) => number, won: number | null) => { entries = people.map((entry, index) => { const own = value(index); if (own === won) awards.push({ playerId: entry.id, amountMilli: milli(10) }); return { playerId: entry.id, teamId: null, value: own, place: own === won ? 1 : null }; }); };
  if (key === 'coin') { extra['coin'] = 'tails'; chosen(index => count <= 4 ? [1, 0, 1, 0][index]! : index % 5 < 2 ? 0 : 1, 1); }
  if (key === 'majority') chosen(index => kind === 'tie' ? [0, 1, 0, 1][index % 4]! : count <= 4 ? index === 3 ? 1 : 0 : index * 11 % 30 < 19 ? 0 : 1, kind === 'tie' ? null : 0);
  if (key === 'undercover') { const bad = (index: number) => count <= 4 ? index === 3 : index % 11 === 10; const lost = kind === 'fooled'; chosen(index => bad(index) ? 1 : 0, lost ? 1 : 0); extra['undercover'] = { words: ['Coffee', 'Tea'], winner: lost ? 'impostors' : 'civilians', roles: people.map((entry, index) => ({ playerId: entry.id, role: bad(index) ? 'undercover' : 'civilian' })) }; }
  if (key === 'roulette') { extra['roulette'] = 14; const bets = [[{ guess: 'red', bet: 25 }], [{ guess: 'black', bet: 40 }, { guess: 17, bet: 3 }], [{ guess: 'black', bet: 10 }], [{ guess: 14, bet: 5 }]]; const net = [25, -43, -10, 175];
    entries = people.map((entry, index) => { const at = index % 4; const amount = kind === 'none' ? -10 : net[at]!; awards.push({ playerId: entry.id, amountMilli: milli(amount) }); return { playerId: entry.id, teamId: null, value: 1, place: amount > 0 ? 1 : null, bets: bets[at] }; }); }
  if (key === 'hangman') { extra['word'] = 'treasure'; minigame['steps'] = { sides: entries.map(entry => ({ playerId: entry['playerId'], teamId: null, view: { mask: '________', found: entry['value'] === null ? 3 : 8, wrong: entry['value'] === null ? 8 : entry['value'], lives: 8, solved: entry['value'] !== null, hanged: entry['value'] === null } })) }; }
  const card = (rank: number, suit: string) => ({ rank, suit });
  if (key === 'bus') minigame['steps'] = { sides: entries.map((entry, index) => ({ playerId: entry['playerId'], teamId: null, view: { cards: [[card(7, 'hearts'), card(13, 'hearts'), card(12, 'hearts'), card(5, 'hearts')], [card(2, 'spades'), card(9, 'hearts'), card(9, 'clubs'), card(14, 'diamonds')], [card(13, 'clubs'), card(4, 'diamonds'), card(6, 'hearts'), card(10, 'spades')], [card(8, 'clubs'), card(11, 'diamonds'), card(5, 'clubs'), card(3, 'spades')]][index % 4], guesses: [], right: [[true, true, true, true], [false, true, false, true], [false, false, true, false], [true, true, true, false]][index % 4], sips: entry['value'] } })) };
  if (key === 'speed') minigame['steps'] = { sides: entries.map(entry => ({ playerId: entry['playerId'], teamId: null, view: { cell: entry['value'] === null ? 60 : 0 } })) };
  if (key === 'graph') { const real = [390, 340, 290, 260, 330, 430, 560, 640, 700, 760]; extra['graph'] = { visible: [8, 12, 11, 17, 22, 31, 46, 55], hidden: real.map(value => value / 10), splitAt: .54, source: 'Our World in Data', startLabel: '2000', splitLabel: '2010', endLabel: '2020', yLabel: '', scale: { min: 0, max: 100 } };
    const line = (index: number) => Array.from({ length: 24 }, (_, step) => { const share = (step + 1) / 24; const base = real[Math.min(9, Math.floor(share * 9.99))]!; return Math.round(Math.max(20, Math.min(980, base + Math.sin(share * 4 + index * 1.7) * (25 + index * (count > 4 ? 9 : 90))))); });
    entries = people.map((entry, index) => { if (POINTS[index]) awards.push({ playerId: entry.id, amountMilli: milli(POINTS[index]!) }); return { playerId: entry.id, teamId: null, value: index * 100, place: index + 1, graphHue: index * 40, graphLine: line(index) }; }); }
  if (key === 'relay') { const votes = [11, 7, 4, 2, 1, 0]; entries = sides.map((side, index) => { if (POINTS[index]) teamAwards.push({ teamId: side.teamId, amountMilli: milli(POINTS[index]!) }); return { playerId: null, teamId: side.teamId, value: teams === 2 ? [7, 3][index] : votes[index], place: index + 1 }; });
    minigame['relay'] = { turns: 2, voteAt: null, teams: sides.map(side => ({ teamId: side.teamId, name: side.name, drawers: side.memberIds, parts: [{ turn: 0, assetId: teamId(90 + side.index % 2) }] })) }; }
  if (kind === 'noplay') entries = [];
  entries.sort((a, b) => ((a['place'] as number | null) ?? 999) - ((b['place'] as number | null) ?? 999));
  const answer = { kind: 'minigame', game, entries, doorsMilli: null, ...extra };
  const stage = { id: stageId, kind: 'minigame', status: 'CLOSED', revealed: true, prompt: '', input: null, minigame: { game, settings, startsAt: null, goAt: null, relay: null, ...minigame }, teams: teams ? { teams: sides, forming: false, answers: 'members', unassignedIds: [], ownTeamIndex: null } : null, reveal: { answer, awards, teamAwards } };
  return { answer, state: { role: 'display', roomCode: 'KX7Q2M', selfPlayerId: null, displayConnected: true, screenConnected: true, players: people, settings: {}, view: { sessionId: 'bench', status: 'RUNNING', title: '', stage, standings: [], teamStandings: [], presentation: { texts: {} } } } as unknown as RoomSnapshot };
}
/** The two drawings on the boards, for Pass the pencil (there is no server here). */
const line = (c: number, w: number, points: number[]) => ({ c, w, p: points });
export const drawings: Record<string, unknown> = { [teamId(90)]: { v: 1, strokes: [line(0, 22, [160, 870, 160, 540, 360, 290, 550, 540, 550, 870, 160, 870]), line(1, 22, [310, 870, 310, 660, 410, 660, 410, 870]), line(4, 22, [690, 870, 720, 640, 830, 460, 700, 250, 950, 250, 830, 460])] }, [teamId(91)]: { v: 1, strokes: [line(6, 22, [110, 750, 280, 520, 470, 740, 700, 720, 920, 660]), line(0, 22, [330, 620, 470, 290, 610, 620]), line(0, 22, [470, 290, 470, 660])] } };
/** Every third photo is upright. */
export const boardShape = (index: number) => index % 3 === 2 ? 400 : 300;
