import type { CompassWord } from '@party/contracts';

/** Which way? (page 44): the text keys of the eight compass points, for the phone's readout and the reveal's tags. */
export const COMPASS_KEYS: Record<CompassWord, 'dirNorth' | 'dirNortheast' | 'dirEast' | 'dirSoutheast' | 'dirSouth' | 'dirSouthwest' | 'dirWest' | 'dirNorthwest'> = {
  north: 'dirNorth', northeast: 'dirNortheast', east: 'dirEast', southeast: 'dirSoutheast', south: 'dirSouth', southwest: 'dirSouthwest', west: 'dirWest', northwest: 'dirNorthwest',
};
