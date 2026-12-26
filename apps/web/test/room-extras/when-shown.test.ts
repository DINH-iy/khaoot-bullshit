import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { whenShown } from '../../src/room-extras/when-shown.js';

// The owner (26 Dec 2026): never a sound while the screen it belongs to is still on its way.
describe('a sound that waits for its screen', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 16)); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('plays as soon as the screen is drawn, once', () => {
    const play = vi.fn(); whenShown(play, 4000, () => false);
    expect(play).not.toHaveBeenCalled(); vi.advanceTimersByTime(40); expect(play).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000); expect(play).toHaveBeenCalledTimes(1);
  });
  it('waits for a map or a picture that comes later, and at most as long as it may', () => {
    let coming = true; const late = vi.fn(); whenShown(late, 4000, () => coming); const never = vi.fn(); whenShown(never, 4000, () => true);
    vi.advanceTimersByTime(2000); expect(late).not.toHaveBeenCalled();
    coming = false; vi.advanceTimersByTime(150); expect(late).toHaveBeenCalledTimes(1); expect(never).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2500); expect(never).toHaveBeenCalledTimes(1);
  });
  it('stays silent when the room is already further', () => {
    const play = vi.fn(); const stop = whenShown(play, 4000, () => false); stop(); vi.advanceTimersByTime(5000); expect(play).not.toHaveBeenCalled();
  });
  it('plays in a tab that draws no frames', () => {
    vi.stubGlobal('requestAnimationFrame', () => 0); const play = vi.fn(); whenShown(play, 4000, () => false); vi.advanceTimersByTime(300); expect(play).toHaveBeenCalledTimes(1);
  });
});
