import { answerIsIn, fillPlaceholders, formatMinigameResult, isMinigameKey, lastQuestion, parseMinigameSettings, squareAt, SubmissionValueSchema, voteChoices, type PlayedAnswers, type SubmissionValue } from '@party/contracts';
import type { PrismaClient, StageRun } from '../generated/prisma/client.js';
import { parseDefinition, type GameDefinition, type StageDefinition } from '../game/definition.js';
import { locateRunStage } from '../game/graph.js';
import type { Transaction } from '../game/model.js';
import { keptAnswers, readQuizBoard } from '../game/quiz-board/quiz-board.js';
import { aboutPlayerView } from '../game/show/about-player.js';
import { mostLikelyView } from '../game/show/most-likely.js';
import { whoWroteView } from '../game/show/who-wrote.js';
import { roomAssert } from '../rooms/security.js';

type Names = ReadonlyMap<string, string>;
/** What a round asked, and an answer to it in words. Null: nothing to write down. */
interface Asked { question: string; say: (value: SubmissionValue) => string | null }

const optionsOf = (stage: StageDefinition) => stage.kind === 'route' ? stage.options
  : stage.kind === 'collect' && stage.input.kind === 'choice' ? stage.input.options
  : stage.kind === 'collect' && stage.input.kind === 'order' ? stage.input.items : [];
const joined = (...parts: (string | undefined)[]) => parts.map(part => part?.trim()).filter(Boolean).join(': ');

async function asked(tx: Transaction, definition: GameDefinition, run: StageRun, stage: StageDefinition, names: Names, voted: ReadonlyMap<string, string>): Promise<Asked> {
  // The question as the room saw it: {player}, {dice}… with the values picked when the scene opened.
  const fill = (run.presentation as { fill?: Record<string, string> } | null)?.fill ?? {};
  const filled = (text: string) => fillPlaceholders(text, fill).text;
  const options = new Map(optionsOf(stage).map(option => [option.key, filled(option.label)]));
  const prompt = filled(stage.prompt); let question = prompt; let people = names; let picks: string[] = [];
  // Scenes played card by card: every card is a question of its own.
  if (stage.kind === 'mostlikely') question = joined(prompt, mostLikelyView(run)?.statement);
  else if (stage.kind === 'whowrote') {
    const card = await whoWroteView(tx, run, null, true);
    question = joined(prompt, card?.content.kind === 'text' ? card.content.text : undefined);
    people = new Map([...names, ...(card?.people ?? []).map(person => [person.id, person.name] as const)]);
  } else if (stage.kind === 'aboutplayer') {
    const card = await aboutPlayerView(tx, run, definition, stage, null, true);
    question = joined(card?.name ?? names.get(card?.subjectId ?? ''), card?.question) || prompt; picks = card?.options ?? [];
  }
  const say = (value: SubmissionValue): string | null => {
    switch (value.kind) {
      case 'text': return value.text;
      case 'number': return `${value.value}${stage.kind === 'collect' && stage.input.kind === 'number' && stage.input.unit ? ` ${stage.input.unit}` : ''}`;
      case 'choice': return options.get(value.choiceKey) ?? null;
      case 'order': return value.keys.map(key => options.get(key) ?? key).join(' > ');
      case 'pick': return picks[value.index] ?? null;
      case 'author': case 'likely': case 'bet': return people.get(value.playerId) ?? null;
      case 'vote': case 'vote-list': return voteChoices(value).flatMap(id => voted.get(id) ?? []).join(' > ') || null;
      // The file itself is in the gallery (as long as it is kept).
      case 'drawing': return value.caption ?? '(drawing)';
      case 'media': return value.caption ?? '(upload)';
      case 'minigame': {
        if (stage.kind !== 'minigame' || !isMinigameKey(stage.game) || !answerIsIn(value)) return null;
        const settings = parseMinigameSettings(stage.game, stage.settings);
        return settings && formatMinigameResult(stage.game, value.early ? null : value.value, settings);
      }
    }
  };
  return { question, say };
}

