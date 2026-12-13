/** One heartbeat: when it left (this device's clock), how long the round trip took, and the server's time in the reply. */
export interface ClockSample { sentAt: number; roundTripMs: number; serverTime: number }

/**
 * Server time minus this device's time, from recent heartbeats. The server read its clock about halfway through
 * the round trip, and the quickest trip says the most (the least waiting on the way). A snapshot's own server time
 * leaves out the time it took to arrive, so a phone using it runs late, and an answer it sends when its clock says
 * time is up can miss the server's grace period.
 */
export function estimateClockOffset(samples: readonly ClockSample[]): number | null {
  let best: ClockSample | undefined;
  for (const sample of samples) if (!best || sample.roundTripMs < best.roundTripMs) best = sample;
  return best ? Math.round(best.serverTime - (best.sentAt + best.roundTripMs / 2)) : null;
}
