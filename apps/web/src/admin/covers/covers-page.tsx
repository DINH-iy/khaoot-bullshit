import { useEffect, useRef, useState } from 'react';
import { MinigameCoversSchema, type ArcadeGame, type MinigameCover, type MinigameCovers } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { uploadLibraryFile } from '../../presentation/library-upload.js';
import { GameCover } from '../../presentation/game-cover.js';
import { GAME_COVERS } from '../../presentation/game-covers.js';
import { gameName } from '../../presentation/game-names.js';
import { setMinigameCovers, useMinigameCovers } from '../../presentation/minigame-covers.js';
import { Icon } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { showToast } from '../../ui/toasts.js';
import { AdminSeg } from '../admin-ui.js';
import { useAdminHead } from '../admin-shell.js';
import './covers.css';

const GAMES = Object.keys(GAME_COVERS) as ArcadeGame[];
const MIN_WIDTH = 640, MIN_HEIGHT = 400;
type Filter = 'all' | 'own' | 'default';
const clamp = (value: number) => Math.round(Math.min(100, Math.max(0, value)));

/**
 * Admin › Minigames (board Adm_covers): every game's cover, 16:10. A cover is drawn from the game's colour and
 * icon until the owner drops in a picture (at least 640 × 400); dragging the picture, or the arrow keys, chooses
 * what stays in view. Use default cover goes back to the drawn one (the picture stays in the media library).
 * Covers show in game pickers, the lobby, round headers and the shared-screen intro.
 */
export function CoversPage() {
  const t = useTexts('admin-covers');
  useAdminHead({ title: t('title') });
  const covers = useMinigameCovers();
  const [filter, setFilter] = useState<Filter>('all'); const [chosen, setChosen] = useState<ArcadeGame>(GAMES[0]!);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  // Reading again here: another admin may have changed one since this page loaded.
  useEffect(() => { void roomApi('/api/site/covers').then(data => setMinigameCovers(MinigameCoversSchema.parse(data))).catch(() => undefined); }, []);
  const problem = (cause: unknown) => setError(cause instanceof Error && cause.message === 'UNAUTHORIZED' ? t('errorSignedOut')
    : cause instanceof Error && ['UNSUPPORTED_MEDIA', 'INVALID_MEDIA', 'NOT_A_PICTURE'].includes(cause.message) ? t('notAPicture')
      : cause instanceof Error && cause.message === 'TOO_SMALL' ? t('tooSmall') : cause instanceof Error && cause.message === 'FILE_TOO_LARGE' ? t('tooLarge') : t('errorSave'));
  const save = async (game: ArcadeGame, cover: MinigameCover | null, done: string) => {
    setError('');
    try { setMinigameCovers(MinigameCoversSchema.parse(await roomApi('/api/host/minigame-covers', { game, cover }))); showToast({ id: 'covers', tone: 'ok', text: done }); return true; }
    catch (cause) { problem(cause); return false; }
  };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError(''); setBusy(true);
    try {
      const size = await createImageBitmap(file).then(bitmap => { const found = { width: bitmap.width, height: bitmap.height }; bitmap.close(); return found; }, () => { throw new Error('NOT_A_PICTURE'); });
      if (size.width < MIN_WIDTH || size.height < MIN_HEIGHT) throw new Error('TOO_SMALL');
      const item = await uploadLibraryFile(file);
      if (item.kind !== 'image') throw new Error('NOT_A_PICTURE');
      await save(chosen, { mediaId: item.id, x: 50, y: 50 }, t('saved', { name: gameName(chosen) }));
    } catch (cause) { problem(cause); } finally { setBusy(false); }
  };
  const own = (game: ArcadeGame) => Boolean(covers[game]);
  const shown = GAMES.filter(game => filter === 'all' || (filter === 'own') === own(game));
  return <div className="cv-page">
    <div className="cv-main">
      <div className="cv-bar">
        <AdminSeg mode="filter" label={t('show')} value={filter} onChange={setFilter}
          options={[{ value: 'all', label: t('all', { count: GAMES.length }) }, { value: 'own', label: t('own') }, { value: 'default', label: t('default') }]} />
        <p className="cv-where">{t('where')}</p>
      </div>
      {shown.length === 0 ? <p className="aui-sub cv-none">{filter === 'own' ? t('noneOwn') : t('noneDefault')}</p>
        : <div className="cv-grid" role="list">{shown.map(game => <div role="listitem" key={game}>
          <button type="button" className={`cv-tile${game === chosen ? ' on' : ''}`} aria-pressed={game === chosen} onClick={() => {
            setChosen(game);
            // On a phone the panel sits above the covers: bring it into view.
            if (matchMedia('(max-width: 900px)').matches) document.querySelector('.cv-detail')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
          }}>
            <GameCover game={game} />
            <span className="cv-tile-foot"><span className="cv-tile-name aui-ell">{gameName(game)}</span>{own(game) && <span className="cv-own">{t('yourPicture')}</span>}</span>
          </button></div>)}</div>}
    </div>
    <CoverDetail key={chosen} game={chosen} cover={covers[chosen]} busy={busy} error={error} onFile={file => void upload(file)}
      onFocus={point => { const cover = covers[chosen]; if (cover) void save(chosen, { ...cover, ...point }, t('focusSaved')); }}
      onDefault={() => void save(chosen, null, t('defaultSaved', { name: gameName(chosen) }))} />
  </div>;
}

