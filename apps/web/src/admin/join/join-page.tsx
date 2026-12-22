import { useEffect, useRef, useState } from 'react';
import { MediaLibrarySchema, newGameTheme, resolveTheme, SiteLookSchema, SITE_WELCOME_MAX, type SiteLook, type Theme } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { uploadLibraryFile } from '../../presentation/library-upload.js';
import { standardText, themeClass, useThemeStyle } from '../../presentation/look.js';
import { useLanguage } from '../../i18n/language.js';
import { useTexts, translate } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { showToast } from '../../ui/toasts.js';
import { PhoneFrame } from '../../ui/phone-devices.js';
import { ThemePanel } from '../../editor/look/theme-panel.js';
import { SiteLogo, siteBackground } from '../../room/join-screen.js';
import { AdminHeaderActions } from '../admin-shell.js';
import '../../editor/editor.css';
import '../../editor/look/look.css';
import './join.css';

const DEFAULT_EMOJI = '🎉';
type Changes = { [Key in keyof SiteLook]?: SiteLook[Key] | undefined };
type Picture = { name: string; width: number; height: number };
/** A library picture's name (from the library's list) and its size in pixels (read from the picture itself). */
function usePicture(id: string | undefined, names: Map<string, string>): Picture | null {
  const [size, setSize] = useState<{ id: string; width: number; height: number } | null>(null);
  useEffect(() => {
    if (!id) return;
    const image = new Image(); image.onload = () => setSize({ id, width: image.naturalWidth, height: image.naturalHeight }); image.src = `/api/media/${id}`;
    return () => { image.onload = null; };
  }, [id]);
  return id && size?.id === id ? { name: names.get(id) ?? '', width: size.width, height: size.height } : null;
}

/**
 * Admin → Join screen (board Adm_join): what people see on the start page before they type a code. A background
 * picture, a logo (an emoji, or a picture instead), the welcome line in place of “Join a game”, and behind
 * More style options the editor's full style controls. The phone preview follows every change; Save makes it
 * live. Pictures go into the media library, which keeps them while the join screen uses them.
 */
