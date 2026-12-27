import type { QuizBoardPush, RoomSnapshot } from '@party/contracts';

/**
 * The buzzers opened, or somebody was first: the server tells every screen at that moment, before each has loaded the
 * room again, so nobody waits for the buzzer. The room itself takes over as soon as it is as new.
 */
export function withPush(state: RoomSnapshot | undefined, push: QuizBoardPush | null): RoomSnapshot | undefined {
  const stage = state?.view.stage; const board = stage?.quizBoard;
  if (!state || !push || !stage || !board?.question || stage.id !== push.stageRunId || push.revision <= state.view.revision || push.turn !== board.turn || board.phase === 'shown' || board.phase === 'choose') return state;
  const early = board.mine?.early && push.lockedUntil;
  const next = { ...board, phase: push.phase, question: { ...board.question, out: push.out, buzz: push.buzz, clock: push.clock, judged: push.judged },
    ...(board.mine ? { mine: { ...board.mine, ...(early ? { lockedUntil: push.lockedUntil! } : {}) } } : {}) };
  return { ...state, view: { ...state.view, stage: { ...stage, quizBoard: next } } };
}
