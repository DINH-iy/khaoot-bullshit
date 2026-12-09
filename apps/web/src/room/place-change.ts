/** Where a player stands now and stood before this round's points (1 = first; ties share the better place). */
export function placeChange(standings: readonly { playerId: string; amountMilli: string }[], awards: readonly { playerId: string; amountMilli: string }[], playerIds: readonly string[], self: string) {
  const now = new Map(playerIds.map(id => [id, 0n])); for (const row of standings) now.set(row.playerId, BigInt(row.amountMilli));
  const before = new Map(now); for (const award of awards) before.set(award.playerId, (before.get(award.playerId) ?? 0n) - BigInt(award.amountMilli));
  const place = (totals: Map<string, bigint>) => { const mine = totals.get(self) ?? 0n; return 1 + [...totals.values()].filter(total => total > mine).length; };
  const mine = now.get(self) ?? 0n;
  // The nearest player ahead: who to catch, and by how much.
  const ahead = [...now].filter(([, total]) => total > mine).sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)[0];
  return { place: place(now), moved: place(before) - place(now), total: mine, ahead: ahead ? { playerId: ahead[0], by: ahead[1] - mine } : null };
}
