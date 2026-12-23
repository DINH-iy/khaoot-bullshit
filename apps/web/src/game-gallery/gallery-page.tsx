import { useEffect, useMemo, useRef, useState } from 'react';
import { GallerySchema, type Gallery, type GalleryItem, type PlayerLook } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { assetUrl } from '../room/media-upload.js';
import { Button } from '../ui/button.js';
import { Loader } from '../ui/loader.js';
import { StatePage } from '../ui/state-page.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { useTexts, type TextKeyOf } from '../i18n/texts.js';
import { useLanguage } from '../i18n/language.js';
import { applyTheme } from '../theme.js';
import { downloadAll, itemBlob, itemFileName, resultsPage, safeName, saveBlob, writtenAnswers, type FileWords } from './files.js';
import { GalleryFace, GalleryMedia, Lightbox } from './lightbox.js';
import { clock } from '../room/showcase/card-clock.js';
import './gallery.css';

type Section = 'all' | 'rounds' | 'pictures' | 'chat' | 'results';
/** A group of tiles the lightbox steps through: a round's files, the players' pictures, the chat's photos. */
type Group = { key: string; title: string; meta: string; items: GalleryItem[] };
const isFile = (item: GalleryItem) => item.kind !== 'text' && item.kind !== 'audio';

/**
 * The gallery of a finished game (owner, 20 Dec 2026; page 41's “Gallery page”): everything players uploaded, drew and
 * wrote, the players' pictures, the teams' sounds, the room chat's photos and the final results, with who made each.
 * Filter chips with counts on top; per round a grid of tiles (each opens big, with a filmstrip, and downloads on its own);
 * written answers, team sounds and the results as rows. Download all makes one ZIP in the browser, with its progress in
 * a toast. Everyone who played opens it from the end screen, the host from the room or from My games → Played games.
 */
