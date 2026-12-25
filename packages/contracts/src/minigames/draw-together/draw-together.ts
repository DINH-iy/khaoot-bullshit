import { z } from 'zod';
import { DRAWING_SIZE, type Stroke } from '../../drawing.js';

/**
 * Draw together: a team draws on one paper, everyone in their own part; the other teams guess what it is.
 * Everything here is shared by the phones and the server: the settings, how the paper is cut, how a line is
 * cut off at a part's edge, and what each screen may see. The ready-made ideas are in ideas.ts.
 */
export const DRAW_IDEA_LANGUAGES = ['en', 'nl', 'de', 'ro'] as const;
export type DrawIdeaLanguage = typeof DRAW_IDEA_LANGUAGES[number];
export const DRAW_IDEA_MAX = 60;
/** An idea or a guess counts whole characters, so an emoji is one. */
const length = (text: string) => [...text].length;
export const DrawIdeaSchema = z.string().max(400).transform(text => text.normalize('NFC').replace(/\s+/g, ' ').trim())
  .refine(text => length(text) >= 2 && length(text) <= DRAW_IDEA_MAX, 'An idea is 2 to 60 characters');
export const DrawGuessSchema = z.string().max(400).transform(text => text.normalize('NFC').replace(/\s+/g, ' ').trim())
  .refine(text => length(text) >= 1 && length(text) <= DRAW_IDEA_MAX, 'A guess is 1 to 60 characters');
/** Two ideas are the same whatever their capitals, punctuation or spaces. An idea of only emoji keeps them. */
export const ideaKey = (idea: string) => { const plain = idea.normalize('NFKC').toLowerCase(); const words = plain.replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return words || plain.replace(/\s+/g, ''); };

const Points = z.number().int().min(0).max(1000);
export const DrawTogetherPointsSchema = z.object({ gotIt: Points, close: Points, drawersGotIt: Points, drawersClose: Points, bet: Points, linesUp: Points }).strict();
export type DrawTogetherPoints = z.infer<typeof DrawTogetherPointsSchema>;
export const DRAW_TOGETHER_POINTS: DrawTogetherPoints = { gotIt: 10, close: 5, drawersGotIt: 5, drawersClose: 2, bet: 2, linesUp: 3 };
export const DRAW_VERDICTS = ['no', 'close', 'got'] as const;
export type DrawVerdict = typeof DRAW_VERDICTS[number];
export const DRAW_FRAMES_MAX = 3;
export const DrawTogetherSettingsSchema = z.object({
  // One paper together, or everybody a whole scene alone (the number of scenes is then the number of players).
  way: z.enum(['paper', 'each']),
  // What a player sees of the others while drawing.
  sees: z.enum(['everything', 'edge', 'nothing']),
  // Up to three pictures per part, played one after the other.
  moving: z.boolean(),
  scenes: z.number().int().min(1).max(5),
  drawSeconds: z.number().int().min(15).max(300),
  choices: z.number().int().min(2).max(5),
  guessSeconds: z.number().int().min(20).max(180),
  // Who says whether a guess is right: the host, or the team that drew it (by votes; always without a host).
  decides: z.enum(['host', 'drawers']),
  // Points for lines that meet, with only the edge or nothing to see.
  linesUp: z.boolean(),
  points: DrawTogetherPointsSchema,
  // The game's own ideas; ready-made ones fill up unless `fill` is false.
  ideas: z.array(DrawIdeaSchema).max(200).optional(),
  fill: z.boolean().optional(),
  wordLanguage: z.enum(DRAW_IDEA_LANGUAGES).optional(),
}).strict();
export type DrawTogetherSettings = z.infer<typeof DrawTogetherSettingsSchema>;
/** Three moving scenes (the owner's choice, 25 Dec 2026). */
export const DRAW_TOGETHER_DEFAULTS: DrawTogetherSettings = { way: 'paper', sees: 'everything', moving: true, scenes: 3, drawSeconds: 45, choices: 3, guessSeconds: 45, decides: 'host', linesUp: false,
  points: DRAW_TOGETHER_POINTS };

export const PartSchema = z.object({ x: z.number().int(), y: z.number().int(), w: z.number().int().positive(), h: z.number().int().positive() }).strict();
export type PaperPart = z.infer<typeof PartSchema>;
/** More players than this in one team draw two papers at once (with one scene the paper is cut into more parts). */
export const PAPER_PLAYERS = 8;

