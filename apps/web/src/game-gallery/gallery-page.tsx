import { useEffect, useMemo, useState } from 'react';
import { GallerySchema, type Gallery, type GalleryItem } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { assetUrl } from '../room/media-upload.js';
import { StoredDrawing } from '../drawing/drawing-view.js';
import { Button } from '../ui/button.js';
import { Segmented } from '../ui/segmented.js';
import { Loader } from '../ui/loader.js';
import { StatePage } from '../ui/state-page.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { useLanguage } from '../i18n/language.js';
import { applyTheme } from '../theme.js';
import { downloadAll, itemBlob, itemFileName, resultsPage, safeName, saveBlob, writtenAnswers, type FileWords } from './files.js';
import './gallery.css';

type Section = 'all' | 'rounds' | 'pictures' | 'chat' | 'results';
const KIND_ICON: Record<GalleryItem['kind'], IconName> = { image: 'image', gif: 'image', video: 'clapperboard', drawing: 'pencil', audio: 'music', text: 'file-text' };

/**
 * The gallery of a finished game (owner, 20 Dec 2026): everything players uploaded, drew and wrote, the players'
 * pictures, the teams' sounds, the room chat's photos and the final results, with who made each. Everyone who
 * played opens it from the end screen, the host from the room or from My games → Played games. Each file downloads
 * on its own, or everything at once as a ZIP made in the browser.
 */
export function GalleryPage({ sessionId }: { sessionId: string }) {
  const t = useTexts('gallery'); const language = useLanguage();
  const [gallery, setGallery] = useState<Gallery | null>(null); const [failure, setFailure] = useState<string | null>(null);
  const [section, setSection] = useState<Section>('all');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null); const [note, setNote] = useState<string | null>(null);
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
  const date = (iso: string) => new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));

  if (failure) return <StatePage icon={failure === 'INVALID_STATE' ? 'clock' : 'lock'} tone={failure === 'INVALID_STATE' ? 'accent' : 'warn'}
    title={t(failure === 'INVALID_STATE' ? 'notOverTitle' : 'closedTitle')} text={t(failure === 'INVALID_STATE' ? 'notOverText' : 'closedText')} />;
  if (!gallery) return <Loader label={t('loading')} full />;

  const files = gallery.rounds.flatMap(round => round.items).filter(item => item.kind !== 'text').length + gallery.pictures.length + gallery.sounds.length + gallery.chat.length;
  const answers = writtenAnswers(gallery, words);
  const sections: { value: Section; label: string }[] = [
    { value: 'all', label: t('all') },
    ...(gallery.rounds.length ? [{ value: 'rounds' as const, label: t('rounds') }] : []),
    ...(gallery.pictures.length || gallery.sounds.length ? [{ value: 'pictures' as const, label: t('players') }] : []),
    ...(gallery.chat.length ? [{ value: 'chat' as const, label: t('chat') }] : []),
    { value: 'results', label: t('results') },
  ];
  const shows = (value: Section) => section === 'all' || section === value;
  const busy = progress !== null;
  const saveAll = () => {
    setNote(null);
    void downloadAll(gallery, words, (done, total) => setProgress({ done, total }))
      .then(({ missing }) => setNote(missing ? t('someMissing', { count: missing }) : null), () => setNote(t('downloadFailed')))
      .finally(() => setProgress(null));
  };

  return <main className="gg-page ui-scheme">
    <header className="gg-head">
      {history.length > 1 && <Button kind="ghost" icon="arrow-left" aria={t('back')} onClick={() => history.back()} />}
      <span className="gg-title"><h1>{t('title', { title: gallery.title })}</h1>
        <small>{[t('played', { date: date(gallery.endedAt ?? gallery.startedAt) }), gallery.keptUntil && files ? t('keptUntil', { date: date(gallery.keptUntil) }) : null].filter(Boolean).join(' · ')}</small></span>
      <Button icon="download" label={t('downloadAll')} busy={busy} {...(progress ? { busyLabel: t('preparing', { done: progress.done, total: progress.total }) } : {})} onClick={saveAll} />
    </header>
    {note && <p className="gg-note" role="status"><Icon name="triangle-alert" size={16} />{note}</p>}
    {sections.length > 2 && <div className="gg-sections"><Segmented label={t('show')} options={sections} value={section} onChange={setSection} full={false} /></div>}
    {!files && !answers && shows('rounds') && <p className="gg-empty">{t('nothing')}</p>}

    {shows('rounds') && gallery.rounds.map(round => <section key={round.number} className="gg-section" aria-labelledby={`gg-round-${round.number}`}>
      <h2 id={`gg-round-${round.number}`}><span className="gg-count">{t('roundN', { number: round.number })}</span>{round.title}</h2>
      <Tiles sessionId={gallery.sessionId} items={round.items} />
    </section>)}
    {shows('pictures') && gallery.pictures.length > 0 && <section className="gg-section" aria-labelledby="gg-pictures"><h2 id="gg-pictures">{t('pictures')}</h2>
      <Tiles sessionId={gallery.sessionId} items={gallery.pictures} round /></section>}
    {shows('pictures') && gallery.sounds.length > 0 && <section className="gg-section" aria-labelledby="gg-sounds"><h2 id="gg-sounds">{t('sounds')}</h2>
      <Tiles sessionId={gallery.sessionId} items={gallery.sounds} /></section>}
    {shows('chat') && gallery.chat.length > 0 && <section className="gg-section" aria-labelledby="gg-chat"><h2 id="gg-chat">{t('chat')}</h2>
      <Tiles sessionId={gallery.sessionId} items={gallery.chat} /></section>}

    {shows('results') && <section className="gg-section gg-results" aria-labelledby="gg-results">
      <div className="gg-results-head"><h2 id="gg-results">{t('results')}</h2>
        <span className="gg-results-tools">
          {answers && <Button kind="secondary" size="sm" icon="file-text" label={t('writtenAnswers')} onClick={() => saveBlob(new Blob([answers], { type: 'text/plain;charset=utf-8' }), `${safeName(t('writtenAnswers'))}.txt`)} />}
          <Button kind="secondary" size="sm" icon="trophy" label={t('resultsFile')} onClick={() => saveBlob(new Blob([resultsPage(gallery, words)], { type: 'text/html;charset=utf-8' }), `${safeName(t('results'))}.html`)} />
        </span></div>
      <ol className="gg-standings">{gallery.results.players.map((row, index) => <li key={index}>
        <span className="gg-place">{row.place}</span><span className="gg-name">{row.name}</span><span className="gg-points">{t('pointsN', { points: (Number(row.amountMilli) / 1000).toLocaleString(language) })}</span></li>)}</ol>
      {gallery.results.teams.length > 0 && <><h3>{t('teams')}</h3><ol className="gg-standings">{gallery.results.teams.map((row, index) => <li key={index}>
        <span className="gg-place">{index + 1}</span><span className="gg-name">{row.name}</span><span className="gg-points">{t('pointsN', { points: (Number(row.amountMilli) / 1000).toLocaleString(language) })}</span></li>)}</ol></>}
      {gallery.results.awards.length > 0 && <><h3>{t('awards')}</h3><ul className="gg-awards">{gallery.results.awards.map((award, index) => <li key={index}>
        <span className="gg-award-icon" aria-hidden="true"><Icon name="trophy" size={16} /></span>
        <span className="gg-name"><strong>{award.title}</strong><small>{award.names.join(', ') || '—'}</small></span><span className="gg-points">{award.value}</span></li>)}</ul></>}
    </section>}
  </main>;
}

