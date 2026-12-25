import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { clipStroke, DRAW_IDEAS, DRAW_TOGETHER_DEFAULTS, DrawIdeaSchema, drawingPlan, edgeMarks, linesUpScore, paperParts, partsInTurn, type DrawTogetherSettings, type Stroke } from '@party/contracts';
import { dealIdeas, ideaPool } from '../../src/minigames/draw-together/ideas.js';
import { shownTo, createTogetherLive } from '../../src/minigames/draw-together/live.js';
import { goOn, openTogether, togetherMove, togetherPoints, type Step, type TogetherMove, type TogetherTable } from '../../src/minigames/draw-together/rules.js';
import { mayOpenPart, togetherView } from '../../src/minigames/draw-together/view.js';

const now = new Date('2026-12-25T12:00:00Z');
const settingsOf = (own: Partial<DrawTogetherSettings> = {}): DrawTogetherSettings => ({ ...DRAW_TOGETHER_DEFAULTS, ...own });
/** A round of teams with these sizes, played move by move. */
function play(sizes: number[], own: Partial<DrawTogetherSettings> = {}, auto = false) {
  const settings = settingsOf(own); const teams = sizes.map(size => ({ teamId: randomUUID(), members: Array.from({ length: size }, () => randomUUID()), captainId: null as string | null }));
  for (const team of teams) team.captainId = team.members[0] ?? null;
  const round = { settings, teams, table: openTogether(settings, teams, teams.map((_, team) => [0, 1, 2].map(idea => `Idea ${team}-${idea} secret`)), auto), timer: undefined as number | null | undefined,
    take(step: Step) { round.table = step.table; if ('timer' in step) round.timer = step.timer; return round.table; },
    act(actor: string | null, move: TogetherMove, at = now) { return round.take(togetherMove(round.table, settings, move, actor, at)); },
    next(at = now) { return round.take(goOn(round.table, settings, at)); },
    pickAll() { for (const team of teams) for (const id of team.members) round.act(id, { action: 'pick', idea: 0 }); },
    parts: (team = 0) => round.table.parts.filter(part => part.turn === round.table.turn && part.teamId === teams[team]!.teamId),
    drawAll() { for (const part of round.table.parts.filter(entry => entry.turn === round.table.turn)) round.act(part.by ?? part.playerId, { action: 'done', turn: round.table.turn, paper: part.paper, part: part.part, assets: [randomUUID()] }); },
    toGuess() { round.pickAll(); while (round.table.phase !== 'guess') { if (round.table.phase === 'ready') round.next(); if (round.table.phase === 'draw') round.drawAll(); if (round.table.phase === 'scene') round.next(); } } };
  return round;
}

describe('the paper', () => {
  it('is cut into equal parts that cover it, for every team size', () => {
    for (let count = 1; count <= 30; count++) {
      const parts = paperParts(count); expect(parts).toHaveLength(count);
      expect(parts.reduce((sum, part) => sum + part.w * part.h, 0)).toBe(1_000_000);
      const areas = parts.map(part => part.w * part.h); expect(Math.max(...areas) / Math.min(...areas)).toBeLessThan(1.03);
    }
    expect(paperParts(5).map(part => part.h)).toEqual([400, 400, 600, 600, 600]);
  });
  it('gives everyone one part per turn and another one in the next, up to nine players', () => {
    for (let size = 1; size <= 9; size++) {
      const players = Array.from({ length: size }, () => randomUUID()); const seen = new Map<string, Set<string>>();
      for (let turn = 0; turn < 3; turn++) {
        const parts = partsInTurn(settingsOf(), players, turn); expect(new Set(parts.map(part => part.playerId)).size).toBe(size);
        for (const part of parts) seen.set(part.playerId, new Set([...seen.get(part.playerId) ?? [], `${part.x},${part.y}`]));
      }
      for (const places of seen.values()) expect(places.size).toBeGreaterThanOrEqual(Math.min(size, 2));
    }
    expect(drawingPlan(settingsOf(), 9)).toEqual({ turns: 3, papers: 6 }); expect(drawingPlan(settingsOf({ scenes: 1 }), 9)).toEqual({ turns: 1, papers: 1 });
    expect(new Set(partsInTurn(settingsOf(), Array.from({ length: 9 }, () => randomUUID()), 1).map(part => part.paper))).toEqual(new Set([2, 3]));
  });
  it('cuts a line off at the edge, also when it comes back', () => {
    const part = { x: 0, y: 0, w: 500, h: 500 }; const line = (p: number[]): Stroke => ({ c: 0, w: 10, p });
    expect(clipStroke(line([100, 100, 900, 100]), part)).toEqual([line([100, 100, 500, 100])]);
    expect(clipStroke(line([400, 100, 600, 100, 600, 200, 400, 200]), part)).toEqual([line([400, 100, 500, 100]), line([500, 200, 400, 200])]);
    expect(clipStroke(line([600, 600, 900, 900]), part)).toEqual([]); expect(clipStroke(line([700, 700]), part)).toEqual([]);
    // A line right through, with both ends outside.
    expect(clipStroke(line([250, 900, 250, 0]), { x: 200, y: 200, w: 100, h: 100 })).toEqual([line([250, 300, 250, 200])]);
  });
  it('scores lines that meet in place and colour, and ignores an empty cut', () => {
    const [left, right] = paperParts(2) as [ReturnType<typeof paperParts>[number], ReturnType<typeof paperParts>[number]]; const at = (y: number, c = 0): [Stroke, Stroke] => [{ c, w: 10, p: [300, y, 500, y] }, { c, w: 10, p: [500, y, 700, y] }];
    const score = (a: Stroke[], b: Stroke[]) => linesUpScore([{ rect: left, edges: edgeMarks(a, left) }, { rect: right, edges: edgeMarks(b, right) }]);
    expect(score([at(200)[0]], [at(210)[1]])).toBe(100); expect(score([at(200)[0]], [at(600)[1]])).toBe(0); expect(score([at(200)[0]], [at(200, 3)[1]])).toBe(0);
    expect(score([at(200)[0], at(800)[0]], [at(200)[1]])).toBe(67); expect(score([{ c: 0, w: 10, p: [100, 100, 200, 100] }], [])).toBeNull();
  });
});

