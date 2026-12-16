import { useEffect, useState } from 'react';
import { FONT_FILE_MAX, FONTS, FontLibrarySchema, FontUploadResultSchema, type FontName, type FontUploadResult, type ThemeFont, type UploadedFont } from '@party/contracts';
import { translate, useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { roomApi } from '../../room/api.js';

const LABELS = { system: 'fSystem', rounded: 'fRounded', serif: 'fSerif', slab: 'fSlab', mono: 'fMono', condensed: 'fCondensed', playful: 'fPlayful', elegant: 'fElegant' } as const;
const key = (font: ThemeFont) => typeof font === 'string' ? font : font.id;
export const fontLabel = (font: ThemeFont) => typeof font === 'string' ? translate('editor-look', LABELS[font]) : font.name;

async function uploadFont(file: File) {
  if (file.size > FONT_FILE_MAX) throw new Error('FILE_TOO_LARGE');
  if (typeof FontFace === 'function') {
    try { await new FontFace('party-font-upload', await file.arrayBuffer()).load(); }
    catch { throw new Error('UNSUPPORTED_MEDIA'); }
  }
  const response = await fetch(`/api/host/fonts?name=${encodeURIComponent(file.name)}`, {
    method: 'POST', credentials: 'same-origin', body: file,
    headers: { 'x-party-request': '1', 'content-type': 'application/octet-stream' },
    signal: AbortSignal.timeout(30000),
  });
  const reply = await response.json();
  if (!reply.ok) throw new Error(reply.error.code);
  return FontUploadResultSchema.parse(reply.data);
}

/**
 * The shared font library (uploaded and Google fonts): listing, adding and removing, with what happened as a message.
 * `shown`: fonts this look shows (here or inherited) stay, since the server refuses fonts that saved games or prefabs use.
 */
export function useFontLibrary(shown: Set<string>) {
  const [fonts, setFonts] = useState<UploadedFont[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TextKeyOf<'editor-look'> | ''>('');
  const [added, setAdded] = useState<FontUploadResult>();
  const [removed, setRemoved] = useState('');

  useEffect(() => {
    let active = true;
    void roomApi('/api/host/fonts').then(result => {
      if (!active) return;
      const listed = FontLibrarySchema.parse(result);
      setFonts(previous => [...new Map([...listed, ...previous].map(font => [font.id, font])).values()]);
    }).catch(() => { if (active) setError('fontLibraryFailed'); });
    return () => { active = false; };
  }, []);

  const add = async (load: () => Promise<FontUploadResult>) => {
    if (busy) return undefined;
    setBusy(true); setError(''); setAdded(undefined); setRemoved('');
    try {
      const result = await load();
      const { id, name } = result;
      setFonts(previous => previous.some(font => font.id === id) ? previous : [...previous, { id, name }]);
      setAdded(result);
      return result;
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      const errors: Record<string, TextKeyOf<'editor-look'>> = { FILE_TOO_LARGE: 'fontTooLarge', UNSUPPORTED_MEDIA: 'fontUnsupported', INVALID_COMMAND: 'fontGoogleLink',
        FONT_IMPORT_FAILED: 'fontImportFailed', STORAGE_FULL: 'fontStorageFull', RATE_LIMITED: 'fontBusy' };
      setError(errors[code] ?? 'fontAddFailed');
      return undefined;
    } finally { setBusy(false); }
  };
  const upload = (file: File) => add(() => uploadFont(file));
  const google = (url: string) => add(async () => FontUploadResultSchema.parse(await roomApi('/api/host/fonts/google', { url }, 'POST', 15000)));

  const remove = async (font: UploadedFont) => {
    if (shown.has(font.id)) return;
    setBusy(true); setError(''); setAdded(undefined); setRemoved('');
    try {
      await roomApi(`/api/host/fonts/${font.id}/remove`, {});
      setFonts(previous => previous.filter(entry => entry.id !== font.id));
      setRemoved(font.name);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      if (code === 'NOT_FOUND') setFonts(previous => previous.filter(entry => entry.id !== font.id));
      setError(code === 'MEDIA_IN_USE' ? 'fontInUse' : code === 'NOT_FOUND' ? 'fontGone' : 'fontRemoveFailed');
    } finally { setBusy(false); }
  };
  return { fonts, busy, error, added, removed, upload, google, remove };
}
export type FontLibrary = ReturnType<typeof useFontLibrary>;

/** What the library did last, as a status or an alert under the fonts. */
export function FontMessages({ library }: { library: FontLibrary }) {
  const t = useTexts('editor-look');
  return <>
    {library.busy && <p role="status" className="hint">{t('fontAdding')}</p>}
    {library.removed && <p role="status" className="hint">{t('fontRemoved', { name: library.removed })}</p>}
    {library.added && <p role="status" className="hint">{t(library.added.alreadyPresent ? 'fontAlreadyPresent' : 'fontAdded', { name: library.added.name })}</p>}
    {library.error && <p role="alert" className="error">{t(library.error)}</p>}
  </>;
}

/** Every font to pick: the built-in ones, then the shared library's (and a look's own font no longer listed). */
export function fontChoices(fonts: UploadedFont[], current: ThemeFont[]): ThemeFont[] {
  const known = new Map(fonts.map(font => [font.id, font]));
  for (const font of current) if (typeof font !== 'string' && !known.has(font.id)) known.set(font.id, font);
  return [...Object.keys(FONTS) as FontName[], ...known.values()];
}
export const fontKey = key;
