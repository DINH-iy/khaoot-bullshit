import { describe, expect, it } from 'vitest';
import { SceneMusicSchema, type PublicMusic, type SceneMusic } from '@party/contracts';
import { addPoint, gameMomentCues, mixOf, momentCues, movePoint, nearestStart, removePoint, sceneEntries, sceneMoments, sceneMusicFromPublic, splitClip, timingFrom, withMix, withSceneEntries, withSounds } from '../../src/mixer/mixer-model.js';
import { envelopeGain } from '../../src/room/audio-clip.js';

const song = { id: '1c6f3f6e-9d2a-4f3c-8a1e-2c4d6e8f0a1b', kind: 'audio' as const };
const valid = (music: SceneMusic) => expect(SceneMusicSchema.safeParse(music).success).toBe(true);

describe('the mixer model', () => {
  it('places the moments from the scene timer, and the scene song snaps to the nearest start moment', () => {
    const moments = sceneMoments(3, 20);
    expect(moments).toMatchObject({ scene: 0, question: 3, closed: 23 });
    expect(moments.reveal).toBeGreaterThan(moments.closed);
    expect(nearestStart(moments, 2)).toBe('question');
    expect(nearestStart(moments, moments.reveal + 1)).toBe('reveal');
    expect(timingFrom('reveal', 'closed')).toEqual({ start: 'reveal', end: 'next' });
  });

  it('writes one scene clip back as the song with its excerpt, two as a sequence, none as the playlist playing on', () => {
    const music: SceneMusic = { mode: 'play', track: song, mix: { background: 30, scene: 80 }, clip: { start: 10, end: 40 } };
    const [left, right] = splitClip(sceneEntries(music)[0]!, 25, 10, 40)!;
    const split = withSceneEntries(music as Extract<SceneMusic, { mode: 'play' }>, [left, { ...right, gapBefore: 0 }]);
    valid(split);
    expect(split).toMatchObject({ mode: 'play', sequence: [{ clip: { start: 10, end: 25 } }, { clip: { start: 25, end: 40 } }] });
    expect(split).not.toHaveProperty('clip');
    const one = withSceneEntries(split as Extract<SceneMusic, { mode: 'play' }>, [left]);
    valid(one);
    expect(one).toEqual({ mode: 'play', track: song, mix: { background: 30, scene: 80 }, clip: { start: 10, end: 25, fadeOut: 0 } });
    expect(withSceneEntries(music as Extract<SceneMusic, { mode: 'play' }>, [])).toEqual({ mode: 'keep', mix: { background: 30, scene: 80 } });
  });

  it('keeps mutes and the background volume line in the mix; silence given a mix becomes a muted, quieter playlist', () => {
    const envelope = [{ time: 0, gain: 1 }, { time: 10, gain: .3 }];
    const keep = withMix({ mode: 'keep' }, { ...mixOf({ mode: 'keep' }), sceneMuted: true, backgroundEnvelope: envelope });
    valid(keep);
    expect(keep).toEqual({ mode: 'keep', mix: { background: 100, scene: 100, sceneMuted: true, backgroundEnvelope: envelope } });
    const stop: SceneMusic = { mode: 'stop' };
    expect(mixOf(stop).backgroundMuted).toBe(true);
    const quiet = withMix(stop, { ...mixOf(stop), background: 40 });
    valid(quiet);
    expect(quiet).toEqual({ mode: 'quiet', mix: { background: 40, scene: 100, backgroundMuted: true } });
  });

  it('adds sound tracks and takes the last one away again', () => {
    const sounds = [{ name: 'Drumroll', volume: 60, clips: [{ ...song, at: 12 }] }];
    const withDrum = withSounds({ mode: 'quiet' }, sounds);
    valid(withDrum);
    expect(withSounds(withDrum, [])).toEqual({ mode: 'quiet' });
  });

  it('volume points stay in time order and inside the clip', () => {
    const points = addPoint(undefined, 5, 0, 10, 1);
    expect(points.map(point => point.time)).toEqual([0, 5, 10]);
    const moved = movePoint(points, 1, 20, .25, 0, 10);
    expect(moved[1]).toEqual({ time: 9.99, gain: .25 });
    expect(envelopeGain(moved, 10)).toBe(1);
    expect(removePoint([points[0]!], 0)).toBeUndefined();
  });

  it('reads the room\'s scene music back in the shape the game saves', () => {
    const audio = (id: string) => ({ id, url: `/api/media/${id}`, title: 'Song', credit: null });
    const scene: PublicMusic['scene'] = { mode: 'play', track: audio(song.id), mix: { background: 20, scene: 90 }, timing: { start: 'question', end: 'reveal' },
      sounds: [{ name: 'Applause', volume: 70, muted: true, clips: [{ ...audio(song.id), at: 30 }] }], roomMix: true };
    const music = sceneMusicFromPublic(scene);
    valid(music);
    expect(music).toEqual({ mode: 'play', track: song, mix: { background: 20, scene: 90 }, timing: { start: 'question', end: 'reveal' },
      sounds: [{ name: 'Applause', volume: 70, muted: true, clips: [{ ...song, at: 30 }] }] });
  });
  it('keeps each clip\'s sound set: the one song, a clip of a sequence, a sound clip, and through the host\'s mixer', () => {
    const music: SceneMusic = { mode: 'play', track: song, folder: 'Themes' };
    expect(sceneEntries(music)).toEqual([{ ...song, folder: 'Themes' }]);
    const [left, right] = splitClip(sceneEntries(music)[0]!, 20, 0, 40)!;
    const split = withSceneEntries(music as Extract<SceneMusic, { mode: 'play' }>, [left, { ...right, folder: undefined }]);
    valid(split);
    expect(split).not.toHaveProperty('folder');
    expect(split).toMatchObject({ sequence: [{ folder: 'Themes' }, {}] });
    expect((split as { sequence: object[] }).sequence[1]).not.toHaveProperty('folder');
    expect(withSceneEntries(split as Extract<SceneMusic, { mode: 'play' }>, [left])).toMatchObject({ folder: 'Themes' });
    const audio = (id: string) => ({ id, url: `/api/media/${id}`, title: 'Song', credit: null });
    const back = sceneMusicFromPublic({ mode: 'play', track: audio(song.id), folder: 'Themes', sequence: [{ ...audio(song.id), folder: 'Themes' }],
      sounds: [{ name: 'Hits', volume: 60, clips: [{ ...audio(song.id), at: 2, folder: 'Stings' }] }] });
    valid(back);
    expect(back).toMatchObject({ folder: 'Themes', sequence: [{ folder: 'Themes' }], sounds: [{ clips: [{ folder: 'Stings' }] }] });
  });

  it('lays the moment sounds out as a track: the scene\'s own over the game\'s, silent moments left out, ticks only with a timer', () => {
    const timed = sceneMoments(3, 20);
    const cues = momentCues({ open: 'drumroll', end: 'default', reveal: 'off' }, { end: 'ding', tick: 'percussion' }, timed);
    expect(cues.map(cue => [cue.cue, cue.at, cue.choice, cue.own])).toEqual([['open', 0, 'drumroll', true], ['tick', 18, 'percussion', false], ['end', 23, 'ding', false]]);
    expect(cues[1]!.times).toEqual([18, 19, 20, 21, 22]);
    // A sound of its own for the countdown (owner, 15 Dec 2026): once, over the last three seconds.
    const own = momentCues({ tick: 'sad-trombone' }, { tick: 'percussion' }, timed).find(cue => cue.cue === 'tick')!;
    expect([own.at, own.length, own.times, own.own]).toEqual([20, 3, [20], true]);
    // No timer: no countdown; the start is silent unless chosen, the others play the standard sound.
    expect(momentCues(undefined, undefined, sceneMoments(0, null)).map(cue => cue.cue)).toEqual(['end', 'reveal']);
    // The older reveal setting counts where the game sets no reveal sound.
    expect(gameMomentCues(undefined, 'off')).toEqual({ reveal: 'off' });
    expect(gameMomentCues({ reveal: 'applause' }, 'off')).toEqual({ reveal: 'applause' });
    expect(gameMomentCues(undefined, 'soft')).toEqual({});
  });
});