describe('ideas', () => {
  const first = () => 0;
  it('deals the room first, then the game, then the ready-made ones, never twice and never one played before', () => {
    const pool = ideaPool(settingsOf({ ideas: ['A game idea', 'a ROOM idea!'] }), { ownWords: { ideas: ['A room idea', 'A room  idea', '🐧 on 🚌'] } }, ['A game idea'], 2, first);
    expect(new Set(pool.slice(0, 2))).toEqual(new Set(['A room idea', '🐧 on 🚌'])); expect(pool).not.toContain('A game idea'); expect(pool).toHaveLength(122);
    const dealt = dealIdeas(pool, 3, 3).flat(); expect(new Set(dealt).size).toBe(9);
  });
  it('deals fewer when there are too few, and still starts with none at all', () => {
    const few = ideaPool(settingsOf({ fill: false, ideas: ['One', 'Two', 'Three', 'Four'] }), null, [], 2, first); expect(few).toHaveLength(4); expect(dealIdeas(few, 2, 3).map(list => list.length)).toEqual([2, 2]);
    expect(ideaPool(settingsOf({ fill: false }), null, [], 2, first).length).toBeGreaterThanOrEqual(2);
    expect(ideaPool(settingsOf(), null, DRAW_IDEAS.en, 2, first).length).toBeGreaterThanOrEqual(2);
  });
  it('counts an emoji as one character', () => { expect(DrawIdeaSchema.safeParse('🐧').success).toBe(false); expect(DrawIdeaSchema.safeParse('🐧🚌').success).toBe(true); expect(DrawIdeaSchema.safeParse('😀'.repeat(60)).success).toBe(true); expect(DrawIdeaSchema.safeParse('a'.repeat(61)).success).toBe(false); });
  it('has 120 different ones in every language', () => { for (const list of Object.values(DRAW_IDEAS)) { expect(new Set(list.map(idea => idea.toLowerCase())).size).toBe(120); for (const idea of list) expect(DrawIdeaSchema.safeParse(idea).success).toBe(true); } });
});

