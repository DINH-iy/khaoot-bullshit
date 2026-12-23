import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { defaultLook, type RoomSnapshot } from '@party/contracts';
import { StoredDrawing } from '../../drawing/drawing-view.js';
import { Avatar } from '../../players/avatar.js';
import { Icon } from '../../presentation/icons.js';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { ordinal } from '../../i18n/ordinal.js';
import { useReactions, type ReactionStore } from '../../room-extras/reactions.js';
import { assetUrl } from '../media-upload.js';
import { cardLengths, useCardIndex } from './card-clock.js';
import { ballotEntries, voteWinners, type ShowEntry } from './entries.js';
import './showcase.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const s = (key: TextKeyOf<'showcase'>, values?: Record<string, string | number>) => translate('showcase', key, values);
/** A video that has not started playing this long after its card came on is skipped (page 41). */
export const VIDEO_WAIT_MS = 8_000;

const BY: Record<ShowEntry['kind'], TextKeyOf<'showcase'>> = { image: 'pictureBy', gif: 'gifBy', video: 'videoBy', drawing: 'drawnBy', text: 'writtenBy' };
/** “0:12”: a video's length on its badge. */
export const clock = (ms: number) => { const seconds = Math.round(ms / 1000); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };
const label = (entry: ShowEntry) => entry.unnamed ? s(BY[entry.kind]).replace(/\s*$/, '') : `${s(BY[entry.kind])} ${entry.name}`;

/** The maker's face: their character, or the team's colour with its first letter. */
export function MakerFace({ state, entry, size }: { state: RoomSnapshot; entry: ShowEntry; size: number }) {
  if (entry.playerId && !entry.teamId) return <Avatar look={state.players.find(player => player.id === entry.playerId)?.look ?? defaultLook(entry.playerId)} size={size} />;
  const color = state.view.stage?.teams?.teams.find(team => team.teamId === entry.teamId)?.color ?? state.view.teamStandings.find(team => team.teamId === entry.teamId)?.color;
  return <span className="so-team-face" aria-hidden="true" style={{ width: size, height: size, background: color ?? undefined }}>{entry.name.slice(0, 1).toUpperCase()}</span>;
}

/** What the maker made, filling its frame: the picture, GIF or drawing whole, a written answer as text, a video still. */
export function MadeThing({ sessionId, entry, still = false }: { sessionId: string; entry: ShowEntry; still?: boolean }) {
  if (entry.sample) return entry.sample;
  if (entry.kind === 'text') return <span className="so-text">{entry.text}</span>;
  if (!entry.assetId) return null;
  if (entry.kind === 'drawing') return <StoredDrawing sessionId={sessionId} assetIds={[entry.assetId]} label={label(entry)} />;
  // A still of a video: its first frame (the browser loads only that much).
  if (entry.kind === 'video') return <video src={`${assetUrl(sessionId, entry.assetId)}#t=0.1`} muted playsInline preload="metadata" aria-label={label(entry)} {...(still ? { tabIndex: -1 } : {})} />;
  return <img src={assetUrl(sessionId, entry.assetId)} alt={label(entry)} loading="lazy" />;
}

/** The small marks on a tile: a video's length (▶ 0:12) or GIF. */
export function KindBadge({ entry }: { entry: ShowEntry }) {
  if (entry.kind === 'video') return <span className="so-badge so-badge-kind"><Icon name="play" size={11} />{entry.durationMs ? clock(entry.durationMs) : s('video')}</span>;
  if (entry.kind === 'gif') return <span className="so-badge so-badge-kind">GIF</span>;
  return null;
}

/**
 * A video card on the shared screen (page 41, “a video plays”): it plays once, with its own bar (pause, time, progress,
 * length, sound). Until it plays it shows that it is loading; one that has not played after 8 s is reported (`onFailed`)
 * so the room skips it.
 */