/** The paper cut into equal parts (board 6): a row of up to 3, two rows up to 8, then as square as it goes. */
export function paperParts(count: number): PaperPart[] {
  const n = Math.max(1, Math.floor(count));
  const rows = n <= 3 ? 1 : n <= 8 ? 2 : Math.round(Math.sqrt(n));
  const base = Math.floor(n / rows); const longer = n - base * rows;
  const parts: PaperPart[] = []; let done = 0;
  for (let row = 0; row < rows; row++) {
    const cells = base + (row >= rows - longer ? 1 : 0);
    // A row is as high as its share of the players, so every part has the same area.
    const top = Math.round(done / n * DRAWING_SIZE); const bottom = Math.round((done + cells) / n * DRAWING_SIZE);
    for (let cell = 0; cell < cells; cell++) {
      const left = Math.round(cell / cells * DRAWING_SIZE); const right = Math.round((cell + 1) / cells * DRAWING_SIZE);
      parts.push({ x: left, y: top, w: right - left, h: bottom - top });
    }
    done += cells;
  }
  return parts;
}
export interface PartOf extends PaperPart { paper: number; part: number; playerId: string }
/** How many times a team of this size draws, and how many drawings (scenes) that makes. */
export function drawingPlan(settings: Pick<DrawTogetherSettings, 'way' | 'scenes'>, players: number): { turns: number; papers: number } {
  if (settings.way === 'each') return { turns: 1, papers: Math.max(1, players) };
  const twice = players > PAPER_PLAYERS && settings.scenes > 1;
  return { turns: settings.scenes, papers: settings.scenes * (twice ? 2 : 1) };
}
/** Who draws which part in one turn. Everyone moves up a place every turn, so nobody keeps their part. */
export function partsInTurn(settings: Pick<DrawTogetherSettings, 'way' | 'scenes'>, players: readonly string[], turn: number): PartOf[] {
  if (!players.length) return [];
  if (settings.way === 'each') return players.map((playerId, paper) => ({ paper, part: 0, playerId, x: 0, y: 0, w: DRAWING_SIZE, h: DRAWING_SIZE }));
  const turned = players.map((_, index) => players[(index + turn) % players.length]!);
  const twice = players.length > PAPER_PLAYERS && settings.scenes > 1;
  const groups = twice ? [turned.slice(0, Math.ceil(turned.length / 2)), turned.slice(Math.ceil(turned.length / 2))] : [turned];
  return groups.flatMap((group, at) => paperParts(group.length).map((rect, part) => ({ ...rect, part, playerId: group[part]!, paper: turn * groups.length + at })));
}

export const insidePart = (part: PaperPart, x: number, y: number) => x >= part.x && x <= part.x + part.w && y >= part.y && y <= part.y + part.h;
/** The piece of the line from a to b inside the part, as fractions of it (Liang–Barsky), or null. */
function inside(part: PaperPart, ax: number, ay: number, bx: number, by: number): [number, number] | null {
  let from = 0; let to = 1; const dx = bx - ax; const dy = by - ay;
  for (const [p, q] of [[-dx, ax - part.x], [dx, part.x + part.w - ax], [-dy, ay - part.y], [dy, part.y + part.h - ay]] as const) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > to) return null; if (r > from) from = r; } else { if (r < from) return null; if (r < to) to = r; }
  }
  return [from, to];
}
/** A line cut off at the part's edges: the pieces that lie inside it (several when it leaves and comes back). */
export function clipStroke(stroke: Stroke, part: PaperPart): Stroke[] {
  const p = stroke.p; const keep = (points: number[]): Stroke => ({ c: stroke.c, w: stroke.w, p: points });
  if (p.length === 2) return insidePart(part, p[0]!, p[1]!) ? [stroke] : [];
  const pieces: number[][] = []; let current: number[] = [];
  const add = (x: number, y: number) => { const rx = Math.round(x); const ry = Math.round(y); if (current.at(-2) !== rx || current.at(-1) !== ry) current.push(rx, ry); };
  for (let index = 2; index < p.length; index += 2) {
    const [ax, ay, bx, by] = [p[index - 2]!, p[index - 1]!, p[index]!, p[index + 1]!];
    const found = inside(part, ax, ay, bx, by);
    if (!found) { if (current.length) pieces.push(current); current = []; continue; }
    if (found[0] > 0 && current.length) { pieces.push(current); current = []; }
    add(ax + (bx - ax) * found[0], ay + (by - ay) * found[0]); add(ax + (bx - ax) * found[1], ay + (by - ay) * found[1]);
    if (found[1] < 1) { pieces.push(current); current = []; }
  }
  if (current.length) pieces.push(current);
  return pieces.filter(points => points.length >= 2).map(keep);
}

