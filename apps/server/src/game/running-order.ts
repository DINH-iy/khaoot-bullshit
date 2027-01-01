import { GOOGLE_STILL_MEDIA_ID, sceneMediaUrl, type RunningOrderRow } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import { outgoing } from './graph.js';
import { type GameDefinition, type StageDefinition, versionDefinition } from './definition.js';

type Node = GameDefinition['nodes'][number];
interface Run { nodeKey: string; stageKey: string; number: number }

/**
 * The host's running order (board HostRoom): the scenes played so far, the one playing now, and the scenes that
 * will certainly follow. Flows branch, so the list stops at a party choice until it is decided.
 *
 * Only the host gets this, and the host's screen may be what the room looks at: a scene that has not been played
 * yet is named by what it is (a quiz with 8 questions, a vote, a minigame) and never by its question.
 */
export function runningOrder(definition: GameDefinition, runs: Run[], decisions: Map<string, string>, finished: boolean): RunningOrderRow[] {
  const nodes = new Map(definition.nodes.map(node => [node.key, node]));
  const played: string[] = [];
  // A scene played again (a jump back on the test bench) keeps its first place in the list.
  for (const run of [...runs].sort((a, b) => a.number - b.number)) if (!played.includes(run.nodeKey)) played.push(run.nodeKey);
  const latest = runs.reduce<Run | null>((best, run) => !best || run.number > best.number ? run : best, null);
  const rows: RunningOrderRow[] = played.flatMap(key => {
    const node = nodes.get(key); if (!node) return [];
    const now = !finished && key === latest?.nodeKey;
    const part = now ? node.stages.findIndex(stage => stage.key === latest!.stageKey) + 1 : undefined;
    return [row(node, now ? 'now' : 'done', part)];
  });
  if (finished) return rows;
  // What follows the current scene (or the start, before the game began), while the way on is certain.
  let at: string | null = latest?.nodeKey ?? null; const seen = new Set(played);
  if (!at) { const start = nodes.get(definition.startNodeKey); if (!start) return rows; rows.push(row(start, 'next')); seen.add(start.key); at = start.key; }
  // After a jump back the way on passes scenes already listed; they are walked past, not listed twice.
  const walked = new Set<string>();
  while (at && rows.length < 100 && !walked.has(at)) {
    walked.add(at);
    const node: Node = nodes.get(at)!; const edges = outgoing(definition, at);
    const last: StageDefinition = node.stages.at(-1)!; const from: string = at;
    const edge = last.kind === 'route' ? edges.find(candidate => candidate.key === decisions.get(from)) : edges.length === 1 ? edges[0] : undefined;
    const target: Node | undefined = edge ? nodes.get(edge.to) : undefined;
    if (!target) break;
    if (!seen.has(target.key)) { rows.push(row(target, 'next')); seen.add(target.key); }
    at = target.key;
  }
  return rows;
}

function row(node: Node, state: RunningOrderRow['state'], part?: number): RunningOrderRow {
  const first = node.stages[0]!;
  return { key: node.key, state, kind: kindOf(first), parts: node.stages.length, ...(part ? { part } : {}),
    ...(nameOf(first) ? { title: nameOf(first)! } : {}),
    ...(first.kind === 'minigame' && !first.draw ? { game: first.game } : {}),
    ...(first.kind === 'route' ? { options: first.options.map(option => option.label) } : {}) };
}

export function kindOf(stage: StageDefinition): RunningOrderRow['kind'] {
  if (stage.kind !== 'collect') return stage.kind;
  return stage.input.kind === 'choice' ? 'quiz' : stage.input.kind;
}

/**
 * A scene's own name: an info card's title, a scoreboard's, a party choice's or Pick teams' question. Rounds have no
 * name of their own (their question is not one, and must not show before it is asked), so they go by their kind.
 */
export function nameOf(stage: StageDefinition): string | null {
  // A Round scene goes by its title and the round's name (Round · Music).
  if (stage.kind === 'info') return stage.newRound?.name ? `${stage.title} · ${stage.newRound.name}` : stage.title;
  if (stage.kind === 'scoreboard' || stage.kind === 'route' || stage.kind === 'teams' || stage.kind === 'answers' || stage.kind === 'whowrote' || stage.kind === 'aboutplayer' || stage.kind === 'mostlikely' || stage.kind === 'quizboard') return stage.prompt || null;
  return null;
}

/** The running order of a room, read for its host. */
/**
 * Where the scene playing now is in the game, for a title card (“Scene 4 of 12”): its number in the running order, and
 * how many scenes there are when the way to the end is certain (no party choice still to be made on it).
 */
export async function readSceneNumber(client: PrismaClient, sessionId: string): Promise<{ number: number; count?: number } | null> {
  const session = await client.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { gameVersion: { select: { id: true, definition: true } } } });
  const definition = versionDefinition(session.gameVersion);
  const rows = await readRunningOrder(client, sessionId);
  const at = rows.findIndex(row => row.state === 'now'); if (at < 0) return null;
  const last = rows.at(-1)!; const ends = outgoing(definition, last.key).length === 0;
  return { number: at + 1, ...(ends ? { count: rows.length } : {}) };
}