function CardVideo({ sessionId, entry, onFailed }: { sessionId: string; entry: ShowEntry; onFailed?: (() => void) | undefined }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false); const [started, setStarted] = useState(false);
  const [time, setTime] = useState(0); const [length, setLength] = useState((entry.durationMs ?? 0) / 1000); const [muted, setMuted] = useState(false);
  useEffect(() => {
    const element = video.current; if (!element) return;
    // A screen that may not play sound by itself still plays the video, without sound.
    element.play().catch(() => { element.muted = true; setMuted(true); element.play().catch(() => undefined); });
  }, []);
  useEffect(() => {
    if (started || !onFailed) return;
    const timer = setTimeout(onFailed, VIDEO_WAIT_MS);
    return () => clearTimeout(timer);
  }, [started, onFailed]);
  const toggle = () => { const element = video.current; if (!element) return; if (element.paused) void element.play().catch(() => undefined); else element.pause(); };
  return <>
    <video ref={video} src={assetUrl(sessionId, entry.assetId!)} playsInline preload="auto" aria-label={label(entry)}
      onPlaying={() => { setPlaying(true); setStarted(true); }} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
      onTimeUpdate={event => setTime(event.currentTarget.currentTime)} onLoadedMetadata={event => { if (Number.isFinite(event.currentTarget.duration)) setLength(event.currentTarget.duration); }} />
    {started ? <div className="so-video-bar">
      <button type="button" className="so-video-button" aria-label={s(playing ? 'pause' : 'play')} onClick={toggle}><Icon name={playing ? 'pause' : 'play'} size={22} /></button>
      <span className="so-video-time">{clock(time * 1000)}</span>
      <span className="so-video-track" aria-hidden="true"><span style={{ width: `${length ? Math.min(100, time / length * 100) : 0}%` }} /></span>
      <span className="so-video-time">{clock(length * 1000)}</span>
      <button type="button" className="so-video-button" aria-pressed={!muted} aria-label={s('sound')} onClick={() => { const element = video.current; if (element) { element.muted = !element.muted; setMuted(element.muted); } }}>
        <Icon name={muted ? 'volume-x' : 'volume-2'} size={22} /></button>
    </div> : <div className="so-video-wait" role="status">
      <span className="so-spinner" aria-hidden="true" />
      <strong>{entry.unnamed ? s('videoLoadingPlain') : s('videoLoading', { name: entry.name })}</strong>
      {onFailed && <span className="so-video-skip"><Icon name="skip-forward" size={16} />{s('videoSkips', { seconds: VIDEO_WAIT_MS / 1000 })}</span>}
    </div>}
  </>;
}

/** Reactions from the phones float up beside the picture while it is on (page 41). */
function Floats({ store }: { store?: ReactionStore | undefined }) {
  const items = useReactions(store);
  return <div className="so-floats" aria-hidden="true">{items.slice(-8).filter(item => item.kind === 'emoji' || item.kind === 'sticker').map(item =>
    <span key={item.id} className={`so-float${item.kind === 'sticker' ? ' sticker' : ''}`} style={{ '--so-x': `${(item.id * 37) % 120}` } as CSSProperties}>{item.value}</span>)}</div>;
}

/** Who made it and what it got, beside the big picture: the byline, face and name, their caption, and a gold pill. */
function MakerSide({ state, entry, line, pill }: { state: RoomSnapshot; entry: ShowEntry; line: string; pill: string }) {
  return <div className="so-side">
    {!entry.unnamed && <><span className="so-byline">{line}</span>
      <span className="so-maker"><MakerFace state={state} entry={entry} size={58} /><strong>{entry.name}</strong></span></>}
    {entry.caption && <span className="so-caption">“{entry.caption}”</span>}
    {pill && <span className="so-pill">{pill}</span>}
  </div>;
}

/** The pill under a card: what it earned and its place (“+6 · 2nd”), or a vote's votes (“+600 · 4 votes”). */
function cardPill(entry: ShowEntry): string {
  const votes = entry.votes === null ? '' : s(entry.votes === 1 ? 'voteOne' : 'votesN', { count: entry.votes });
  const place = entry.votes === null && entry.gained && entry.place ? ordinal(entry.place) : '';
  return [entry.gained, votes || place].filter(Boolean).join(' · ');
}

/**
 * Shared screen, one by one (page 41: a picture, a drawing, a video): the thing big, who made it beside it, a dot per
 * card under it, and the phones' reactions floating up. Cards slide in from the side they come from.
 */