describe('a round', () => {
  it('does not start with one team, and a team of one draws the whole paper', () => {
    expect(play([4]).table.phase).toBe('blocked'); expect(play([4, 0]).table.phase).toBe('blocked');
    const round = play([1, 3]); round.pickAll(); expect(round.table.phase).toBe('ready'); expect(round.parts(0)).toMatchObject([{ x: 0, y: 0, w: 1000, h: 1000 }]); expect(round.parts(1)).toHaveLength(3);
  });
  it('plays every number of scenes with uneven teams and three teams', () => {
    for (const sizes of [[2, 5], [3, 1, 8], [9, 2]]) for (const scenes of [1, 5]) for (const moving of [true, false]) for (const sees of ['everything', 'edge', 'nothing'] as const) {
      const round = play(sizes, { scenes, moving, sees }); round.toGuess(); expect(round.table.turn).toBe(scenes - 1);
      for (let show = 0; show < sizes.length; show++) { expect(round.table).toMatchObject({ phase: 'guess', show }); round.next(); expect(round.table.phase).toBe('answer'); round.next(); }
      expect(round.table.phase).toBe('end'); expect(togetherPoints(round.table, round.settings).filter(entry => entry.key !== 'lines')).toEqual([]);
    }
  });
  it('takes the idea with most votes; a tie goes to the captain', () => {
    const round = play([4, 1]); const [a, b, c, d] = round.teams[0]!.members as [string, string, string, string];
    round.act(a, { action: 'pick', idea: 2 }); round.act(b, { action: 'pick', idea: 1 }); round.act(c, { action: 'pick', idea: 1 }); round.act(d, { action: 'pick', idea: 2 }); round.act(round.teams[1]!.members[0]!, { action: 'pick', idea: 0 });
    expect(round.table.phase).toBe('ready'); expect(round.table.teams[0]!.idea).toBe('Idea 0-2 secret');
  });
  it('refuses someone else’s part, and hands the part of someone who left to the first yes until they are back', () => {
    const round = play([3, 2]); round.pickAll(); round.next(); const [mine, theirs] = round.parts() as [TogetherTable['parts'][number], TogetherTable['parts'][number]]; const other = round.parts()[2]!;
    const at = { turn: 0, paper: theirs.paper, part: theirs.part };
    expect(() => round.act(mine.playerId, { action: 'done', ...at, assets: [] })).toThrow(); expect(() => round.act(mine.playerId, { action: 'take', ...at, yes: true })).toThrow();
    round.act(null, { action: 'away', players: [theirs.playerId] });
    const view = togetherView(round.table, round.settings, { playerId: mine.playerId, host: false }, new Map()); expect(view.own!.offers).toEqual([{ paper: 0, part: theirs.part, playerId: theirs.playerId }]);
    round.act(other.playerId, { action: 'take', ...at, yes: false }); round.act(mine.playerId, { action: 'take', ...at, yes: true });
    expect(round.parts().filter(part => (part.by ?? part.playerId) === mine.playerId)).toHaveLength(2); expect(() => round.act(other.playerId, { action: 'take', ...at, yes: true })).toThrow();
    round.act(null, { action: 'away', players: [] }); expect(round.parts()[1]).not.toHaveProperty('by');
    round.act(theirs.playerId, { action: 'done', ...at, assets: [randomUUID()] }); expect(round.parts()[1]!.done).toBe(true);
  });
  it('goes on when the part of someone who left is refused by everyone, and skips a scene nobody drew on', () => {
    const round = play([2, 1], { scenes: 2 }); round.pickAll(); round.next(); const [mine, theirs] = round.parts() as [TogetherTable['parts'][number], TogetherTable['parts'][number]];
    round.act(null, { action: 'away', players: [theirs.playerId] }); round.act(mine.playerId, { action: 'done', turn: 0, paper: mine.paper, part: mine.part, assets: [randomUUID()] }); const alone = round.parts(1)[0]!;
    round.act(alone.playerId, { action: 'done', turn: 0, paper: alone.paper, part: 0, assets: [] }); expect(round.table.phase).toBe('draw');
    round.act(mine.playerId, { action: 'take', turn: 0, paper: theirs.paper, part: theirs.part, yes: false }); expect(round.table.phase).toBe('scene');
    round.next(); round.next(); round.drawAll(); round.next(); expect(round.table.phase).toBe('guess');
    const film = (team: number) => { round.table = { ...round.table, show: round.table.order.indexOf(round.teams[team]!.teamId) }; return togetherView(round.table, round.settings, { playerId: null, host: false }, new Map()).film!.scenes.length; };
    expect(film(0)).toBe(2); expect(film(1)).toBe(1);
  });
  it('sends the guess with most votes; a tie goes to the captain, without one to the first written; time up counts what is there', () => {
    const round = play([2, 4]); round.toGuess(); const [a, b, c, d] = round.teams[1]!.members as [string, string, string, string]; const show = 0;
    round.act(b, { action: 'guess', show, text: 'Second' }); round.act(a, { action: 'guess', show, text: 'First' }); expect(() => round.act(a, { action: 'vote', show, playerId: b })).toThrow();
    round.act(c, { action: 'guess', show, text: 'Third' }); round.act(d, { action: 'guess', show, text: 'Fourth' });
    round.act(b, { action: 'vote', show, playerId: b }); round.act(a, { action: 'vote', show, playerId: a }); round.act(c, { action: 'vote', show, playerId: b });
    const before = round.table; round.act(d, { action: 'vote', show, playerId: a }); expect(round.table.phase).toBe('judge'); expect(round.table.sent[0]).toMatchObject({ byId: a, text: 'First' });
    // The captain leaves during the vote: the first guess written wins the tie.
    round.table = before; round.act(null, { action: 'away', players: [a] }); round.table = { ...round.table, phase: 'guess' }; round.act(d, { action: 'vote', show, playerId: a }); expect(round.table.sent[0]).toMatchObject({ byId: b, text: 'Second' });
    const late = play([2, 2]); late.toGuess(); late.act(late.teams[1]!.members[1]!, { action: 'guess', show, text: 'Only one' }); late.next(); expect(late.table.sent[0]).toMatchObject({ text: 'Only one', verdict: null });
    const none = play([2, 2]); none.toGuess(); none.next(); expect(none.table).toMatchObject({ phase: 'answer', sent: [{ text: null, verdict: 'no' }] });
  });
  it('pays every outcome, the bet and a decision changed before the answer', () => {
    for (const [verdict, guessed, drew, won] of [['got', 10, 5, true], ['close', 5, 2, true], ['no', 0, 0, false]] as const) {
      const round = play([2, 1]); round.toGuess(); const [yes, no] = round.teams[0]!.members as [string, string]; const other = round.teams[1]!;
      round.act(yes, { action: 'bet', show: 0, yes: true }); round.act(no, { action: 'bet', show: 0, yes: true }); round.act(no, { action: 'bet', show: 0, yes: false });
      round.act(other.members[0]!, { action: 'guess', show: 0, text: 'Hm' }); expect(() => round.act(null, { action: 'answer', show: 0 })).toThrow();
      round.act(null, { action: 'verdict', show: 0, teamId: other.teamId, verdict: verdict === 'no' ? 'got' : 'no' }); round.act(null, { action: 'verdict', show: 0, teamId: other.teamId, verdict });
      expect(togetherPoints(round.table, round.settings)).toEqual([]); round.act(null, { action: 'answer', show: 0 });
      const earned = togetherPoints(round.table, round.settings); const of = (id: string) => earned.find(entry => (entry.teamId ?? entry.playerId) === id)?.points ?? 0;
      expect([of(other.teamId), of(round.teams[0]!.teamId), of(yes), of(no)]).toEqual([guessed, drew, won ? 2 : 0, won ? 0 : 2]);
      expect(() => round.act(null, { action: 'verdict', show: 0, teamId: other.teamId, verdict: 'got' })).toThrow();
    }
  });
  it('lets the team that drew decide without a host, and gives the best fit its points at the end', () => {
    const round = play([3, 1], { sees: 'edge', linesUp: true, scenes: 1 }, true); round.toGuess(); round.act(round.teams[1]!.members[0]!, { action: 'guess', show: 0, text: 'Hm' }); expect(round.timer).toBe(20_000);
    const [a, b, c] = round.teams[0]!.members as [string, string, string]; const teamId = round.teams[1]!.teamId; const vote = (id: string, verdict: 'no' | 'got' | 'close') => round.act(id, { action: 'verdict', show: 0, teamId, verdict });
    vote(a, 'no'); vote(b, 'close'); vote(c, 'close'); expect(round.table).toMatchObject({ phase: 'answer', sent: [{ verdict: 'close' }] }); expect(round.timer).not.toBeNull();
    const mark = (s: 'l' | 'r') => [{ s, at: 300, c: 0, w: 10 }]; const parts = round.table.parts.map(part => part.teamId === round.teams[0]!.teamId ? { ...part, edges: part.part === 0 ? mark('r') : part.part === 1 ? mark('l') : [] } : part);
    round.table = { ...round.table, parts, phase: 'end' }; expect(togetherPoints(round.table, round.settings).filter(entry => entry.key === 'lines')).toMatchObject([{ teamId: round.teams[0]!.teamId, points: 3 }]);
  });
});

