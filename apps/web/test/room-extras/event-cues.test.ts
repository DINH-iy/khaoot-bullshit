import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cuePlaying, playEventCue } from '../../src/room-extras/sounds.js';

// The owner (26 Dec 2026): what follows a moment's sound comes when that sound has finished.
describe('a moment sound tells when it is over', () => {
  type Listener = () => void; let files: { events: Record<string, Listener[]>; fire: (name: string) => void }[] = []; let blocked = false;
  beforeEach(() => {
    vi.useFakeTimers(); files = []; blocked = false;
    vi.stubGlobal('Audio', class {
      events: Record<string, Listener[]> = {}; currentTime = 0;
      constructor() { files.push(this); }
      addEventListener(name: string, run: Listener) { (this.events[name] ??= []).push(run); }
      fire(name: string) { for (const run of this.events[name] ?? []) run(); }
      play() { return blocked ? Promise.reject(new Error('blocked')) : Promise.resolve(); }
      pause() { this.fire('pause'); }
    });
  });
  afterEach(() => { vi.runAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });
  const own = { kind: 'media', id: '5a1f0c1e-0000-4000-8000-000000000001', label: 'Own' } as const;

  it('waits for the whole file of the maker, however long it is', () => {
    const over = vi.fn(); playEventCue('finale', own, undefined, over); files[0]!.fire('playing');
    vi.advanceTimersByTime(9000); expect(over).not.toHaveBeenCalled(); expect(cuePlaying()).toBe(true);
    files[0]!.fire('ended'); expect(over).toHaveBeenCalledTimes(1); expect(cuePlaying()).toBe(false);
    vi.runAllTimers(); expect(over).toHaveBeenCalledTimes(1); expect(cuePlaying()).toBe(false);
  });
  it('goes on when a file is blocked or never starts', async () => {
    blocked = true; const refused = vi.fn(); playEventCue('reveal', own, undefined, refused); await vi.advanceTimersByTimeAsync(1); expect(refused).toHaveBeenCalledTimes(1);
    blocked = false; const lost = vi.fn(); playEventCue('reveal', own, undefined, lost); await vi.advanceTimersByTimeAsync(17_000); expect(lost).toHaveBeenCalledTimes(1);
  });
  it('is over at once when nothing plays: off, or a folder that is empty', () => {
    for (const choice of ['off', { kind: 'folder', folder: 'Empty' }] as const) { const over = vi.fn(); playEventCue('reveal', choice, {}, over); vi.advanceTimersByTime(1); expect(over).toHaveBeenCalledTimes(1); }
    expect(cuePlaying()).toBe(false);
  });
});
