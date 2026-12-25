import { defaultLook, DRAW_TOGETHER_DEFAULTS, drawingPlan, partsInTurn, type DrawPhase, type DrawTogetherSettings, type DrawTogetherView, type RoomSnapshot } from '@party/contracts';
import { knownDrawing } from '../../drawing/drawing-view.js';
import { sampleGrandma, samplePenguin } from './sample-drawings.js';

/** A made-up round of Draw together: two teams, a penguin that misses the bus and a grandma with a lottery ticket. */
const id = (kind: number, index: number) => `5a1f0c1e-0000-4000-8${String(kind).padStart(3, '0')}-${String(index).padStart(12, '0')}`;
export const SAMPLE_SESSION = id(9, 1); const JETS = id(1, 1); const SHARKS = id(1, 2);
const NAMES = ['Joris', 'Sam', 'Lotte', 'Tess', 'Mila', 'Noor', 'Eva', 'Tom', 'Daan', 'Bram', 'Kim', 'Alex', 'Bo', 'Robin', 'Lee', 'Fay', 'Max', 'Isa'];
export const JETS_IDEAS = ['A penguin misses the bus', 'The cat is the boss', 'A snowman on holiday']; export const SHARKS_IDEA = 'Grandma wins the lottery';

export interface SampleOptions { phase: DrawPhase; settings?: Partial<DrawTogetherSettings> | undefined; /** Players in each team. */ players?: number[]; /** Seen by a Jet, a Shark or no player. */ as?: 'jets' | 'sharks' | 'screen' | 'host'; turn?: number; show?: number;
  change?: ((view: DrawTogetherView, ids: { jets: string[]; sharks: string[] }) => DrawTogetherView) | undefined }
