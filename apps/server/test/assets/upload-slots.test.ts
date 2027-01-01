import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUploadSlots } from '../../src/assets/upload-slots.js';

describe('upload slots', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('lets the ones over the limit wait, in the order they came, instead of refusing them', async () => {
    const slots = createUploadSlots(2, { waiting: 10, waitMs: 30_000 });
    const first = await slots.take(); const second = await slots.take();
    const started: number[] = [];
    const third = slots.take().then(release => { started.push(3); return release; });
    const fourth = slots.take().then(release => { started.push(4); return release; });
    await Promise.resolve();
    expect(slots.state()).toEqual({ running: 2, waiting: 2 });
    first(); first(); // Given back twice by mistake: still one slot.
    const thirdRelease = await third;
    expect(started).toEqual([3]); expect(slots.state()).toEqual({ running: 2, waiting: 1 });
    second(); (await fourth)(); thirdRelease();
    expect(started).toEqual([3, 4]); expect(slots.state()).toEqual({ running: 0, waiting: 0 });
  });

  it('refuses only when the queue is full or the wait is too long', async () => {
    vi.useFakeTimers();
    const slots = createUploadSlots(1, { waiting: 1, waitMs: 1000 });
    const held = await slots.take();
    const waiting = slots.take();
    await expect(slots.take()).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    const outcome = expect(waiting).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    await vi.advanceTimersByTimeAsync(1000); await outcome;
    expect(slots.state()).toEqual({ running: 1, waiting: 0 });
    held(); expect(slots.state()).toEqual({ running: 0, waiting: 0 });
    (await slots.take())(); expect(slots.state()).toEqual({ running: 0, waiting: 0 });
  });
});
