// Upper bounds of the buckets, in ms: fine enough for a readable median, fixed so memory never grows.
const BOUNDS = [1, 2, 3, 5, 7, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 2000, 5000, Infinity];
const MINUTE = 60_000; const SLOTS = 60;

/**
 * Counts over the last hour (Admin → Health: server answers, reconnects): one slot per minute, reused an hour
 * later. A value goes into a bucket, so the median is an estimate within its bucket.
 */
export class LastHour {
  private minutes = new Array<number>(SLOTS).fill(-1);
  private slots = Array.from({ length: SLOTS }, () => BOUNDS.map(() => 0));
  constructor(private clock: () => number = Date.now) {}

  add(value = 0): void {
    const minute = Math.floor(this.clock() / MINUTE); const index = minute % SLOTS; const slot = this.slots[index]!;
    if (this.minutes[index] !== minute) { this.minutes[index] = minute; slot.fill(0); }
    const bucket = BOUNDS.findIndex(bound => value <= bound); slot[bucket] = (slot[bucket] ?? 0) + 1;
  }

  /** Every bucket summed over the minutes of the last hour (this one included). */
  private totals(): number[] {
    const minute = Math.floor(this.clock() / MINUTE); const totals = BOUNDS.map(() => 0);
    this.slots.forEach((slot, index) => { if (this.minutes[index]! > minute - SLOTS) slot.forEach((count, bucket) => { totals[bucket]! += count; }); });
    return totals;
  }

  count(): number { return this.totals().reduce((sum, count) => sum + count, 0); }

  /** The middle value, read inside its bucket as if the values were spread evenly; null with nothing counted. */
  median(): number | null {
    const totals = this.totals(); const count = totals.reduce((sum, value) => sum + value, 0);
    if (!count) return null;
    let seen = 0;
    for (const [bucket, inBucket] of totals.entries()) {
      if (!inBucket || seen + inBucket < count / 2) { seen += inBucket; continue; }
      const low = bucket ? BOUNDS[bucket - 1]! : 0; const high = BOUNDS[bucket]!;
      return Number.isFinite(high) ? low + (high - low) * ((count / 2 - seen) / inBucket) : low;
    }
    return null;
  }
}
