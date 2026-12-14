import type { SceneSongClip } from '@party/contracts';

export function audioClipRange(clip: SceneSongClip, duration: number) {
  const start = Math.min(clip.start, duration);
  const end = Math.min(clip.end ?? duration, duration);
  const inLength = clip.fadeIn ?? 0;
  const outLength = clip.fadeOut ?? 0;
  const totalFade = inLength + outLength;
  const scale = totalFade > end - start ? Math.max(0, end - start) / totalFade : 1;
  return { start, end, fadeIn: inLength * scale, fadeOut: outLength * scale };
}

export function fadeProgress(progress: number, curve = 0) {
  return Math.max(0, Math.min(1, progress)) ** (2 ** (curve / 50));
}

type VolumePoint = NonNullable<SceneSongClip['envelope']>[number];
/** The gain of a line of volume points at `time` (each stretch curves by the point it starts from). */
export function envelopeGain(points: readonly VolumePoint[], time: number) {
  const right = points.findIndex(point => point.time >= time);
  if (right < 0) return points[points.length-1]!.gain;
  if (right === 0) return points[0]!.gain;
  const a = points[right-1]!, b = points[right]!;
  return a.gain + (b.gain - a.gain) * fadeProgress((time - a.time) / (b.time - a.time), a.curve);
}

export function audioClipGain(clip: SceneSongClip, duration: number, time: number) {
  if (clip.envelope?.length) return envelopeGain(clip.envelope, time);
  const { start, end, fadeIn, fadeOut } = audioClipRange(clip, duration);
  return Math.min(
    fadeIn > 0 ? fadeProgress((time - start) / fadeIn, clip.fadeInCurve) : 1,
    fadeOut > 0 ? 1 - fadeProgress((time - (end - fadeOut)) / fadeOut, clip.fadeOutCurve) : 1,
  );
}

export function backgroundMixLevel(level: number, sceneGain: number) {
  return 1 - (1 - level) * sceneGain;
}

export function loopSourceTime(time: number, start: number, end: number) {
  const length = end - start;
  return length > 0 ? start + ((time - start) % length + length) % length : start;
}

export function updateAudioClip(audio: HTMLAudioElement, clip: SceneSongClip, level: number, loop: boolean): boolean {
  if (!Number.isFinite(audio.duration)) return false;
  const { start, end } = audioClipRange(clip, audio.duration);
  if (end <= start || (audio.currentTime >= end && !loop)) {
    audio.volume = 0;
    audio.pause();
    return true;
  }
  if (audio.currentTime < start) audio.currentTime = start;
  if (audio.currentTime >= end) audio.currentTime = start + (audio.currentTime - end) % (end - start);
  audio.volume = level * audioClipGain(clip, audio.duration, audio.currentTime);
  return false;
}
