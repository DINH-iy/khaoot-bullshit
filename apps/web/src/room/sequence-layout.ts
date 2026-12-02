import type { GameMusic } from '@party/contracts';
import { audioClipRange } from './audio-clip.js';

export type SequenceEntry = GameMusic['tracks'][number];
type Source = Pick<SequenceEntry, 'id' | 'clip' | 'gapBefore' | 'timelineStart'>;
export function sequenceLayout(tracks: readonly Source[], durations: Record<string, number>) {
  const ranges = tracks.map(track => audioClipRange(track.clip ?? { start: 0 }, durations[track.id] ?? 0));
  const lengths = ranges.map(range => Math.max(0, range.end - range.start));
  const gaps = tracks.map((track, i) => Math.max(track.gapBefore ?? 0, -Math.min(lengths[i]!, lengths[i-1] ?? 0)));
  let total = 0;
  let previousEnd = 0;
  const offsets = tracks.map((track, i) => {
    const at = track.timelineStart ?? previousEnd + gaps[i]!;
    previousEnd = at + lengths[i]!;
    total = Math.max(total, previousEnd);
    return at;
  });
  const entries = tracks.map((track, i) => {
    const at = offsets[i]!;
    let fadeIn = Math.max(0, -gaps[i]!);
    let fadeOut = Math.max(0, -(gaps[i+1] ?? 0));
    // Placed clips can appear anywhere in the edit list. Crossfade at intersecting boundaries.
    for (const [j, start] of offsets.entries()) {
      if (j === i || (track.timelineStart === undefined && tracks[j]!.timelineStart === undefined)) continue;
      const end = start + lengths[j]!;
      const ownEnd = at + lengths[i]!;
      if (start < at && end > at && end <= ownEnd) fadeIn = Math.max(fadeIn, end - at);
      if (at < start && ownEnd > start && ownEnd <= end) fadeOut = Math.max(fadeOut, ownEnd - start);
    }
    const clip = { ...track.clip, start: ranges[i]!.start, end: ranges[i]!.end,
      fadeIn: track.clip?.fadeIn ?? Math.min(120, fadeIn),
      fadeOut: track.clip?.fadeOut ?? Math.min(120, fadeOut) };
    return { at, length: lengths[i]!, clip, range: audioClipRange(clip, durations[track.id] ?? 0) };
  });
  return { entries, total };
}
