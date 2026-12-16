import { describe, expect, it } from 'vitest';
import { finaleSceneMusic, musicView, runPick } from '../../src/game/views.js';

const a = '1c6f3f6e-9d2a-4f3c-8a1e-2c4d6e8f0a1b'; const b = '2d7f3f6e-9d2a-4f3c-8a1e-2c4d6e8f0a1b'; const own = '3e8f3f6e-9d2a-4f3c-8a1e-2c4d6e8f0a1b';
const audio = (id: string) => ({ id, kind: 'audio' as const });
const playlist = { music: { tracks: [audio(a), audio(b)] } };
// What the library knows: titles and credits (a song that was removed is simply not here).
const library = new Map([[a, { title: 'Hotrock', credit: '“Hotrock” Kevin MacLeod (incompetech.com), CC BY 4.0' }], [b, { title: 'Loop 3', credit: null }], [own, { title: 'The Question Is', credit: 'Sascha Ende' }]]);
const song = (id: string) => ({ id, url: `/api/media/${id}`, title: library.get(id)!.title, credit: library.get(id)!.credit });

describe('the music a room plays', () => {
  it('is nothing at all for a game without music', () => {
    expect(musicView({}, null, library)).toBeNull();
    expect(musicView({}, { music: { mode: 'quiet' } }, library)).toBeNull();
  });
  it('is the playlist, with titles and credits, in the lobby and in scenes that keep it', () => {
    expect(musicView(playlist, null, library)).toEqual({ playlist: [song(a), song(b)], scene: { mode: 'keep', track: null }, duck: false });
    // The author's shuffle and fade choices travel with the playlist to the screen that plays it.
    expect(musicView({ music: { ...playlist.music!, shuffle: true, fade: true } }, null, library)).toMatchObject({ shuffle: true, fade: true });
    const clip = { start: 3, end: 10, fadeIn: 1 };
    expect(musicView({ music: { tracks: [{ ...audio(a), clip }] } }, null, library)?.playlist).toEqual([{ ...song(a), clip }]);
    expect(musicView(playlist, {}, library)?.scene).toEqual({ mode: 'keep', track: null });
  });
  it('follows the scene: its own song (even without a playlist), quieter, or silence', () => {
    expect(musicView({}, { music: { mode: 'play', track: { id: own, kind: 'audio' } } }, library)).toEqual({ playlist: [], scene: { mode: 'play', track: song(own) }, duck: false });
    expect(musicView(playlist, { music: { mode: 'quiet' } }, library)?.scene.mode).toBe('quiet');
    expect(musicView(playlist, { music: { mode: 'stop' } }, library)?.scene.mode).toBe('stop');
  });
  it('on the end screen does what the end screen says: keeps playing, quieter, paused or its own song (owner, 16 Dec 2026)', () => {
    expect(finaleSceneMusic(undefined)).toBeUndefined();
    expect(musicView(playlist, { music: finaleSceneMusic('quiet')! }, library)?.scene.mode).toBe('quiet');
    expect(musicView(playlist, { music: finaleSceneMusic('stop')! }, library)?.scene.mode).toBe('stop');
    expect(musicView(playlist, { music: finaleSceneMusic(audio(own))! }, library)?.scene).toEqual({ mode: 'play', track: song(own) });
  });
  it('carries a scene’s own moment sounds and the sound sets they pick from, even without any music', () => {
    const folders = { Drumrolls: [song(a), song(b)] };
    const view = musicView({}, { music: { mode: 'keep', cues: { open: { kind: 'folder', folder: 'Drumrolls' }, reveal: 'applause' } } }, library, folders);
    expect(view?.scene.cues).toEqual({ open: { kind: 'folder', folder: 'Drumrolls' }, reveal: 'applause' });
    expect(view?.folders).toEqual(folders);
    // Game-wide cues alone (the room's) still send the sets they use.
    expect(musicView({}, null, library, folders)?.folders).toEqual(folders);
  });
  it('plays one song of a folder for a scene that asks for one, the same on every screen for that run', () => {
    const folders = { Themes: [song(a), song(b), song(own)] };
    const scene = { music: { mode: 'play' as const, track: audio(own), folder: 'Themes' } };
    const run = 'f0e1d2c3-0000-4000-8000-000000000001';
    const first = musicView({}, scene, library, folders, run)?.scene.track;
    expect(first).toEqual(folders.Themes[runPick(run, 3)]);
    expect(musicView({}, scene, library, folders, run)?.scene.track).toEqual(first);
    // An empty or unknown folder falls back to the scene's own song.
    expect(musicView({}, scene, library, {}, run)?.scene.track).toEqual(song(own));
  });
  it('plays a sound set wherever a song or sound is placed: a playlist entry once per room, a sound clip and a song clip per run', () => {
    const folders = { Stings: [song(a), song(b), song(own)] };
    const room = 'a0e1d2c3-0000-4000-8000-000000000002'; const run = 'f0e1d2c3-0000-4000-8000-000000000003';
    const view = musicView({ music: { tracks: [{ ...audio(a), folder: 'Stings' }, audio(b)] } },
      { music: { mode: 'play', track: audio(a), sequence: [audio(a), { ...audio(b), folder: 'Stings' }],
        sounds: [{ name: 'Hits', volume: 80, clips: [{ ...audio(own), at: 2, folder: 'Stings' }] }] } }, library, folders, run, room);
    expect(view?.playlist[0]).toEqual({ ...folders.Stings[runPick(`${room}:playlist:0`, 3)], folder: 'Stings' });
    expect(view?.playlist[1]).toEqual(song(b));
    expect(view?.scene.sequence?.[1]).toMatchObject({ ...folders.Stings[runPick(`${run}:sequence:1`, 3)], folder: 'Stings' });
    expect(view?.scene.sounds?.[0]?.clips[0]).toEqual({ ...folders.Stings[runPick(`${run}:sound:Hits:0`, 3)], folder: 'Stings', at: 2 });
    // The playlist's pick holds for the room, whichever scene is on.
    expect(musicView({ music: { tracks: [{ ...audio(a), folder: 'Stings' }] } }, null, library, folders, 'another-run', room)?.playlist[0]).toEqual(view?.playlist[0]);
    // An empty set plays the clip's own song (the set stays on it, for the host's mixer).
    expect(musicView({ music: { tracks: [{ ...audio(a), folder: 'Stings' }] } }, null, library, {}, run, room)?.playlist[0]).toEqual({ ...song(a), folder: 'Stings' });
  });
  it('leaves out songs no longer in the library, and keeps the playlist when a scene’s own song is gone', () => {
    const without = new Map([...library].filter(([id]) => id !== a && id !== own));
    expect(musicView(playlist, null, without)?.playlist).toEqual([song(b)]);
    expect(musicView(playlist, { music: { mode: 'play', track: { id: own, kind: 'audio' } } }, without)?.scene).toEqual({ mode: 'keep', track: null });
    expect(musicView({ music: { tracks: [audio(a)] } }, null, new Map())).toBeNull();
  });
  it('plays quieter under a scene’s own video or song, not under a picture', () => {
    expect(musicView(playlist, { media: { id: own, kind: 'audio' } }, library)?.duck).toBe(true);
    expect(musicView(playlist, { media: { id: own, kind: 'video' } }, library)?.duck).toBe(true);
    expect(musicView(playlist, { media: { id: own, kind: 'image' } }, library)?.duck).toBe(false);
  });
});
