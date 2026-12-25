import type { RoomSnapshot } from '@party/contracts';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Step = NonNullable<Stage['step']>;
const byAmount = <R extends { amountMilli: string }>(a: R, b: R) => { const d = BigInt(b.amountMilli) - BigInt(a.amountMilli); return d > 0n ? 1 : d < 0n ? -1 : 0; };

/** Who got it right, in the step's order: fastest first on a timed scene unless the author chose most points. */
export function rightOf(step: Step, stage: Pick<Stage, 'teams'>) {
  const order = step.right?.order ?? (step.timed ? 'fastest' : 'points');
  let right: NonNullable<Step['awards']> = (step.awards ?? []).filter(award => BigInt(award.amountMilli) > 0n);
  // A team round that gives its points to the teams: everyone in a team that scored got it right, with their team's points.
  if (!right.length && stage.teams && step.teamAwards?.length) {
    const scored = new Map(step.teamAwards.filter(award => BigInt(award.amountMilli) > 0n).map(award => [award.teamId, award.amountMilli]));
    right = stage.teams.teams.flatMap(team => team.teamId && scored.has(team.teamId) ? team.memberIds.map(playerId => ({ playerId, amountMilli: scored.get(team.teamId!)! })) : []).sort(byAmount);
  }
  if (order === 'fastest') right.sort((a, b) => (a.ms ?? Infinity) - (b.ms ?? Infinity) || byAmount(a, b));
  return { right, order, times: step.right?.times !== false && right.some(award => award.ms !== undefined) };
}
