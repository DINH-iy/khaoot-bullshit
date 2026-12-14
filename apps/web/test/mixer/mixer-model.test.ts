import { describe, expect, it } from 'vitest';
import { SceneMusicSchema, type PublicMusic, type SceneMusic } from '@party/contracts';
import { addPoint, mixOf, movePoint, nearestStart, removePoint, sceneEntries, sceneMoments, sceneMusicFromPublic, splitClip, timingFrom, withMix, withSceneEntries, withSounds } from '../../src/mixer/mixer-model.js';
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
});
