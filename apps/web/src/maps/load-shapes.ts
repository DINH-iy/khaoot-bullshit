import { useEffect, useState } from 'react';
import { borderPair, type BorderPair, type CountryShapesFile } from '@party/contracts';
import shapesUrl from '@party/contracts/data/countries.topo.json?url';
import { mapShapes, type MapShapes } from './countries.js';
import { countedFetch, withRetries } from './map-files.js';

// The shapes come with the app (a hashed file from our own origin, cached by the browser): one download for every
// map on this device, about 110 kB gzipped. Decoded once.
let loaded: Promise<{ hi: MapShapes; lo: MapShapes }> | null = null;
let file: CountryShapesFile | null = null;

export function loadMapShapes(): Promise<{ hi: MapShapes; lo: MapShapes }> {
  loaded ??= withRetries(async () => await (await countedFetch(shapesUrl, 'shapes')).json() as CountryShapesFile)
    .then(read => { file = read; return { hi: mapShapes(read, 'hi'), lo: mapShapes(read, 'lo') }; })
    .catch(error => { loaded = null; throw error; });
  return loaded;
}

/** The border between two countries (Draw the border), from the same shapes the map draws; null while loading. */
export function useBorder(codes: readonly [string, string] | undefined): BorderPair | null {
  const [pair, setPair] = useState<BorderPair | null>(null); const [a, b] = codes ?? [];
  useEffect(() => {
    setPair(null); if (!a || !b) return;
    let current = true; void loadMapShapes().then(() => { if (current && file) setPair(borderPair(file.hi, a, b)); }).catch(() => undefined);
    return () => { current = false; };
  }, [a, b]);
  return pair;
}