/** How much of the neighbours' lines shows with *Only the edge*: a strip this wide around your own part. */
export const EDGE_STRIP = 70;
export const edgeAround = (part: PaperPart): PaperPart => {
  const x = Math.max(0, part.x - EDGE_STRIP); const y = Math.max(0, part.y - EDGE_STRIP);
  return { x, y, w: Math.min(DRAWING_SIZE, part.x + part.w + EDGE_STRIP) - x, h: Math.min(DRAWING_SIZE, part.y + part.h + EDGE_STRIP) - y };
};
/** Where a part's lines reach its edges: the side, the place along it and the colour. */
export const EdgeSchema = z.object({ s: z.enum(['l', 'r', 't', 'b']), at: z.number().int(), c: z.number().int(), w: z.number().int() }).strict();
export type EdgeMark = z.infer<typeof EdgeSchema>;
const PAPER_WHITE = 1;
/** A line that comes this close to the cut (besides its own thickness) counts as reaching it. */
const REACH = 8;
export function edgeMarks(strokes: readonly Stroke[], part: PaperPart): EdgeMark[] {
  const marks: EdgeMark[] = [];
  const sides = [['l', part.x, 0], ['r', part.x + part.w, 0], ['t', part.y, 1], ['b', part.y + part.h, 1]] as const;
  for (const stroke of strokes) {
    if (stroke.c === PAPER_WHITE) continue;
    for (const [s, line, axis] of sides) {
      if (line <= 0 || line >= DRAWING_SIZE) continue; // The paper's own edge has no neighbour.
      let run: number[] = [];
      const flush = () => { if (run.length) { const at = Math.round(run.reduce((sum, value) => sum + value, 0) / run.length); if (!marks.some(mark => mark.s === s && mark.c === stroke.c && Math.abs(mark.at - at) <= MEET)) marks.push({ s, at, c: stroke.c, w: stroke.w }); } run = []; };
      for (let index = 0; index < stroke.p.length; index += 2) {
        if (Math.abs(stroke.p[index + axis]! - line) <= REACH + stroke.w / 2) run.push(stroke.p[index + 1 - axis]!); else flush();
      }
      flush();
    }
  }
  return marks.slice(0, 80);
}
/** Lines on both sides of a cut meet when they are this close (plus their thickness): a first guess, to be tried with real drawings. */
export const MEET = 25;
/** The share of lines that meet across every cut of one paper, 0–100; null when no line reaches a cut. */
export function linesUpScore(parts: readonly { rect: PaperPart; edges: readonly EdgeMark[] }[]): number | null {
  let total = 0; let met = 0;
  const across = (a: typeof parts[number], b: typeof parts[number], sideA: EdgeMark['s'], sideB: EdgeMark['s'], from: number, to: number) => {
    const inCut = (mark: EdgeMark) => mark.at >= from - REACH && mark.at <= to + REACH;
    const left = a.edges.filter(mark => mark.s === sideA && inCut(mark)); const right = b.edges.filter(mark => mark.s === sideB && inCut(mark));
    total += left.length + right.length; const open = [...right];
    for (const mark of left) {
      const at = open.map((other, index) => ({ index, gap: Math.abs(other.at - mark.at), ok: other.c === mark.c && Math.abs(other.at - mark.at) <= MEET + Math.max(mark.w, other.w) / 2 })).filter(entry => entry.ok).sort((x, y) => x.gap - y.gap)[0];
      if (at) { open.splice(at.index, 1); met += 2; }
    }
  };
  for (const a of parts) for (const b of parts) {
    if (a === b) continue;
    if (a.rect.x + a.rect.w === b.rect.x) { const from = Math.max(a.rect.y, b.rect.y); const to = Math.min(a.rect.y + a.rect.h, b.rect.y + b.rect.h); if (to > from) across(a, b, 'r', 'l', from, to); }
    if (a.rect.y + a.rect.h === b.rect.y) { const from = Math.max(a.rect.x, b.rect.x); const to = Math.min(a.rect.x + a.rect.w, b.rect.x + b.rect.w); if (to > from) across(a, b, 'b', 't', from, to); }
  }
  return total ? Math.round(met / total * 100) : null;
}