export function ShowcaseCards({ state, stage, entries, offset, title, reactions, onCardFailed }: { state: RoomSnapshot; stage: Stage; entries: ShowEntry[]; offset: number; title: string;
  reactions?: ReactionStore | undefined; onCardFailed?: ((cardId: string) => void) | undefined }) {
  const index = useCardIndex(stage.resultCards, cardLengths(stage.resultCards, entries.map(entry => entry.kind === 'video' ? entry.durationMs ?? undefined : undefined)), offset);
  const entry = entries[index];
  const [slide, setSlide] = useState<{ index: number; leaving: number | null; forward: boolean }>({ index, leaving: null, forward: true });
  useEffect(() => {
    if (index === slide.index) return;
    setSlide({ index, leaving: slide.index, forward: index > slide.index });
    const timer = setTimeout(() => setSlide(current => ({ ...current, leaving: null })), 560);
    return () => clearTimeout(timer);
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!entry) return null;
  // Only a show the host steps through skips a video by itself; a timed show moves on anyway.
  const manual = stage.resultCards?.mode === 'manual';
  const card = (shown: ShowEntry, phase: 'now' | 'leaving') => <div className="so-card" key={shown.key} data-slide={phase} aria-hidden={phase === 'leaving' || undefined}>
    <div className={`so-big kind-${shown.kind}`}>
      {shown.kind === 'video' && phase === 'now' ? <CardVideo sessionId={state.view.sessionId} entry={shown} onFailed={manual && onCardFailed ? () => onCardFailed(shown.key) : undefined} />
        : <MadeThing sessionId={state.view.sessionId} entry={shown} still />}
      {shown.kind === 'gif' && <span className="so-badge so-badge-gif">GIF</span>}
    </div>
    <MakerSide state={state} entry={shown} line={s(BY[shown.kind])} pill={cardPill(shown)} />
  </div>;
  const leaving = slide.leaving !== null && slide.leaving !== index ? entries[slide.leaving] : undefined;
  return <div className="so-screen so-one" role="region" aria-label={translate('play', 'roundResults')}>
    <div className="q-screen-head so-head"><p className="q-screen-chip">{title}</p><p className="q-screen-chip so-count" role="status">{s('cardOf', { current: index + 1, total: entries.length })}</p></div>
    <div className="so-track" data-direction={slide.forward ? 'forward' : 'back'}>{leaving && card(leaving, 'leaving')}{card(entry, 'now')}<Floats store={reactions} /></div>
    <div className="so-dots" aria-hidden="true">{entries.map((item, at) => <span key={item.key} data-state={at === index ? 'now' : at < index ? 'seen' : undefined} />)}</div>
  </div>;
}

/** The kind of things on the wall, for its title: pictures, drawings, uploads or answers. */
function wallWord(entries: readonly ShowEntry[]): TextKeyOf<'showcase'> {
  if (entries.every(entry => entry.kind === 'drawing')) return 'everyoneDrawings';
  if (entries.every(entry => entry.kind === 'image' || entry.kind === 'gif')) return 'everyonePictures';
  if (entries.some(entry => entry.kind === 'text')) return 'everyoneAnswers';
  return 'everyoneUploads';
}
/** Columns for the wall: five across for up to ten, more as the room grows, so every tile stays on screen. */
export const wallColumns = (count: number) => count <= 4 ? Math.max(1, count) : count <= 10 ? 5 : count <= 18 ? 6 : count <= 32 ? 8 : 10;

/**
 * Shared screen, all at once (page 41, “the wall with places”): every tile with who made it and its points under it;
 * the best three wear a medal and the first a gold ring. `numbered` is the vote's ballot: numbers, no names.
 */
export function ShowcaseWall({ state, entries, chip, kicker, title, numbered = false, foot }: { state: RoomSnapshot; entries: ShowEntry[]; chip?: string; kicker: string; title?: string; numbered?: boolean; foot?: ReactNode }) {
  const columns = wallColumns(entries.length);
  return <div className="so-screen so-wall" role="region" aria-label={translate('play', 'roundResults')}>
    {chip && <div className="q-screen-head so-head"><p className="q-screen-chip">{chip}</p></div>}
    <div className="so-wall-head"><span className="so-kicker">{kicker}</span><h2 className="so-wall-title">{title ?? s(wallWord(entries))}</h2></div>
    <ul className="so-wall-grid" style={{ '--so-columns': columns, '--so-rows': Math.ceil(entries.length / columns) } as CSSProperties}>{entries.map((entry, index) => {
      const medal = !numbered && entry.place !== null && entry.place <= 3 ? entry.place : null;
      return <li key={entry.key} className="so-tile" data-first={medal === 1 || undefined}>
        <div className={`so-tile-pic kind-${entry.kind}`}><MadeThing sessionId={state.view.sessionId} entry={entry} still />
          {numbered && <span className="so-badge so-num">{index + 1}</span>}
          <KindBadge entry={entry} />
          {medal && <span className={`so-medal place-${medal}`} aria-label={s('placeN', { place: ordinal(medal) })}>{medal}</span>}</div>
        {!numbered && <span className="so-tile-by">{!entry.unnamed && <><MakerFace state={state} entry={entry} size={24} /><span className="so-tile-name">{entry.name}</span></>}
          {(entry.votes !== null ? entry.votes > 0 : entry.gained) && <b>{entry.votes !== null ? s(entry.votes === 1 ? 'voteOne' : 'votesN', { count: entry.votes }) : entry.gained}</b>}</span>}
      </li>; })}</ul>
    {foot}
  </div>;
}

/**
 * Shared screen, the vote's winner (page 41): the revealed vote opens on the answer with the most votes, big, with a
 * gold ring, who made it, their caption and its votes and points; answers that tie for first stand side by side.
 */
export function VoteWinner({ state, entries, title, reactions }: { state: RoomSnapshot; entries: ShowEntry[]; title: string; reactions?: ReactionStore | undefined }) {
  const winners = voteWinners(entries).slice(0, 3);
  if (!winners.length) return null;
  return <div className="so-screen so-one so-winner" role="region" aria-label={s('mostVotes')}>
    <div className="q-screen-head so-head"><p className="q-screen-chip">{s('theVote', { title })}</p></div>
    <div className="so-track"><div className="so-card" data-count={winners.length}>
      {winners.length === 1 ? <>
        <div className={`so-big kind-${winners[0]!.kind} is-winner`}><MadeThing sessionId={state.view.sessionId} entry={winners[0]!} /></div>
        <MakerSide state={state} entry={winners[0]!} line={`${s('mostVotes')} 👑`} pill={[s(winners[0]!.votes === 1 ? 'voteOne' : 'votesN', { count: winners[0]!.votes ?? 0 }), winners[0]!.gained].filter(Boolean).join(' · ')} />
      </> : winners.map(winner => <figure key={winner.key} className="so-tie">
        <div className={`so-big kind-${winner.kind} is-winner`}><MadeThing sessionId={state.view.sessionId} entry={winner} /></div>
        <figcaption><span className="so-maker"><MakerFace state={state} entry={winner} size={40} /><strong>{winner.name}</strong></span>
          <span className="so-pill">{[s(winner.votes === 1 ? 'voteOne' : 'votesN', { count: winner.votes ?? 0 }), winner.gained].filter(Boolean).join(' · ')}</span></figcaption>
      </figure>)}
    </div><Floats store={reactions} /><span className="so-confetti" aria-hidden="true"><span>🎉</span><span>👑</span><span>🎉</span></span></div>
  </div>;
}

/**
 * Shared screen while a vote on pictures is open (page 41, “vote: numbered, no names”): every entry numbered as the
 * phones number them, and along the foot who has voted (faded: not yet) and that names come after the vote.
 */
export function PictureVoteScreen({ state, stage, title }: { state: RoomSnapshot; stage: Stage; title: string }) {
  const voted = new Set(stage.answeredIds ?? []);
  const faces = [...state.players].sort((a, b) => Number(voted.has(b.id)) - Number(voted.has(a.id))).slice(0, 12);
  return <ShowcaseWall state={state} entries={ballotEntries(stage)} numbered chip={title} kicker={s('voteKicker', { title })} title={s('voteTitle')}
    foot={<p className="so-vote-foot" role="status"><span className="so-vote-faces" aria-hidden="true">{faces.map(player =>
      <Avatar key={player.id} look={player.look} size={26} {...(voted.has(player.id) ? {} : { className: 'is-waiting' })} />)}</span>
      <span>{s('votedFoot', { count: stage.submittedCount, total: stage.eligibleCount })}</span></p>} />;
}
