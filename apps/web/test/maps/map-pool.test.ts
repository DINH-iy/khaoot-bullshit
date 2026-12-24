import { describe, expect, it, vi } from 'vitest';
import { giveBack, takeMap, type PooledMap } from '../../src/maps/map-pool.js';

// A page keeps one detailed map to use again (making one froze the test bench for up to 2 s); never more than one.
const fakeMap = (lost = false) => {
  const remove = vi.fn(); const detach = vi.fn();
  const entry = { map: { remove }, element: { remove: detach }, lost, styled: true, detail: 'idle', language: 'en' } as unknown as PooledMap;
  return { entry, remove, detach };
};

describe('the page’s spare map', () => {
  it('gives back the map that left the screen, taken off the page, and only once', () => {
    const first = fakeMap();
    giveBack(first.entry);
    expect(first.detach).toHaveBeenCalled(); expect(first.remove).not.toHaveBeenCalled();
    expect(takeMap()).toBe(first.entry);
    expect(takeMap()).toBeNull();
  });
  it('keeps one spare: a second map given back is removed', () => {
    const first = fakeMap(); const second = fakeMap();
    giveBack(first.entry); giveBack(second.entry);
    expect(second.remove).toHaveBeenCalled();
    expect(takeMap()).toBe(first.entry);
  });
  it('never hands out a map whose WebGL context was lost', () => {
    const broken = fakeMap(true);
    giveBack(broken.entry);
    expect(broken.remove).toHaveBeenCalled();
    expect(takeMap()).toBeNull();
    const later = fakeMap(); giveBack(later.entry); later.entry.lost = true;
    expect(takeMap()).toBeNull(); expect(later.remove).toHaveBeenCalled();
  });
});
