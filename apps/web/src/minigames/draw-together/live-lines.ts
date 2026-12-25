import { useSyncExternalStore } from 'react';
import { clipStroke, DRAW_FRAMES_MAX, StrokeSchema, type PaperPart, type Stroke, type TogetherStroke } from '@party/contracts';

/** A line on the paper: its pieces inside the part (a line that left the part and came back is one line, so Undo takes it whole). */
export type Line = Stroke[];
export interface PartKey { stageRunId: string; turn: number; paper: number; part: number }
const Pieces = StrokeSchema.array().max(200);
const id = (key: PartKey) => `${key.stageRunId}:${key.turn}:${key.paper}:${key.part}`;
const whole = (value: unknown, most: number): value is number => Number.isInteger(value) && Number(value) >= 0 && Number(value) <= most;

/**
 * The lines of Draw together while they are being drawn: this phone's own parts and what the server passes on of the
 * team's. Kept outside React state, so the paper redraws on its own (at most once a frame), and so a pause or a lost
 * connection never loses what someone drew.
 */
export function createTogetherLines() {
  const parts = new Map<string, Line[][]>(); const listeners = new Set<() => void>(); let version = 0; let frame: number | null = null;
  const notify = () => { if (frame !== null) return; frame = requestAnimationFrame(() => { frame = null; version++; for (const listener of listeners) listener(); }); };
  const put = (key: string, pictures: Line[][]) => { parts.set(key, pictures); if (parts.size > 400) parts.delete(parts.keys().next().value!); notify(); };
  return {
    /** A teammate's line as it grows; `count` lines are left in that picture (fewer after an undo). */
    apply(input: unknown) {
      const message = input as (Partial<PartKey> & { frame?: unknown; strokeId?: unknown; strokes?: unknown; count?: unknown }) | null;
      if (!message || typeof message.stageRunId !== 'string' || !whole(message.turn, 99) || !whole(message.paper, 255) || !whole(message.part, 255) || !whole(message.frame, DRAW_FRAMES_MAX - 1)
        || !whole(message.strokeId, 599) || !whole(message.count, 600)) return;
      const pieces = Pieces.safeParse(message.strokes); if (!pieces.success) return;
      const key = id(message as PartKey); const pictures = [...parts.get(key) ?? []]; const lines = (pictures[message.frame] ?? []).slice(0, message.count);
      while (lines.length < Math.min(message.strokeId, message.count)) lines.push([]);
      if (message.strokeId < message.count) lines[message.strokeId] = pieces.data;
      while (pictures.length < message.frame) pictures.push([]);
      pictures[message.frame] = lines; put(key, pictures);
    },
    /** The whole paper again, after a lost connection. This phone's own part is only filled when it has nothing itself. */
    restore(stageRunId: string, lines: readonly unknown[], own: (key: PartKey) => boolean) {
      const mine = new Set<string>();
      for (const line of lines) { const key = { ...(line as Omit<PartKey, 'stageRunId'>), stageRunId }; if (own(key) && parts.get(id(key))?.some(picture => picture.length)) mine.add(id(key)); }
      for (const line of lines) { const key = { ...(line as Omit<PartKey, 'stageRunId'>), stageRunId }; if (!mine.has(id(key))) this.apply(key); }
    },
    pictures: (key: PartKey): Line[][] => parts.get(id(key)) ?? [],
    set: (key: PartKey, pictures: Line[][]) => put(id(key), pictures),
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    version: () => version,
  };
}
export type TogetherLines = ReturnType<typeof createTogetherLines>;
/** Redraws the caller whenever a line arrives. */
export const useTogetherLines = (store: TogetherLines) => useSyncExternalStore(store.subscribe, store.version);

/** What a phone needs of the room's connection for this game. */
export interface TogetherLive { lines: TogetherLines; send: (stroke: TogetherStroke) => void; sync: (stageRunId: string) => Promise<unknown[] | null>; connected: boolean }
export const lineOf = (stroke: Stroke, part: PaperPart): Line => clipStroke(stroke, part);
export const strokesOf = (lines: readonly Line[]): Stroke[] => lines.flat();
