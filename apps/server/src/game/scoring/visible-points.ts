import type { Prisma } from '../../generated/prisma/client.js';

/**
 * The points everybody may see in a total: corrections by the host, revealed scenes, and a quiz board from its first
 * question on, because its scores are part of playing it (its run says `quizBoard.live`).
 */
export const visiblePoints = { OR: [
  { stageRunId: null },
  { stage: { revealedAt: { not: null } } },
  { stage: { presentation: { path: ['quizBoard', 'live'], equals: true } } },
] } satisfies Prisma.ScoreEntryWhereInput;
