import type { GameMusic } from '@party/contracts';
import { audioClipRange } from './audio-clip.js';

export type SequenceEntry = GameMusic['tracks'][number];
type Source = Pick<SequenceEntry, 'id' | 'clip' | 'gapBefore'>;
export function sequenceLayout(tracks: readonly Source[], durations: Record<string, number>) {
  const ranges = tracks.map(track => audioClipRange(track.clip ?? { start: 0 }, durations[track.id] ?? 0));
  const lengths = ranges.map(range => Math.max(0, range.end - range.start));
  const gaps = tracks.map((track, i) => Math.max(track.gapBefore ?? 0, -Math.min(lengths[i]!, lengths[i-1] ?? 0)));
  let total = 0;
  const entries = tracks.map((track, i) => {
    const at = total + gaps[i]!;
    total = at + lengths[i]!;
    const clip = { ...track.clip, start: ranges[i]!.start, end: ranges[i]!.end,
      fadeIn: track.clip?.fadeIn ?? Math.max(0, -gaps[i]!),
      fadeOut: track.clip?.fadeOut ?? Math.max(0, -(gaps[i+1] ?? 0)) };
    return { at, length: lengths[i]!, clip, range: audioClipRange(clip, durations[track.id] ?? 0) };
  });
  return { entries, total };
}