/**
 * The library pictures of the scene Next brings (the next part of this scene, or the first of the next one), for the host's
 * screen and the shared screen only (never phones): they decode them while this scene plays. A quiz board's files go by their round, so it has none here.
 */
export function nextPictures(definition: GameDefinition, rows: RunningOrderRow[]): string[] {
  const nodes = new Map(definition.nodes.map(node => [node.key, node]));
  const at = rows.findIndex(row => row.state === 'now'); const now = at >= 0 ? rows[at]! : null;
  const node = now ? nodes.get(now.key) : undefined;
  const following = rows.slice(at + 1).find(row => row.state === 'next');
  const stage = node && now?.part && now.part < node.stages.length ? node.stages[now.part] : following ? nodes.get(following.key)?.stages[0] : undefined;
  if (!stage || stage.kind === 'quizboard') return [];
  const ids = new Set<string>();
  const walk = (value: unknown, depth: number) => {
    if (!value || typeof value !== 'object' || depth > 8 || ids.size >= 12) return;
    if (Array.isArray(value)) { for (const item of value) walk(item, depth + 1); return; }
    const { id, kind } = value as { id?: unknown; kind?: unknown };
    if (kind === 'image' && typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) && id !== GOOGLE_STILL_MEDIA_ID) ids.add(id.toLowerCase());
    for (const item of Object.values(value)) walk(item, depth + 1);
  };
  walk(stage, 0);
  return [...ids].map(sceneMediaUrl);
}

export async function readRunningOrder(client: PrismaClient, sessionId: string): Promise<RunningOrderRow[]> {
  return (await readHostOrder(client, sessionId)).rows;
}
/** The running order with the pictures of the scene Next brings (see nextPictures), read for the host and the shared screen. */
export async function readHostOrder(client: PrismaClient, sessionId: string): Promise<{ rows: RunningOrderRow[]; pictures: string[] }> {
  const session = await client.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { status: true, gameVersion: { select: { id: true, definition: true } } } });
  const runs = await client.stageRun.findMany({ where: { sessionId }, select: { nodeKey: true, stageKey: true, number: true, decision: { select: { selectedEdgeKey: true } } }, orderBy: { number: 'asc' } });
  const decisions = new Map(runs.flatMap(run => run.decision ? [[run.nodeKey, run.decision.selectedEdgeKey] as const] : []));
  const definition = versionDefinition(session.gameVersion);
  const rows = runningOrder(definition, runs, decisions, session.status === 'FINISHED');
  return { rows, pictures: session.status === 'FINISHED' ? [] : nextPictures(definition, rows) };
}

/** The scenes that count as questions for the shared screen's counter: rounds players answer (owner, 15 Dec 2026). */
export const QUESTION_KINDS: ReadonlySet<StageDefinition['kind']> = new Set(['collect', 'vote', 'mostlikely', 'aboutplayer', 'whowrote']);
const questionsIn = (node: Node, upTo = node.stages.length) => node.stages.slice(0, upTo).filter(stage => QUESTION_KINDS.has(stage.kind)).length;

/**
 * “Question 4 of 12” on the shared screen, when the game asks for it (`questionCounter`): the question playing now among
 * the game's questions (a quiz scene of 8 questions counts 8), and how many there are when the way to the end is certain.
 * Null when the game does not show it or what plays now is not a question.
 */
export function questionNumber(definition: GameDefinition, rows: RunningOrderRow[]): { number: number; count?: number } | null {
  if (!definition.questionCounter) return null;
  const nodes = new Map(definition.nodes.map(node => [node.key, node]));
  const at = rows.findIndex(row => row.state === 'now'); if (at < 0) return null;
  const now = rows[at]!; const node = nodes.get(now.key); const part = now.part ?? 1;
  const stage = node?.stages[part - 1]; if (!node || !stage || !QUESTION_KINDS.has(stage.kind)) return null;
  const before = rows.slice(0, at).reduce((sum, row) => sum + (nodes.get(row.key) ? questionsIn(nodes.get(row.key)!) : 0), 0);
  const number = before + questionsIn(node, part);
  const last = rows.at(-1)!; const ends = outgoing(definition, last.key).length === 0;
  const count = rows.reduce((sum, row) => sum + (nodes.get(row.key) ? questionsIn(nodes.get(row.key)!) : 0), 0);
  return { number, ...(ends ? { count } : {}) };
}

/** The counter for a room, read for its shared screen (see questionNumber). */
export async function readQuestionNumber(client: PrismaClient, sessionId: string): Promise<{ number: number; count?: number } | null> {
  const session = await client.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { gameVersion: { select: { id: true, definition: true } } } });
  const definition = versionDefinition(session.gameVersion);
  if (!definition.questionCounter) return null;
  return questionNumber(definition, await readRunningOrder(client, sessionId));
}
