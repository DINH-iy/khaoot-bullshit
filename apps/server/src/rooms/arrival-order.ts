/**
 * A room's buzzes in the order they came in (quiz board: the first buzz answers). Each buzz's sign-in is checked as soon
 * as it arrives, like any command, but the check takes longer for some than for others on a busy server: a buzz waits
 * for its turn (`ready`) and says when it is through (`done`), so a later one can no longer overtake an earlier one on its
 * way into the game (network.ts, room.command).
 */
export function createArrivalOrder() {
  const rooms = new Map<string, Promise<void>>();
  return (key: string) => {
    const before = rooms.get(key) ?? Promise.resolve();
    let done = () => {};
    const mine = new Promise<void>(resolve => { done = resolve; });
    const last = before.then(() => mine); rooms.set(key, last);
    void last.then(() => { if (rooms.get(key) === last) rooms.delete(key); });
    return { ready: before, done: () => done() };
  };
}
