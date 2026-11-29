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

export function updateAudioClip(audio: HTMLAudioElement, clip: SceneSongClip, level: number, loop: boolean): boolean {
  if (!Number.isFinite(audio.duration)) return false;
  const { start, end, fadeIn, fadeOut } = audioClipRange(clip, audio.duration);
  if (end <= start || (audio.currentTime >= end && !loop)) {
    audio.volume = 0;
    audio.pause();
    return true;
  }
  if (audio.currentTime < start || audio.currentTime >= end) audio.currentTime = start;
  const time = audio.currentTime;
  audio.volume = level * Math.max(0, Math.min(1, fadeIn > 0 ? (time - start) / fadeIn : 1, fadeOut > 0 ? (end - time) / fadeOut : 1));
  return false;
}