export function JoinPage() {
  const t = useTexts('admin-join'); const standardTitle = standardText('join.title', useLanguage());
  const [stored, setStored] = useState<SiteLook>(); const [draft, setDraft] = useState<SiteLook>({});
  const [error, setError] = useState(''); const [busy, setBusy] = useState<'background' | 'logo' | 'save' | null>(null);
  const [moreStyle, setMoreStyle] = useState(false); const [names, setNames] = useState(new Map<string, string>());
  const backgroundFile = useRef<HTMLInputElement>(null); const logoFile = useRef<HTMLInputElement>(null);
  const problem = (cause: unknown) => setError(cause instanceof Error && cause.message === 'UNAUTHORIZED' ? t('errorSignedOut')
    : cause instanceof Error && ['UNSUPPORTED_MEDIA', 'INVALID_MEDIA', 'NOT_A_PICTURE'].includes(cause.message) ? t('notAPicture')
      : cause instanceof Error && cause.message === 'FILE_TOO_LARGE' ? t('tooLarge') : t('errorSave'));
  useEffect(() => {
    void roomApi('/api/host/site-look').then(data => { const look = SiteLookSchema.parse(data); setStored(look); setDraft(look); }).catch(problem);
    // Only for the picture's name under it: without the list the size still shows.
    void roomApi('/api/host/media').then(data => setNames(new Map(MediaLibrarySchema.parse(data).items.map(item => [item.id, item.name])))).catch(() => undefined);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const background = usePicture(draft.backgroundId, names);
  const theme = resolveTheme(draft.theme ?? newGameTheme()); const style = useThemeStyle(theme);
  const change = (next: Changes) => setDraft(previous => {
    const merged: Record<string, unknown> = { ...previous, ...next };
    for (const key of Object.keys(merged)) if (merged[key] === undefined || merged[key] === '') delete merged[key];
    return merged as SiteLook;
  });
  const upload = async (file: File | undefined, which: 'background' | 'logo') => {
    if (!file) return;
    setError(''); setBusy(which);
    try {
      const item = await uploadLibraryFile(file);
      if (!item.contentType.startsWith('image/')) throw new Error('NOT_A_PICTURE');
      setNames(previous => new Map(previous).set(item.id, item.name));
      change(which === 'background' ? { backgroundId: item.id } : { logoId: item.id });
    } catch (cause) { problem(cause); } finally { setBusy(null); }
  };
  const save = async () => {
    setError(''); setBusy('save');
    const welcome = draft.welcome?.trim();
    const { welcome: _welcome, ...rest } = draft;
    try { const look = SiteLookSchema.parse(await roomApi('/api/host/site-look', { ...rest, ...(welcome ? { welcome } : {}) })); setStored(look); setDraft(look); showToast({ id: 'join-look', tone: 'ok', text: t('saved') }); }
    catch (cause) { problem(cause); } finally { setBusy(null); }
  };
  if (!stored) return error ? <p role="alert" className="aui-error">{error}</p> : <p role="status" className="aui-sub">{t('loading')}</p>;
  const changed = JSON.stringify(draft) !== JSON.stringify(stored);
  const picker = (ref: React.RefObject<HTMLInputElement | null>, which: 'background' | 'logo', label: string) =>
    <input ref={ref} type="file" hidden accept="image/jpeg,image/png,image/gif,image/webp" aria-label={label}
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void upload(file, which); }} />;
  return <div className="jn-page">
    {changed && <AdminHeaderActions><Button kind="secondary" label={t('undo')} onClick={() => setDraft(stored)} /></AdminHeaderActions>}
    <div className="jn-side">
      <section className="aui-card jn-card" aria-label={t('form')}>
        <p className="jn-intro">{t('intro')}</p>
        {error && <p role="alert" className="aui-error">{error}</p>}
        <h2 className="aui-lbl">{t('background')}</h2>
        {draft.backgroundId
          ? <div className="jn-picture" style={{ backgroundImage: `url(/api/media/${draft.backgroundId})` }} role="img" aria-label={t('backgroundAlt')}>
            {background && <span className="jn-picture-name">{background.name ? t('pictureLine', { name: background.name, width: background.width, height: background.height }) : t('pictureSize', { width: background.width, height: background.height })}</span>}
          </div>
          : <div className="jn-picture empty"><span>{t('noBackground')}</span></div>}
        <div className="jn-buttons">
          {picker(backgroundFile, 'background', t('background'))}
          <Button kind="secondary" busy={busy === 'background'} busyLabel={t('uploading')} label={draft.backgroundId ? t('chooseAnother') : t('choosePicture')} onClick={() => backgroundFile.current?.click()} />
          {draft.backgroundId && <Button kind="danger" label={t('remove')} onClick={() => change({ backgroundId: undefined })} />}
        </div>
        <h2 className="aui-lbl">{t('logo')}</h2>
        <div className="jn-logo-row">
          {picker(logoFile, 'logo', t('logo'))}
          {draft.logoId
            ? <><img className="jn-logo-tile" src={`/api/media/${draft.logoId}`} alt={t('logoAlt')} />
              <Button kind="secondary" busy={busy === 'logo'} busyLabel={t('uploading')} label={t('anotherLogo')} onClick={() => logoFile.current?.click()} />
              <Button kind="danger" label={t('removeLogo')} onClick={() => change({ logoId: undefined })} /></>
            : <><input className="jn-logo-tile" aria-label={t('logoEmoji')} value={draft.logoEmoji ?? ''} placeholder={DEFAULT_EMOJI} maxLength={16}
              onChange={event => change({ logoEmoji: event.target.value.trim() })} />
              <Button kind="secondary" busy={busy === 'logo'} busyLabel={t('uploading')} label={t('usePicture')} onClick={() => logoFile.current?.click()} /></>}
        </div>
        <label className="aui-field jn-welcome"><span className="aui-lbl">{t('welcome')}</span>
          <input value={draft.welcome ?? ''} maxLength={SITE_WELCOME_MAX} placeholder={standardTitle} onChange={event => change({ welcome: event.target.value })} /></label>
        <div className="jn-foot">
          <Button kind="secondary" icon={moreStyle ? 'chevron-up' : 'chevron-down'} label={moreStyle ? t('fewerStyle') : t('moreStyle')} onClick={() => setMoreStyle(open => !open)} />
          <Button label={t('save')} disabled={!changed} busy={busy === 'save'} onClick={() => void save()} />
        </div>
      </section>
      {moreStyle && <section className="aui-card jn-style editor" aria-label={t('moreStyle')}>
        <ThemePanel noAnswers theme={draft.theme} below={[]} title={t('styleTitle')} onChange={(next: Theme | undefined) => change({ theme: next })} />
      </section>}
    </div>
    <div className="jn-preview">
      <PhoneFrame caption={t('preview')} pickerLabel={translate('editor-fields', 'phoneModel')}>
        <div className={`room room-join jn-screen ${themeClass(theme)}`} style={draft.backgroundId ? { ...style, ...siteBackground(draft.backgroundId) } : style} inert>
          <SiteLogo site={draft} />
          <h1 className="jn-screen-title">{draft.welcome?.trim() || standardTitle}</h1>
          <div className="jn-screen-code" aria-hidden="true">{['K', 'X', '7', '-', 'Q', '2', 'M'].map((letter, index) => letter === '-' ? <span key={index} className="jn-dash">–</span> : <span key={index} className="jn-box">{letter}</span>)}</div>
          <span className="jn-screen-join">{t('join')}</span>
        </div>
      </PhoneFrame>
    </div>
  </div>;
}