const Id = z.string().uuid();
export const DRAW_PHASES = ['blocked', 'pick', 'ready', 'draw', 'scene', 'guess', 'judge', 'answer', 'end'] as const;
export type DrawPhase = typeof DRAW_PHASES[number];
/** One part as its team and the host see it; `assets` are its pictures once handed in. */
export const DrawPartViewSchema = PartSchema.extend({ paper: z.number().int().min(0), part: z.number().int().min(0), playerId: Id, by: Id.optional(), done: z.boolean(), assets: z.array(Id).max(DRAW_FRAMES_MAX).optional() }).strict();
export type DrawPartView = z.infer<typeof DrawPartViewSchema>;
/** A finished drawing: its scenes, each its parts with their pictures. */
export const DrawSceneSchema = z.object({ paper: z.number().int().min(0), parts: z.array(PartSchema.extend({ assets: z.array(Id).max(DRAW_FRAMES_MAX) }).strict()).max(64), lines: z.number().int().min(0).max(100).nullable().optional() }).strict();
export type DrawScene = z.infer<typeof DrawSceneSchema>;
export const DrawResultSchema = z.object({ teamId: Id, text: z.string().nullable(), byId: Id.nullable(), verdict: z.enum(DRAW_VERDICTS), points: z.number().int() }).strict();
/** A drawing whose answer has been shown: the idea, every other team's guess and the points. */
export const DrawAnswerSchemaTogether = z.object({ teamId: Id, idea: z.string(), scenes: z.array(DrawSceneSchema).max(64), guesses: z.array(DrawResultSchema).max(32), points: z.number().int(), lines: z.number().int().nullable().optional() }).strict();
export type DrawShown = z.infer<typeof DrawAnswerSchemaTogether>;
export const DrawTogetherViewSchema = z.object({
  phase: z.enum(DRAW_PHASES), turn: z.number().int().min(0), turns: z.number().int().min(1), show: z.number().int().min(0), shows: z.number().int().min(0), phaseMs: z.number().int().nullable(),
  // From this moment every guessing team votes, whoever is still writing.
  voteAt: z.string().datetime().nullable(),
  // Every screen: who is busy and who is done, never what they make.
  teams: z.array(z.object({ teamId: Id, name: z.string(), members: z.array(Id), away: z.array(Id), picked: z.array(Id), chosen: z.boolean(), papers: z.number().int(), parts: z.array(DrawPartViewSchema.omit({ assets: true })),
    wrote: z.array(Id), voted: z.array(Id), sent: z.boolean(), /** What the team made this round so far (answers that were shown, right bets with them). */ earned: z.number().int() }).strict()),
  // The drawing on the shared screen now (from the guess on), and those already answered.
  film: z.object({ teamId: Id, scenes: z.array(DrawSceneSchema).max(64) }).strict().nullable(),
  sent: z.array(z.object({ teamId: Id, text: z.string().nullable(), byId: Id.nullable() }).strict()).optional(),
  answers: z.array(DrawAnswerSchemaTogether),
  // When the film started playing (Play it again starts it over).
  playedAt: z.string().datetime().nullable(),
  // Only this phone: its own team's ideas, drawings, guesses and votes.
  own: z.object({ teamId: Id, ideas: z.array(z.string()), picks: z.array(z.object({ playerId: Id, idea: z.number().int() }).strict()), idea: z.string().nullable(),
    ready: z.boolean(), scenes: z.array(DrawSceneSchema).max(64), offers: z.array(z.object({ paper: z.number().int(), part: z.number().int(), playerId: Id }).strict()),
    next: DrawPartViewSchema.omit({ assets: true, done: true, by: true }).nullable(),
    guesses: z.array(z.object({ playerId: Id, text: z.string() }).strict()), votes: z.array(z.object({ playerId: Id, forId: Id }).strict()), bet: z.boolean().nullable(),
    verdicts: z.array(z.object({ playerId: Id, teamId: Id, verdict: z.enum(DRAW_VERDICTS) }).strict()), betWon: z.boolean().nullable(), drew: z.boolean() }).strict().optional(),
  // Only the host: every idea, every guess and the decisions so far.
  host: z.object({ teams: z.array(z.object({ teamId: Id, ideas: z.array(z.string()), idea: z.string().nullable(), parts: z.array(DrawPartViewSchema) }).strict()),
    guesses: z.array(z.object({ teamId: Id, playerId: Id, text: z.string() }).strict()), verdicts: z.array(z.object({ teamId: Id, verdict: z.enum(DRAW_VERDICTS) }).strict()) }).strict().optional(),
}).strict();
export type DrawTogetherView = z.infer<typeof DrawTogetherViewSchema>;
/** How long the last part of the guessing time is for voting. */
export const drawVoteMs = (guessSeconds: number) => Math.min(15_000, Math.round(guessSeconds * 1000 / 3));

/** A line as it grows, from the phone that draws it. `count`: how many lines this picture has now (undo makes it smaller). */
export interface TogetherStroke { stageRunId: string; turn: number; paper: number; part: number; frame: number; strokeId: number; stroke: Stroke | null; count: number }
