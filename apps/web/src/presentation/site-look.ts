import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { newGameTheme, resolveTheme, SiteLookSchema, type SiteLook, type Theme } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { themeClass, useThemeStyle } from './look.js';

// The site's own look (Admin → Join screen): worn by the join screen and the arcade, where no game look applies.
// Read once per page load; without one (or when the server cannot be reached) the default look stays.
type Loaded = { theme: Theme | undefined; site: SiteLook };
let loading: Promise<Loaded> | undefined;
let loaded: Loaded | undefined;
const readSiteLook = () => loading ??= roomApi('/api/site/look').then(data => {
  const parsed = SiteLookSchema.safeParse(data);
  const site = parsed.success ? parsed.data : {};
  // No look set by the owner yet: the site wears the standard style (Paper, dark).
  loaded = { theme: site.theme ?? newGameTheme(), site };
  return loaded;
}, () => { loading = undefined; return { theme: newGameTheme(), site: {} }; });

/**
 * An absent result means loading. A resolved result without a theme uses the default; `site` holds the join
 * screen's picture, logo and welcome line (Admin → Join screen).
 */
export function useSiteThemeState(): Loaded | undefined {
  const [result, setResult] = useState(() => loaded);
  useEffect(() => {
    if (loaded) { setResult(loaded); return; }
    let mounted = true;
    void readSiteLook().then(found => { if (mounted) setResult(loaded ?? found); });
    return () => { mounted = false; };
  }, []);
  return result;
}

/** Style and classes for a page in the site's look (the arcade's home and lobby pages). */
export function useSiteLookFrame(): { style: CSSProperties; className: string } {
  const theme = useSiteThemeState()?.theme;
  const full = useMemo(() => resolveTheme(theme), [theme]);
  return { style: useThemeStyle(full), className: themeClass(full) };
}
