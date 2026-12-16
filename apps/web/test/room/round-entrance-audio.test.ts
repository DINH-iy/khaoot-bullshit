import { describe, expect, it } from 'vitest';
import { envelopeGain } from '../../src/room/audio-clip.js';
import { entranceGraphic, entranceMix } from '../../src/room/round-entrance-audio.js';

const playlistAt = (graphic: Parameters<typeof entranceMix>[0], seconds: number) => envelopeGain(entranceMix(graphic).backgroundEnvelope!, seconds);

describe('the playlist under a round graphic’s entrance', () => {
  it('fades out under an entrance that plays a song, for as long as the round lasts', () => {
    expect(playlistAt('swamp', 0)).toBe(1);
    expect(playlistAt('swamp', 1)).toBe(0);
    expect(playlistAt('swamp', 60)).toBe(0);
  });

  it('plays at a quarter under sound effects, then comes back', () => {
    for (const graphic of ['beams', 'spotlight', 'neon', 'premiere', 'panels', 'horizon', 'orbit', 'romania'] as const) {
      expect(playlistAt(graphic, 2)).toBe(.25);
      expect(playlistAt(graphic, 30)).toBe(1);
    }
  });

  it('keeps the playlist and the scene song at full volume otherwise', () => {
    expect(entranceMix('slam')).toMatchObject({ background: 100, scene: 100 });
  });

  it('only counts a scene shown in a round graphic', () => {
    expect(entranceGraphic({ roundIntro: {} })).toBe('beams');
    expect(entranceGraphic({ roundIntro: { graphic: 'swamp' } })).toBe('swamp');
    expect(entranceGraphic({ roundIntro: { style: 'own', graphic: 'swamp' } })).toBeNull();
    expect(entranceGraphic({})).toBeNull();
  });
});
