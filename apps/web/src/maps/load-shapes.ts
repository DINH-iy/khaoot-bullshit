import type { CountryShapesFile } from '@party/contracts';
import shapesUrl from '@party/contracts/data/countries.topo.json?url';
import { mapShapes, type MapShapes } from './countries.js';

// The shapes come with the app (a hashed file from our own origin, cached by the browser): one download for every
// map on this device, about 110 kB gzipped. Decoded once.
let loaded: Promise<{ hi: MapShapes; lo: MapShapes }> | null = null;

export function loadMapShapes(): Promise<{ hi: MapShapes; lo: MapShapes }> {
  loaded ??= fetch(shapesUrl).then(response => { if (!response.ok) throw new Error(`shapes ${response.status}`); return response.json() as Promise<CountryShapesFile>; })
    .then(file => ({ hi: mapShapes(file, 'hi'), lo: mapShapes(file, 'lo') }))
    .catch(error => { loaded = null; throw error; });
  return loaded;
}