export function sampleTogether({ phase, settings: own, players = [4, 4], as = 'jets', turn = 1, show = 0, change }: SampleOptions) {
  const settings = { ...DRAW_TOGETHER_DEFAULTS, ...own }; const [jetsCount = 4, sharksCount = 4] = players; const people = Array.from({ length: jetsCount + sharksCount }, (_, at) => id(2, at + 1));
  // The board's own phone is Sam: the second of the Jets.
  const jets = people.slice(0, jetsCount); const sharks = people.slice(jetsCount); const me = as === 'jets' ? jets[Math.min(1, jets.length - 1)]! : as === 'sharks' ? sharks[0]! : null;
  const films = { [JETS]: samplePenguin(), [SHARKS]: sampleGrandma() };
  const scenesOf = (teamId: string, members: string[]) => Array.from({ length: drawingPlan(settings, members.length).turns }, (_, at) => at).flatMap(at => { const papers = new Map<number, ReturnType<typeof partsInTurn>>();
    for (const part of partsInTurn(settings, members, at)) papers.set(part.paper, [...papers.get(part.paper) ?? [], part]);
    return [...papers].map(([paper, parts]) => ({ paper, parts: parts.map(({ x, y, w, h }, index) => ({ x, y, w, h, assets: (films[teamId]![paper % films[teamId]!.length]!).slice(0, settings.moving ? 3 : 1).map((drawing, picture) => {
      const asset = id(100 + (teamId === JETS ? 0 : 1) * 400 + paper * 8 + picture, index + 100 * members.length + (settings.way === 'each' ? 5000 : 0)); knownDrawing(SAMPLE_SESSION, asset, drawing); return asset; }) })), ...(settings.sees !== 'everything' ? { lines: 82 } : {}) })); });
  const team = (teamId: string, name: string, members: string[], busy: number[]) => ({ teamId, name, members, away: [], picked: members, chosen: teamId === JETS, papers: 1, wrote: [], voted: [], sent: false, earned: 0,
    parts: ['ready', 'draw', 'scene'].includes(phase) ? partsInTurn(settings, members, turn % settings.scenes).filter(part => part.paper < 90).map((part, at) => ({ x: part.x, y: part.y, w: part.w, h: part.h, paper: part.paper, part: part.part, playerId: part.playerId, done: phase === 'scene' || (phase === 'draw' && !busy.includes(at)) })) : [] });
  const teams = [team(JETS, 'Jets', jets, [1, 2]), team(SHARKS, 'Sharks', sharks, [2])]; const showing = ['guess', 'judge', 'answer'].includes(phase); const film = show === 0 ? JETS : SHARKS;
  const all = { [JETS]: scenesOf(JETS, jets), [SHARKS]: scenesOf(SHARKS, sharks) }; const mine = as === 'sharks' ? SHARKS : JETS; const members = as === 'sharks' ? sharks : jets;
  const answers = [{ teamId: JETS, idea: JETS_IDEAS[0]!, scenes: all[JETS]!, guesses: [{ teamId: SHARKS, text: 'A penguin waits for a train', byId: sharks[0] ?? null, verdict: 'close' as const, points: 5 }], points: 2 },
    { teamId: SHARKS, idea: SHARKS_IDEA, scenes: all[SHARKS]!, guesses: [{ teamId: JETS, text: SHARKS_IDEA, byId: jets[1] ?? null, verdict: 'got' as const, points: 10 }], points: 5 }];
  const view: DrawTogetherView = { phase, turn, turns: settings.way === 'each' ? 1 : settings.scenes, show, shows: 2, phaseMs: phase === 'pick' ? 20_000 : phase === 'ready' ? 5_000 : phase === 'draw' ? settings.drawSeconds * 1000 : phase === 'guess' ? settings.guessSeconds * 1000 : null,
    voteAt: null, playedAt: null, teams, film: showing ? { teamId: film, scenes: all[film]! } : null, answers: phase === 'end' ? answers : phase === 'answer' ? answers.slice(0, show + 1) : [],
    ...(phase === 'judge' ? { sent: answers[show]!.guesses.map(({ teamId, text, byId }) => ({ teamId, text, byId })) } : {}),
    ...(me ? { own: { teamId: mine, ideas: phase === 'pick' ? JETS_IDEAS : [], picks: [], idea: mine === JETS ? JETS_IDEAS[0]! : SHARKS_IDEA, ready: false, scenes: all[mine]!.filter(scene => scene.paper <= turn), offers: [],
      next: phase === 'scene' && turn + 1 < settings.scenes ? (({ x, y, w, h, paper, part, playerId }) => ({ x, y, w, h, paper, part, playerId }))(partsInTurn(settings, members, turn + 1).find(part => part.playerId === me)!) : null,
      guesses: [], votes: [], bet: null, verdicts: [], betWon: null, drew: mine === film } } : {}) };
  const ids = { jets, sharks }; const shown = change ? change(view, ids) : view;
  const stage = { id: id(8, 1), nodeKey: 'sample', stageKey: 'main', kind: 'minigame', prompt: '', input: null, status: phase === 'end' ? 'CLOSED' : 'ACTIVE', revealed: phase === 'end', timerMs: shown.phaseMs, eligibleCount: people.length, submittedCount: 0,
    teams: { forming: false, answers: 'everyone', teams: [{ teamId: JETS, index: 0, name: 'Jets', color: '#36A2EB', memberIds: jets, captainId: null }, { teamId: SHARKS, index: 1, name: 'Sharks', color: '#E8505B', memberIds: sharks, captainId: null }] },
    minigame: { game: 'draw-together', settings, startsAt: null, goAt: null, together: shown } } as unknown as NonNullable<RoomSnapshot['view']['stage']>;
  const state = { role: as === 'screen' ? 'display' : as === 'host' ? 'host' : 'player', selfPlayerId: me, screenConnected: true, displayConnected: true, settings: { showScores: true, chat: true, reactions: true },
    players: people.map((playerId, at) => ({ id: playerId, displayName: NAMES[at % NAMES.length]!, connected: true, look: defaultLook(NAMES[at % NAMES.length]!) })),
    view: { sessionId: SAMPLE_SESSION, status: 'RUNNING', title: 'Friday game night', stage, standings: [], teamStandings: [{ teamId: JETS, name: 'Jets', color: '#36A2EB', memberIds: jets, amountMilli: '3430000' }, { teamId: SHARKS, name: 'Sharks', color: '#E8505B', memberIds: sharks, amountMilli: '2840000' }], presentation: { texts: {}, animations: {}, themes: [] } } } as unknown as RoomSnapshot;
  return { state, stage, view: shown, ids, settings, films };
}