describe('what stays secret', () => {
  it('gives every screen only what it may know, in every step', () => {
    const round = play([2, 2, 2]); const [drew, guesser] = [round.teams[0]!.members[0]!, round.teams[1]!.members[0]!]; const third = round.teams[2]!.members[0]!;
    const see = (playerId: string | null, host = false) => JSON.stringify(togetherView(round.table, round.settings, { playerId, host }, new Map()));
    const assets = () => round.table.parts.filter(part => part.teamId === round.teams[0]!.teamId).flatMap(part => part.assets);
    const own = () => ({ playerId: drew, host: false }); const screen = { playerId: null, host: false };
    expect(see(null)).not.toContain('secret'); expect(see(drew)).toContain('Idea 0-0 secret'); expect(see(drew)).not.toContain('Idea 1-'); expect(see(null, true)).toContain('Idea 2-1 secret');
    round.pickAll(); round.next(); round.drawAll(); round.next(); round.next();
    for (const viewer of [null, guesser]) { expect(see(viewer)).not.toContain('Idea 0-'); for (const id of assets()) { expect(see(viewer)).not.toContain(id); expect(mayOpenPart(round.table, round.settings, id, { playerId: viewer, host: false })).toBe(false); } }
    expect(see(drew)).toContain(assets()[0]); expect(mayOpenPart(round.table, round.settings, assets()[0]!, own())).toBe(true);
    while (round.table.phase !== 'guess') { if (round.table.phase === 'draw') round.drawAll(); else round.next(); }
    expect(see(null)).toContain(assets()[0]); expect(mayOpenPart(round.table, round.settings, assets()[0]!, screen)).toBe(true); expect(see(null)).not.toContain('secret'); expect(see(guesser)).not.toContain('Idea 0-');
    // The next team's drawing waits for its own turn.
    const later = round.table.parts.find(part => part.teamId === round.teams[1]!.teamId)!.assets[0]!; expect(see(null)).not.toContain(later); expect(see(drew)).not.toContain(later);
    for (const id of [...round.teams[1]!.members, ...round.teams[2]!.members]) round.act(id, { action: 'guess', show: 0, text: `Guess of ${round.teams.findIndex(team => team.members.includes(id))} by ${id.slice(0, 4)}` });
    expect(see(null)).not.toContain('Guess of'); expect(see(guesser)).not.toContain('Guess of 2'); expect(see(drew)).not.toContain('Guess of'); expect(see(null, true)).toContain('Guess of 2');
    round.next(); expect(round.table.phase).toBe('judge'); expect(see(null)).toContain('Guess of 1'); expect(see(drew)).not.toContain('Guess of'); expect(see(third)).not.toContain('Guess of 1'); expect(see(null)).not.toContain('secret');
    for (const team of round.teams.slice(1)) round.act(null, { action: 'verdict', show: 0, teamId: team.teamId, verdict: 'close' });
    expect(see(null)).not.toContain('"verdict"'); expect(see(guesser)).not.toContain('Idea 0-');
    round.act(null, { action: 'answer', show: 0 }); for (const viewer of [null, guesser, drew]) { expect(see(viewer)).toContain('Idea 0-0 secret'); expect(see(viewer)).toContain('Guess of 2'); if (viewer !== guesser) expect(see(viewer)).not.toContain('Idea 1-0'); }
  });
  it('shows a neighbour’s lines whole, only at the edge, or not at all', () => {
    const lines: Stroke[] = [{ c: 0, w: 10, p: [100, 500, 500, 500] }];
    for (const [sees, expected] of [['everything', lines], ['edge', [{ c: 0, w: 10, p: [430, 500, 500, 500] }]], ['nothing', []]] as const) {
      const round = play([2, 2], { sees }); round.pickAll(); round.next(); const [left, right] = round.parts() as [TogetherTable['parts'][number], TogetherTable['parts'][number]];
      expect(shownTo(round.table, round.settings, left, right.playerId, lines)).toEqual(expected); expect(shownTo(round.table, round.settings, left, left.playerId, lines)).toEqual(lines);
      const id = randomUUID(); round.act(left.playerId, { action: 'done', turn: 0, paper: 0, part: left.part, assets: [id] }); expect(mayOpenPart(round.table, round.settings, id, { playerId: right.playerId, host: false })).toBe(sees === 'everything');
      round.next(); expect(mayOpenPart(round.table, round.settings, id, { playerId: right.playerId, host: false })).toBe(true);
    }
  });
  it('keeps live lines cut to the part, follows undo, and turns them into pictures', () => {
    const live = createTogetherLive(); const round = play([2, 2]); round.pickAll(); round.next(); const left = round.parts()[0]!; const run = randomUUID();
    const send = (strokeId: number, p: number[] | null, count: number, frame = 0) => live.keep(run, left, { stageRunId: run, turn: 0, paper: 0, part: left.part, frame, strokeId, stroke: p ? { c: 0, w: 10, p } : null, count });
    expect(send(0, [400, 10, 900, 10], 1)).toEqual([{ c: 0, w: 10, p: [400, 10, 500, 10] }]); send(1, [10, 20, 30, 40], 2); send(1, null, 1); expect(live.lines(run, left)).toHaveLength(1);
    send(0, [5, 5, 9, 9], 1, 2); expect(live.drawings(run, left, 3).map(drawing => drawing.strokes.length)).toEqual([1, 0, 1]); expect(live.drawings(run, left, 1)).toHaveLength(1);
  });
});
