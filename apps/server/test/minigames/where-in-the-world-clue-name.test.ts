import { newGameTheme, type GeoSettings } from '@party/contracts';
import { describe, expect, it } from 'vitest';
import { askedAreaName, packFile } from '../../src/geo/packs.js';
import { minigameTryout } from '../../src/hosting/minigame-tryout.js';
import { clueName } from '../../src/minigames/where-in-the-world/play-view.js';

const queenstown: GeoSettings = { answer: { kind: 'spot', at: { lat: -45.03, lon: 168.66 }, name: 'Queenstown' } };
const plain = { prompt: 'Where in the world?!', several: false, picture: false, photo: false };
const asked = (settings: GeoSettings, more: Partial<typeof plain> = {}) => clueName(settings, { ...plain, ...more })?.name ?? null;

describe('the place asked by its name', () => {
  it('is named when the round has nothing else to go on', () => {
    expect(asked(queenstown)).toBe('Queenstown');
    expect(asked(queenstown, { prompt: '' })).toBe('Queenstown');
  });
  it('is never given away: a picture, a photo, the street or the maker’s own question is the clue', () => {
    expect(asked(queenstown, { picture: true })).toBeNull();
    expect(asked(queenstown, { photo: true })).toBeNull();
    expect(asked(queenstown, { prompt: 'Where did we go bungee jumping?' })).toBeNull();
    expect(asked({ ...queenstown, shown: { street: { google: true, heading: 0 } } } as unknown as GeoSettings)).toBeNull();
    for (const play of ['flag', 'shape', 'border', 'hot-cold'] as const) expect(asked({ ...queenstown, play })).toBeNull();
  });
});

describe('Paint it asks for an area as a language says it', () => {
  it('has the article for every area that takes one', () => {
    const taking = packFile('areas').places.filter(place => place.asked?.en?.startsWith('the ')); expect(taking.length).toBeGreaterThan(80);
    for (const place of taking) { const { name, names } = askedAreaName({ name: place.names.en }); expect(name).toMatch(/^the /);
      for (const language of ['nl', 'de'] as const) expect(names?.[language], `${name} ${language}`).toBeTruthy(); }
    expect(askedAreaName({ name: 'Sahara' })).toMatchObject({ name: 'the Sahara', names: { nl: 'de Sahara', de: 'die Sahara' } });
  });
  it('leaves an area of the maker’s own as it is', () => { expect(askedAreaName({ name: 'Our street' })).toEqual({ name: 'Our street' }); });
});

describe('Minigame tryout', () => {
  it('has the look a new game starts with, and asks its map place by name', () => {
    expect(minigameTryout.presentation?.theme).toEqual(newGameTheme());
    const stage = minigameTryout.nodes.find(node => node.key === 'where-in-the-world')!.stages[0] as unknown as { prompt: string; settings: GeoSettings };
    expect(asked(stage.settings, { prompt: stage.prompt })).toBe('Queenstown');
  });
});