/**
 * Every answer of a finished game as one table (My games → Played games): a row per player, and per team for the
 * answers a team gave together; a column per question in playing order. It is read from the saved game, which the
 * clean-up never removes, so it works long after the gallery's files are gone. The browser makes the spreadsheet; its
 * shape is the one Who wrote this? and the quiz about a player read, so the answers can be played in a later game.
 */
export async function readPlayedAnswers(client: PrismaClient, sessionId: string): Promise<PlayedAnswers> {
  return client.$transaction(async tx => {
    const session = await tx.gameSession.findUnique({ where: { id: sessionId }, include: { gameVersion: true } });
    roomAssert(session, 'NOT_FOUND'); roomAssert(session.status === 'FINISHED' && session.endedAt, 'INVALID_STATE');
    const definition = parseDefinition(session.gameVersion.definition);
    const players = await tx.sessionPlayer.findMany({ where: { sessionId }, select: { id: true, displayName: true }, orderBy: { joinedAt: 'asc' } });
    const teams = await tx.sessionTeam.findMany({ where: { sessionId }, select: { id: true, name: true } });
    const runs = await tx.stageRun.findMany({ where: { sessionId }, orderBy: { number: 'asc' } });
    const submissions = await tx.submission.findMany({ where: { sessionId, slotKey: 'answer' }, select: { id: true, stageRunId: true, playerId: true, teamId: true, value: true }, orderBy: { receivedAt: 'asc' } });
    const names: Names = new Map([...players.map(player => [player.id, player.displayName] as const), ...teams.map(team => [team.id, team.name] as const)]);
    const byRun = new Map<string, typeof submissions>();
    for (const row of submissions) byRun.set(row.stageRunId, [...byRun.get(row.stageRunId) ?? [], row]);

    const questions: string[] = []; const answers = new Map<string, Map<number, string>>(); const voted = new Map<string, string>();
    const column = (question: string, given: { by: string | null; text: string | null }[]) => {
      const said = given.filter((entry): entry is { by: string; text: string } => Boolean(entry.by && entry.text)); if (!said.length) return;
      const at = questions.push(question) - 1;
      for (const { by, text } of said) answers.set(by, (answers.get(by) ?? new Map<number, string>()).set(at, text));
    };
    for (const run of runs) {
      const stage = locateRunStage(definition, run)?.stage; if (!stage) continue;
      const untitled = `Round ${run.number}`;
      if (stage.kind === 'quizboard') {
        for (const kept of keptAnswers(run.presentation)) {
          const square = squareAt(stage.board, kept.place);
          column(joined(stage.board.categories[kept.place.category]?.name, square?.question) || untitled, kept.answers.map(answer => ({ by: answer.playerId, text: answer.text })));
        }
        const last = lastQuestion(stage.board);
        column(joined(last?.category, last?.question) || untitled, (readQuizBoard(run.presentation)?.final?.seats ?? []).map(seat => ({ by: seat.playerId, text: seat.text ?? null })));
        continue;
      }
      const rows = byRun.get(run.id); if (!rows) continue;
      const { question, say } = await asked(tx, definition, run, stage, names, voted);
      column(question.trim() || untitled, rows.map(row => {
        const value = SubmissionValueSchema.safeParse(row.value); const by = row.teamId ?? row.playerId; const text = value.success ? say(value.data) : null;
        // A later vote on this answer names it with its maker.
        if (by && text) voted.set(row.id, `${text} (${names.get(by) ?? ''})`);
        return { by, text };
      }));
    }
    const rows = [...players.map(player => ({ id: player.id, name: player.displayName })), ...teams].filter(row => answers.has(row.id));
    return { title: definition.title.slice(0, 160), endedAt: session.endedAt.toISOString(), questions,
      rows: rows.map(row => ({ name: row.name, answers: questions.map((_, at) => answers.get(row.id)!.get(at) ?? null) })) };
  }, { timeout: 15_000 });
}
