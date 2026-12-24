import { describe, expect, it } from 'vitest';
import { PACK_AREAS, PACK_LEVELS } from '@party/contracts';
import { packCandidates, packFile } from '../../src/geo/packs.js';
import { COUNTED_PACKS, countFor } from '../../../web/src/minigames/where-in-the-world/pack-counts.js';

// The Places window's numbers (page 55) come from a small table the pack script writes. They must say exactly what a
// draw can take: when the packs are built again without the table, this fails (npm run geo:packs -- --counts).
describe('pack counts for the Places window', () => {
  it('has the eight packs the window offers', () => {
    expect(COUNTED_PACKS).toEqual(['world-cities', 'capitals', 'landmarks', 'islands', 'netherlands', 'mountains', 'countries', 'stadiums']);
  });
  it('gives the same number as the draw for every pack, level and part of the world', () => {
    for (const pack of COUNTED_PACKS) for (const level of PACK_LEVELS) for (const area of PACK_AREAS) {
      expect(countFor(pack, area === 'world' ? undefined : area, level), `${pack} ${level} ${area}`).toBe(packCandidates(pack, area === 'world' ? undefined : area, level).length);
    }
  });
  it('gives the same number as the draw for every country of every pack', () => {
    for (const pack of COUNTED_PACKS) {
      const countries = new Set(packFile(pack).places.map(place => place.country));
      for (const country of countries) for (const level of PACK_LEVELS) expect(countFor(pack, { country }, level), `${pack} ${country} ${level}`).toBe(packCandidates(pack, { country }, level).length);
    }
  });
  it('says 0 for a country a pack has no places in', () => {
    expect(countFor('netherlands', { country: 'JPN' }, 'mixed')).toBe(0);
    expect(packCandidates('netherlands', { country: 'JPN' }, 'mixed')).toHaveLength(0);
  });
});
