import { useEffect } from 'react';
import { FONTS, fontAssetUrl, type FullTheme, type ThemeFont } from '@party/contracts';

const familyName = (id: string) => `party-font-${id}`;
export const fontCssFamily = (font: ThemeFont) => typeof font === 'string' ? FONTS[font] : `"${familyName(font.id)}", ${FONTS.system}`;

const loading = new Set<string>();
function loadFont(id: string) {
  if (typeof FontFace !== 'function' || !document.fonts || loading.has(id)) return;
  const face = new FontFace(familyName(id), `url("${fontAssetUrl(id)}")`, { display: 'swap' });
  loading.add(id);
  document.fonts.add(face);
  void face.load().catch(() => {
    document.fonts.delete(face);
    loading.delete(id);
  });
}

export function useThemeFonts({ font, headingFont, textTypes }: Pick<FullTheme, 'font' | 'headingFont'> & { textTypes?: FullTheme['textTypes'] | undefined }) {
  // The uploaded fonts the look uses: its two fonts and those of its text types.
  const ids = [font, headingFont, ...Object.values(textTypes ?? {}).map(type => type?.font)]
    .flatMap(entry => entry && typeof entry !== 'string' ? [entry.id] : []).sort().join(' ');
  useEffect(() => { for (const id of ids.split(' ')) if (id) loadFont(id); }, [ids]);
}

/** Every uploaded font of the game's looks and its scenes' own (the room's `fonts`), loaded from the lobby on. */
export function useGameFonts(ids: readonly string[] | undefined) {
  const key = ids?.join(' ') ?? '';
  useEffect(() => { for (const id of key.split(' ')) if (id) loadFont(id); }, [key]);
}
