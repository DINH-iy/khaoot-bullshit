import { contrast, paperToneOf, THEME_PRESETS, type FullTheme } from '@party/contracts';

/**
 * The map's colours (page 47): the map has none of its own, it takes them from the game's style, on the shared screen
 * and the phones alike, so a new or saved style works without setting anything. The board's rules
 * (assets/geo/map-colours.js):
 * - Sea: dark styles the surface towards the second background, light styles the background with a little accent.
 * - Land: the surface, stepped towards the text colour (with a touch of accent) until it stands 1.6 : 1 off the sea.
 * - Borders and grid lines: the text colour at 18 % and 7 %, so they turn dark on a light style.
 * - Glow, the chosen country and buttons: the accent. Fog: between the backgrounds.
 * - The answer is always gold (darker on light styles); players and teams keep their own colours (not set here).
 * Look › Map can set its own sea, land, borders and glow (`mapColors`), and switch the glow and the stars.
 */
export interface MapColours {
  light: boolean;
  /** The sea: lighter in the middle of the globe, darker at its edge. */
  sea1: string; sea2: string;
  land: string;
  /** Borders and grid lines are this colour, see through. */
  line: string;
  glow: string;
  /** The answer's gold and the text on it. */
  hit: string; hitInk: string;
  fog: string;
  /** Glow around the globe, stars behind it. */
  glowOn: boolean; stars: boolean;
}

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16)) as Rgb;
const hex = (value: Rgb) => `#${value.map(part => Math.round(Math.max(0, Math.min(255, part))).toString(16).padStart(2, '0')).join('')}`;
/** `a` moved `share` of the way to `b`. */
export const mixHex = (a: string, b: string, share: number) => { const p = rgb(a); const q = rgb(b); return hex([0, 1, 2].map(i => p[i]! + (q[i]! - p[i]!) * share) as Rgb); };
const luminance = (colour: string) => { const [r, g, b] = rgb(colour).map(value => { const v = value / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }) as Rgb; return .2126 * r + .7152 * g + .0722 * b; };
/** Six-digit colours only (an eight-digit one loses its see-through part, as the map draws solid fills). */
const solid = (colour: string) => colour.length === 9 ? colour.slice(0, 7) : colour.length === 4 ? `#${[...colour.slice(1)].map(c => c + c).join('')}` : colour;

// Studio is the style the boards were drawn in: its purple globe is set by hand on the board (GeoGlobe.dc.html).
const STUDIO_MAP = { sea1: '#25223d', sea2: '#14131f', land: '#46406a', line: '#ffffff', fog: '#15131f' };
const isStudio = (colors: FullTheme['colors']) => { const studio = THEME_PRESETS['studio']!.theme.colors;
  return (['background', 'background2', 'surface', 'text', 'accent'] as const).every(key => colors[key].toLowerCase() === studio[key].toLowerCase()); };

/** The map's colours for a resolved style. */
export function mapColours(theme: Pick<FullTheme, 'colors' | 'background'> & { mapColors?: FullTheme['mapColors'] | undefined; mapGlow?: boolean | undefined; mapStars?: boolean | undefined }): MapColours {
  const c = theme.colors; const bg = solid(c.background); const b2 = solid(c.background2); const s = solid(c.surface); const t = solid(c.text); const a = solid(c.accent);
  const light = luminance(bg) > .4;
  let { sea1, sea2, land, line, fog } = isStudio(c) ? STUDIO_MAP : (() => {
    // Paper's sea is the blue of its boards (page 62): its red accent would make it pink.
    const blue = paperToneOf(c) ? solid(c.answers[1] ?? a) : null; const tint = blue ?? a;
    const sea1 = light ? mixHex(bg, tint, .24) : blue ? mixHex(s, blue, .26) : mixHex(s, b2, .25); const sea2 = light ? mixHex(bg, tint, .36) : mixHex(b2, '#000000', .15);
    let land = light ? mixHex(s, t, .06) : s; let step = 0;
    if (!light) while (contrast(land, sea1) < 1.6 && step < .6) { step += .03; land = mixHex(mixHex(s, tint, .18), t, step); }
    return { sea1, sea2, land, line: t, fog: light ? mixHex(bg, tint, .34) : mixHex(b2, s, .5) };
  })();
  const own = theme.mapColors ?? {};
  if (own.sea) { sea1 = solid(own.sea); sea2 = light ? mixHex(sea1, t, .08) : mixHex(sea1, '#000000', .3); }
  if (own.land) land = solid(own.land);
  if (own.line) line = solid(own.line);
  return { light, sea1, sea2, land, line, glow: own.glow ? solid(own.glow) : a, hit: light ? '#e58a00' : '#ffc53d', hitInk: '#1a1206', fog,
    glowOn: theme.mapGlow ?? true, stars: !light && (theme.mapStars ?? theme.background === 'glow') };
}

/** The colours as the CSS variables every map screen reads (themeStyle adds them to the room's look). */
export function mapColourVars(colours: MapColours): Record<string, string> {
  return { '--m-sea1': colours.sea1, '--m-sea2': colours.sea2, '--m-land': colours.land, '--m-line': colours.line, '--m-glow': colours.glow, '--m-hit': colours.hit, '--m-hit-ink': colours.hitInk,
    '--m-fog': colours.fog, '--m-glow-on': colours.glowOn ? '1' : '0', '--m-stars': colours.stars ? '1' : '0', '--m-light': colours.light ? '1' : '0' };
}
