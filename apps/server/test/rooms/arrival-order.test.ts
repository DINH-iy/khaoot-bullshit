import { describe, expect, it } from 'vitest';
import { createArrivalOrder } from '../../src/rooms/arrival-order.js';

// Buzzes go into the game in the order they came in, however long each one's sign-in check took (rooms/arrival-order.ts).
describe('buzzes in the order they came in', () => {
  it('lets a buzz in only once every earlier one of its room is through, and other rooms never wait', async () => {
    const turn = createArrivalOrder(); const order: string[] = [];
    const first = turn('room'); const second = turn('room'); const elsewhere = turn('other');
    // The second buzz's check is done first: it still waits for the first.
    const going = second.ready.then(() => { order.push('second'); second.done(); });
    await elsewhere.ready; order.push('elsewhere'); elsewhere.done();
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(order).toEqual(['elsewhere']);
    await first.ready; order.push('first'); first.done();
    await going;
    expect(order).toEqual(['elsewhere', 'first', 'second']);
    // A buzz that failed (its done called) frees the next one too.
    const failed = turn('room'); const next = turn('room'); failed.done();
    await expect(Promise.race([next.ready.then(() => 'in'), new Promise(resolve => setTimeout(() => resolve('stuck'), 50))])).resolves.toBe('in');
  });
});
