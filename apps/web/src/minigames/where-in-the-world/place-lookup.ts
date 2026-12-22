import type { GameLanguage, GeoPoint } from '@party/contracts';
import { countryNameAt } from '../../maps/countries.js';
import { loadMapShapes } from '../../maps/load-shapes.js';

// The country under a pin, from our own shapes on this phone (page 48: borders only from our own data): no server
// and no outside service is asked, so it also works without a connection. Named in the player's language.
export async function countryAt(at: GeoPoint, language: GameLanguage): Promise<string | null> {
  const shapes = await loadMapShapes().catch(() => null);
  return shapes ? countryNameAt(shapes.hi.shapes, at, language) : null;
}