export function GalleryPage({ sessionId }: { sessionId: string }) {
  const t = useTexts('gallery'); const language = useLanguage();
  const [gallery, setGallery] = useState<Gallery | null>(null); const [failure, setFailure] = useState<string | null>(null);
  const [section, setSection] = useState<Section>('all');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null); const [note, setNote] = useState<string | null>(null);
  const [open, setOpen] = useState<{ group: string; index: number } | null>(null); const [saving, setSaving] = useState<string | null>(null);
  useEffect(() => { applyTheme(); }, []);
  useEffect(() => {
    let live = true;
    roomApi<unknown>(`/api/rooms/${sessionId}/gallery`, undefined, 'POST', 20_000)
      .then(data => { if (live) setGallery(GallerySchema.parse(data)); })
      .catch((error: unknown) => { if (live) setFailure(error instanceof Error ? error.message : 'GAME_UNAVAILABLE'); });
    return () => { live = false; };
  }, [sessionId]);
  const words: FileWords = useMemo(() => ({ round: number => t('roundN', { number }), pictures: t('pictures'), sounds: t('sounds'), chat: t('chat'),
    answers: t('writtenAnswers'), results: t('results'), place: t('place'), name: t('name'), points: t('points'), teams: t('teams'), awards: t('awards') }), [t]);
  const faces = useMemo(() => new Map<string, PlayerLook>((gallery?.faces ?? []).map(face => [face.playerId, face.look])), [gallery]);

  if (failure) return <StatePage icon={failure === 'INVALID_STATE' ? 'clock' : 'lock'} tone={failure === 'INVALID_STATE' ? 'accent' : 'warn'}
    title={t(failure === 'INVALID_STATE' ? 'notOverTitle' : 'closedTitle')} text={t(failure === 'INVALID_STATE' ? 'notOverText' : 'closedText')} />;
  if (!gallery) return <Loader label={t('loading')} full />;

  const day = (iso: string) => new Intl.DateTimeFormat(language, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso));
  const roundFiles = gallery.rounds.flatMap(round => round.items).filter(item => item.kind !== 'text').length;
  const files = roundFiles + gallery.pictures.length + gallery.sounds.length + gallery.chat.length;
  const answers = writtenAnswers(gallery, words);
  const meta = [t('played', { date: day(gallery.endedAt ?? gallery.startedAt) }),
    gallery.playerCount !== undefined ? t(gallery.playerCount === 1 ? 'playerOne' : 'playerMany', { count: gallery.playerCount }) : null,
    files ? t(files === 1 ? 'fileOne' : 'fileMany', { count: files }) : null,
    gallery.keptUntil && files ? t('keptUntil', { date: day(gallery.keptUntil) }) : null].filter(Boolean).join(' · ');

  const groupMeta = (items: readonly GalleryItem[]) => {
    const count = items.length;
    const key: TextKeyOf<'gallery'> = items.every(item => item.kind === 'drawing') ? 'metaDrawings' : items.every(item => item.kind === 'image' || item.kind === 'gif') ? 'metaPictures'
      : items.every(item => item.kind !== 'drawing') ? 'metaPicturesVideos' : 'metaFiles';
    return t(key, { count });
  };
  const roundGroups: Group[] = gallery.rounds.flatMap(round => { const items = round.items.filter(isFile);
    return items.length ? [{ key: `round-${round.number}`, title: t('roundTitle', { number: round.number, title: round.title }), meta: groupMeta(items), items }] : []; });
  const pictureGroup: Group | null = gallery.pictures.length ? { key: 'pictures', title: t('pictures'), meta: groupMeta(gallery.pictures), items: gallery.pictures } : null;
  const chatGroup: Group | null = gallery.chat.length ? { key: 'chat', title: t('chat'), meta: groupMeta(gallery.chat), items: gallery.chat } : null;
  const groups = [...roundGroups, ...(pictureGroup ? [pictureGroup] : []), ...(chatGroup ? [chatGroup] : [])];

  const chips: { value: Section; label: string; icon: IconName; count?: number }[] = [
    { value: 'all', label: t('all'), icon: 'layout-grid', count: files },
    ...(gallery.rounds.length ? [{ value: 'rounds' as const, label: t('rounds'), icon: 'trophy' as const, count: roundFiles }] : []),
    ...(gallery.pictures.length || gallery.sounds.length ? [{ value: 'pictures' as const, label: t('pictures'), icon: 'user' as const, count: gallery.pictures.length + gallery.sounds.length }] : []),
    ...(gallery.chat.length ? [{ value: 'chat' as const, label: t('chat'), icon: 'message-circle' as const, count: gallery.chat.length }] : []),
    { value: 'results', label: t('results'), icon: 'trophy' },
  ];
  const shows = (value: Section) => section === 'all' || section === value;
  const save = (item: GalleryItem, index: number) => {
    setSaving(item.id);
    void itemBlob(gallery.sessionId, item).then(blob => saveBlob(blob, itemFileName(item, index)), () => setNote(t('downloadFailed'))).finally(() => setSaving(null));
  };
  const saveAll = () => {
    setNote(null);
    void downloadAll(gallery, words, (done, total) => setProgress({ done, total }))
      .then(({ missing }) => setNote(missing ? t('someMissing', { count: missing }) : null), () => setNote(t('downloadFailed')))
      .finally(() => setProgress(null));
  };
  const zipName = `${safeName(gallery.title, 'game')}.zip`;
  const opened = open ? groups.find(group => group.key === open.group) : undefined;

  // The rows under the tiles: a round's written answers, the teams' sounds and the results.
  const textRounds = gallery.rounds.filter(round => round.items.some(item => item.kind === 'text'));
  const rowsTitle = [shows('rounds') && textRounds.length ? t('writtenAnswers') : null, shows('pictures') && gallery.sounds.length ? t('sounds') : null, shows('results') ? t('results') : null].filter(Boolean).join(' · ');

  return <main className="gg-page ui-scheme">
    <header className="gg-head">
      {history.length > 1 && <button type="button" className="gg-back" aria-label={t('back')} onClick={() => history.back()}><Icon name="arrow-left" size={16} /></button>}
      <span className="gg-title"><h1>{t('title', { title: gallery.title })}</h1><small>{meta}</small></span>
      {files > 0 && <Button icon="download" label={t('downloadAllN', { count: files })} busy={progress !== null} onClick={saveAll} className="gg-all" />}
    </header>
    <div className="gg-body">
      {note && <p className="gg-note" role="status"><Icon name="triangle-alert" size={16} />{note}</p>}
      {chips.length > 2 && <div className="gg-chips" role="group" aria-label={t('show')}>{chips.map(chip =>
        <button key={chip.value} type="button" className="gg-chip" aria-pressed={section === chip.value} onClick={() => setSection(chip.value)}>
          <Icon name={chip.icon} size={14} />{chip.label}{chip.count ? <span className="gg-chip-count">{chip.count}</span> : null}</button>)}</div>}
      {!files && !answers && section !== 'results' && <p className="gg-empty">{t('nothing')}</p>}

      {groups.filter(group => shows(group.key.startsWith('round-') ? 'rounds' : group.key === 'pictures' ? 'pictures' : 'chat')).map(group =>
        <section key={group.key} className="gg-section" aria-labelledby={`gg-${group.key}`}>
          <div className="gg-section-head"><h2 id={`gg-${group.key}`}>{group.title}</h2><small>{group.meta}</small></div>
          <ul className="gg-tiles">{group.items.map((item, index) => <li key={item.id} className="gg-tile">
            <div className={`gg-media kind-${item.kind}`}>
              <button type="button" className="gg-open" aria-label={t('openItem', { name: item.by })} onClick={() => setOpen({ group: group.key, index })}><GalleryMedia sessionId={gallery.sessionId} item={item} still /></button>
              {item.kind === 'video' && <span className="gg-badge"><Icon name="play" size={10} />{item.durationMs ? clock(item.durationMs) : t('video')}</span>}
              {item.kind === 'gif' && <span className="gg-badge">GIF</span>}
              <button type="button" className="gg-tile-download" aria-label={t('downloadOne', { name: item.by })} disabled={saving === item.id} onClick={() => save(item, index)}><Icon name="download" size={15} /></button>
            </div>
            <span className="gg-by"><GalleryFace item={item} faces={faces} size={18} /><span>{item.by}</span></span>
          </li>)}</ul>
        </section>)}

      {rowsTitle && <section className="gg-section" aria-labelledby="gg-rows">
        <div className="gg-section-head"><h2 id="gg-rows">{rowsTitle}</h2></div>
        <ul className="gg-rows">
          {shows('rounds') && textRounds.map(round => { const texts = round.items.filter(item => item.kind === 'text');
            const file = writtenAnswers({ ...gallery, rounds: [round] }, words) ?? '';
            return <li key={round.number} className="gg-row-wrap"><details className="gg-row-details"><summary className="gg-row">
              <span className="gg-row-icon tone-accent" aria-hidden="true"><Icon name="file-text" size={14} /></span>
              <span className="gg-row-text"><strong>{round.title || t('roundN', { number: round.number })}</strong><small>{t('answersFile', { count: texts.length })}</small></span>
              <Icon name="chevron-down" size={16} className="gg-row-chevron" /></summary>
              <ul className="gg-texts">{texts.map(item => <li key={item.id}><p>{item.text}</p><small>{item.by}</small></li>)}</ul></details>
              <button type="button" className="gg-row-download" aria-label={t('downloadAnswers', { title: round.title || t('roundN', { number: round.number }) })}
                onClick={() => saveBlob(new Blob([file], { type: 'text/plain;charset=utf-8' }), `${safeName(round.title || t('roundN', { number: round.number }))}.txt`)}><Icon name="download" size={16} /></button></li>; })}
          {shows('pictures') && gallery.sounds.map((item, index) => <SoundRow key={item.id} sessionId={gallery.sessionId} item={item} saving={saving === item.id} onSave={() => save(item, index)} />)}
          {shows('results') && <li className="gg-row-wrap"><div className="gg-row">
            <span className="gg-row-icon tone-gold" aria-hidden="true"><Icon name="trophy" size={14} /></span>
            <span className="gg-row-text"><strong>{t('results')}</strong><small>{t('resultsSub')}</small></span></div>
            <button type="button" className="gg-row-download" aria-label={t('resultsFile')} onClick={() => saveBlob(new Blob([resultsPage(gallery, words)], { type: 'text/html;charset=utf-8' }), `${safeName(t('results'))}.html`)}><Icon name="download" size={16} /></button></li>}
        </ul>
      </section>}

      {section === 'results' && <section className="gg-section gg-results" aria-label={t('results')}>
        <ol className="gg-standings">{gallery.results.players.map((row, index) => <li key={index}>
          <span className="gg-place">{row.place}</span><span className="gg-name">{row.name}</span><span className="gg-points">{t('pointsN', { points: (Number(row.amountMilli) / 1000).toLocaleString(language) })}</span></li>)}</ol>
        {gallery.results.teams.length > 0 && <><h3>{t('teams')}</h3><ol className="gg-standings">{gallery.results.teams.map((row, index) => <li key={index}>
          <span className="gg-place">{index + 1}</span><span className="gg-name">{row.name}</span><span className="gg-points">{t('pointsN', { points: (Number(row.amountMilli) / 1000).toLocaleString(language) })}</span></li>)}</ol></>}
        {gallery.results.awards.length > 0 && <><h3>{t('awards')}</h3><ul className="gg-awards">{gallery.results.awards.map((award, index) => <li key={index}>
          <span className="gg-award-icon" aria-hidden="true"><Icon name="trophy" size={16} /></span>
          <span className="gg-name"><strong>{award.title}</strong><small>{award.names.join(', ') || '—'}</small></span><span className="gg-points">{award.value}</span></li>)}</ul></>}
      </section>}
    </div>

    {progress && <div className="gg-toast" role="status">
      <span className="gg-toast-line"><Icon name="download" size={15} />{t('preparing', { done: progress.done, total: progress.total })}<span className="gg-toast-file">{zipName}</span></span>
      <span className="gg-toast-bar" aria-hidden="true"><span style={{ width: `${progress.total ? Math.round(progress.done / progress.total * 100) : 0}%` }} /></span>
    </div>}
    {opened && open && <Lightbox sessionId={gallery.sessionId} items={opened.items} index={Math.min(open.index, opened.items.length - 1)} place={opened.title} faces={faces}
      saving={saving === opened.items[open.index]?.id} onIndex={index => setOpen({ group: opened.key, index })} onClose={() => setOpen(null)}
      onDownload={item => save(item, opened.items.indexOf(item))} />}
  </main>;
}

/** A team's own sound as a row: play it here, or download it. */
function SoundRow({ sessionId, item, saving, onSave }: { sessionId: string; item: GalleryItem; saving: boolean; onSave: () => void }) {
  const t = useTexts('gallery'); const audio = useRef<HTMLAudioElement>(null); const [playing, setPlaying] = useState(false);
  return <li className="gg-row-wrap"><div className="gg-row">
    <button type="button" className="gg-row-icon tone-pink" aria-label={t(playing ? 'pauseSound' : 'playSound', { name: item.by })} aria-pressed={playing}
      onClick={() => { const element = audio.current; if (!element) return; if (element.paused) void element.play().catch(() => undefined); else element.pause(); }}><Icon name={playing ? 'pause' : 'music'} size={14} /></button>
    <span className="gg-row-text"><strong>{t('soundOf', { name: item.by })}</strong><small>{t('teamSound')}</small></span>
    <audio ref={audio} src={assetUrl(sessionId, item.assetIds![0]!)} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} /></div>
    <button type="button" className="gg-row-download" aria-label={t('downloadOne', { name: item.by })} disabled={saving} onClick={onSave}><Icon name="download" size={16} /></button></li>;
}