function CoverDetail({ game, cover, busy, error, onFile, onFocus, onDefault }: { game: ArcadeGame; cover: MinigameCovers[ArcadeGame]; busy: boolean; error: string;
  onFile: (file: File | undefined) => void; onFocus: (point: { x: number; y: number }) => void; onDefault: () => void }) {
  const t = useTexts('admin-covers'); const name = gameName(game);
  const file = useRef<HTMLInputElement>(null); const frame = useRef<HTMLDivElement>(null);
  const [point, setPoint] = useState(cover ? { x: cover.x, y: cover.y } : { x: 50, y: 50 });
  const [dropping, setDropping] = useState(false);
  const drag = useRef<{ x: number; y: number; from: { x: number; y: number } } | null>(null);
  useEffect(() => { if (cover && !drag.current) setPoint({ x: cover.x, y: cover.y }); }, [cover]);
  const picture = cover ? `/api/media/${cover.mediaId}` : null;
  // Dragging moves the picture: moving it right shows more of its left side.
  const move = (event: React.PointerEvent) => {
    const start = drag.current; const box = frame.current?.getBoundingClientRect(); if (!start || !box) return;
    setPoint({ x: clamp(start.from.x - (event.clientX - start.x) / box.width * 100), y: clamp(start.from.y - (event.clientY - start.y) / box.height * 100) });
  };
  const keys: Record<string, [number, number]> = { ArrowLeft: [5, 0], ArrowRight: [-5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] };
  return <aside className="aui-card cv-detail" aria-label={t('detail', { name })}>
    <div className="cv-detail-head"><h2>{name}</h2><span className={`cv-badge${cover ? ' own' : ''}`}>{cover ? t('yourPicture') : t('defaultBadge')}</span></div>
    {picture
      ? <div ref={frame} className="cv-focus" role="application" tabIndex={0} aria-label={t('dragLabel', { x: point.x, y: point.y })}
        onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY, from: point }; }}
        onPointerMove={move}
        onPointerUp={() => { if (drag.current && (drag.current.from.x !== point.x || drag.current.from.y !== point.y)) onFocus(point); drag.current = null; }}
        onPointerCancel={() => { if (drag.current) setPoint(drag.current.from); drag.current = null; }}
        onKeyDown={event => { const step = keys[event.key]; if (!step) return; event.preventDefault(); const next = { x: clamp(point.x + step[0]), y: clamp(point.y + step[1]) }; setPoint(next); onFocus(next); }}>
        <GameCover game={game} picture={picture} focus={point} className="cv-big" />
        <span className="cv-focus-hint" aria-hidden="true"><Icon name="move" size={14} />{t('dragHint')}</span>
      </div>
      : <GameCover game={game} drawn className="cv-big" />}
    <input ref={file} type="file" hidden accept="image/jpeg,image/png,image/gif" aria-label={t('chooseFile')}
      onChange={event => { const chosen = event.target.files?.[0]; event.target.value = ''; onFile(chosen); }} />
    <div className={`cv-drop${dropping ? ' over' : ''}`} onDragOver={event => { event.preventDefault(); setDropping(true); }} onDragLeave={() => setDropping(false)}
      onDrop={event => { event.preventDefault(); setDropping(false); onFile(event.dataTransfer.files[0]); }}>
      <Icon name="paperclip" size={15} /><span>{busy ? t('uploading') : t('drop')}</span>
      {!busy && <Button kind="ghost" size="sm" label={t('chooseFile')} onClick={() => file.current?.click()} />}
    </div>
    <p className="cv-hint">{t('hint')}</p>
    {error && <p role="alert" className="aui-error">{error}</p>}
    <h3 className="aui-lbl">{t('whereShows')}</h3>
    <div className="cv-places">
      <figure><GameCover game={game} picture={picture} focus={point} className="cv-small" /><figcaption>{t('gamePicker')}</figcaption></figure>
      <figure><span className="cv-chip"><GameCover game={game} picture={picture} focus={point} className="cv-chip-cover" /><span>{name}</span></span><figcaption>{t('roundHeader')}</figcaption></figure>
    </div>
    {cover && <div className="cv-buttons">
      <Button kind="secondary" busy={busy} busyLabel={t('uploading')} label={t('replace')} onClick={() => file.current?.click()} />
      <Button kind="ghost" label={t('useDefault')} onClick={onDefault} />
    </div>}
  </aside>;
}