/** A grid of items: each with its picture, video, drawing, sound or text, who made it, and its own download. */
function Tiles({ sessionId, items, round = false }: { sessionId: string; items: readonly GalleryItem[]; round?: boolean }) {
  const t = useTexts('gallery'); const [saving, setSaving] = useState<string | null>(null);
  const save = (item: GalleryItem, index: number) => {
    setSaving(item.id);
    void itemBlob(sessionId, item).then(blob => saveBlob(blob, itemFileName(item, index)), () => undefined).finally(() => setSaving(null));
  };
  const files = items.filter(item => item.kind !== 'text');
  return <>
    {files.length > 0 && <ul className={`gg-tiles${round ? ' round' : ''}`}>{files.map((item, index) => <li key={item.id} className="gg-tile">
      <div className={`gg-media ${item.kind}`}>{item.kind === 'drawing' ? <StoredDrawing sessionId={sessionId} assetIds={item.assetIds ?? []} label={t('drawingBy', { name: item.by })} />
        : item.kind === 'video' ? <video src={assetUrl(sessionId, item.assetIds![0]!)} controls preload="metadata" playsInline aria-label={t('videoBy', { name: item.by })} />
        : item.kind === 'audio' ? <><Icon name={KIND_ICON.audio} size={28} /><audio src={assetUrl(sessionId, item.assetIds![0]!)} controls preload="none" aria-label={t('soundBy', { name: item.by })} /></>
        : <img src={assetUrl(sessionId, item.assetIds![0]!)} alt={t('pictureBy', { name: item.by })} loading="lazy" />}</div>
      <div className="gg-caption"><span title={item.by}>{item.by}</span>
        <Button kind="ghost" size="sm" icon="download" aria={t('downloadOne', { name: item.by })} busy={saving === item.id} onClick={() => save(item, index)} /></div>
    </li>)}</ul>}
    {items.some(item => item.kind === 'text') && <ul className="gg-texts">{items.filter(item => item.kind === 'text').map(item => <li key={item.id}>
      <p>{item.text}</p><small>{item.by}</small></li>)}</ul>}
  </>;
}
