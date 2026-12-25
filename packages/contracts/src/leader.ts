/** Who stands first and what this scene gave them: points in thousandths, as the scores are kept. */
export interface LeaderRow { id: string; amountMilli: string | bigint }

const topOf = (rows: readonly { id: string; amount: bigint }[]): string[] => {
  const most = rows.reduce((best, row) => (row.amount > best ? row.amount : best), 0n);
  // Nobody leads a game in which nobody has points yet.
  return most > 0n ? rows.filter(row => row.amount === most).map(row => row.id) : [];
};

/** Everybody with the most points, or nobody while there are none. */
export const leadersNow = (totals: readonly LeaderRow[]): string[] => topOf(totals.map(row => ({ id: row.id, amount: BigInt(row.amountMilli) })));

/**
 * Whether somebody new leads since this scene: someone who was not in front before what it gave (`given`), or someone who
 * now leads alone after sharing it. The server passes over a leader step set to “when somebody new leads” with this, and the
 * screen picks its words with it, so the two always agree.
 */
export function newLeader(totals: readonly LeaderRow[], given: ReadonlyMap<string, string | bigint>): boolean {
  const now = leadersNow(totals);
  const before = topOf(totals.map(row => ({ id: row.id, amount: BigInt(row.amountMilli) - BigInt(given.get(row.id) ?? 0n) })));
  return now.some(id => !before.includes(id)) || (now.length === 1 && before.length > 1);
}
