import { useReactions, type ReactionStore } from '../room-extras/reactions.js';
import { PagedResultList } from '../ui/paged-result-list.js';
import { scoreboardLayout } from '../ui/growing-lists.js';
import { Dropdown } from '../ui/dropdown.js';
import { useText } from '../presentation/look.js';
import { cloneElement, isValidElement, useEffect, useState, type ReactNode } from 'react';
import type { GeoRevealAction, GraphPlaybackAction, MinigameSettings, RoomSnapshot } from '@party/contracts';
import { MediaView } from './media-upload.js';
import { BallotContent, SavedVoteBadge, savedVote } from './vote.js';
import { TeamStandings, teamName } from './teams.js';
import { OwnVerdict } from './answer-checks.js';
import { GraphReplayControls } from '../minigames/draw-the-graph/replay-controls.js';
import { GeoScreenReveal } from '../minigames/where-in-the-world/screen-reveal.js';
import { GeoPlayReveal } from '../minigames/where-in-the-world/reveal-modes.js';
import { MinigamePhoneResult } from '../minigames/shared/phone-result.js';
import { MinigameResults } from '../minigames/shared/shared-result.js';
import { MinigamePodium } from '../minigames/shared/frame/screen-frame.js';
import { MinigameTeamPodium, teamScored } from '../minigames/shared/frame/team-frame.js';
import { minigameResult } from '../minigames/shared/result-label.js';
// Minigames whose result is one number (taps, ms, a time): the shared screen shows the kit's podium.
const PODIUM_GAMES = new Set<string>(['tap-race', 'reaction', 'clap-beat', 'speed-run', 'brick-rally', 'stop-clock']);
// Perfect circle keeps its own board: the circles themselves are the result.
import { StoredDrawing } from '../drawing/drawing-view.js';
import { Icon } from '../presentation/icons.js';
import { Avatar } from '../players/avatar.js';
import { translate, useTexts, type TextKeyOf } from '../i18n/texts.js';
import { ordinal } from '../i18n/ordinal.js';
const p = (key: TextKeyOf<'play'>, values?: Record<string, string | number>) => translate('play', key, values);
import { defaultLook, MINIGAMES, voteChoices } from '@party/contracts';
import { PhonePoints, PhoneUpload, PhoneVerdict, pointsReveal, RevealTiles } from './reveal-stage.js';
import { NumberReveal } from './number-input.js';
import { LookText } from '../presentation/look-text.js';
import { cardMarks, roomStage } from './result-cards.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra: Record<string, unknown>) => void;

export function RoundResultsCard({ title, label, hideHeading = false, children }: { title: string; label?: string; hideHeading?: boolean; children: ReactNode }) {
  return <div className="results round-results" role={label ? 'region' : undefined} aria-label={label}>
    {!hideHeading && <header className="results-head"><span aria-hidden="true"><Icon name="trophy" /></span><h3>{title}</h3></header>}
    {children}
  </div>;
}

export function OwnRoundPoints({ message, points }: { message: string; points?: string | undefined }) {
  // The phone's own result as page 37's result card: an icon, what happened, the points in a pill.
  return <p role="status" className={`results-own${points !== undefined ? ' earned' : ''}`}>
    <span className="results-own-icon" aria-hidden="true"><Icon name={points !== undefined ? 'trophy' : 'minus'} size={26} /></span>
    <span className="results-own-text">{message}</span>
    {points !== undefined && <strong className="results-points-large" aria-hidden="true">{points.startsWith('−') ? points : `+${points}`}</strong>}
  </p>;
}

export function CorrectRoundAnswer({ children }: { children: ReactNode }) {
  return <p className="result-answer"><Icon name="check" />{children}</p>;
}

/** Exact fixed-point display: 1,000 milli-points are one point. No floating point. */
export function formatPoints(milli: string): string {
  const negative = milli.startsWith('-'); const digits = (negative ? milli.slice(1) : milli).padStart(4, '0');
  const fraction = digits.slice(-3).replace(/0+$/, '');
  return `${negative ? '−' : ''}${digits.slice(0, -3)}${fraction ? `.${fraction}` : ''}`;
}
/** Whole points typed by the host, as an exact milli-point string, or null when unusable. */
export function pointsToMilli(text: string, allowNegative: boolean): string | null {
  const match = /^(-?)(\d{1,8})$/.exec(text.trim());
  if (!match || (match[1] && !allowNegative)) return null;
  const whole = match[2]!.replace(/^0+(?=\d)/, '');
  return whole === '0' ? '0' : `${match[1]}${whole}000`;
}
const nameOf = (state: RoomSnapshot, playerId: string) => state.players.find(player => player.id === playerId)?.displayName ?? p('formerPlayer');

function PointsFold({ folded, label, children }: { folded: boolean; label: string; children: React.ReactNode }) {
  return folded ? <details className="results-more"><summary>{label}</summary>{children}</details> : <>{children}</>;
}

/** Which result card shows now: the host's step, or the time since the reveal in a timed show. */
function useCardIndex(mode: Stage['resultCards'], count: number, offset: number): number {
  const [time, setTime] = useState(() => Date.now());
  useEffect(() => {
    if (!mode || typeof mode.mode !== 'number') return;
    const start = Date.parse(mode.revealedAt); const interval = Number(mode.mode) * 1000; let timer: ReturnType<typeof setTimeout>;
    const schedule = () => { const now = Date.now(); setTime(now); const next = (Math.floor(Math.max(0, now + offset - start) / interval) + 1) * interval;
      if (next < count * interval) timer = setTimeout(schedule, Math.max(30, start + next - now - offset)); };
    schedule(); return () => clearTimeout(timer);
  }, [mode?.mode, mode?.revealedAt, offset, count]);
  if (!mode || !count) return 0;
  return Math.min(count - 1, mode.mode === 'manual' ? mode.index : Math.max(0, Math.floor((time + offset - Date.parse(mode.revealedAt)) / (mode.mode * 1000))));
}

/** What a player or team got this round, as “+3”, or '' for nothing; a team's entry shows its team's points (owner, 17 Dec 2026). */
function pointsGained(reveal: NonNullable<Stage['reveal']>, playerId: string | null | undefined, teamId?: string | null): string {
  const award = teamId ? reveal.teamAwards.find(row => row.teamId === teamId) : playerId ? reveal.awards.find(row => row.playerId === playerId) : undefined;
  return award && award.amountMilli !== '0' ? `${award.amountMilli.startsWith('-') ? '' : '+'}${formatPoints(award.amountMilli)}` : '';
}

/** `unnamed`: the host left this card's maker off the screen (page 40, “Name on screen”). */
export type CardEntry = { key: string; content: ReactNode; by: 'drawnBy' | 'sentBy' | 'writtenBy'; name: string; playerId?: string | null | undefined; text?: string | undefined; meta: string; unnamed?: boolean };
/**
 * Shared screen, results one card at a time (board RTv_cards): the answer large on the left, who made it and what it
 * earned on the right, a dot per card under it.
 */
export function ResultCardBoard({ state, stage, entries, offset, title }: { state: RoomSnapshot; stage: Stage; entries: CardEntry[]; offset: number; title: string }) {
  const index = useCardIndex(stage.resultCards, entries.length, offset); const entry = entries[index];
  const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);
  // A slideshow (owner, 17 Dec 2026): the card that was on screen slides out while the next slides in, from the side it comes from.
  const [slide, setSlide] = useState<{ index: number; leaving: number | null; forward: boolean }>({ index, leaving: null, forward: true });
  useEffect(() => {
    if (index === slide.index) return;
    setSlide({ index, leaving: slide.index, forward: index > slide.index });
    const timer = setTimeout(() => setSlide(current => ({ ...current, leaving: null })), 560);
    return () => clearTimeout(timer);
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!entry) return null;
  const card = (shown: CardEntry, phase: 'now' | 'leaving') => {
    const look = shown.playerId ? state.players.find(player => player.id === shown.playerId)?.look ?? defaultLook(shown.playerId) : null;
    return <div className="card-board-main" key={shown.key} data-slide={phase} aria-hidden={phase === 'leaving' || undefined}>
      <div className={`card-board-picture${shown.text !== undefined ? ' is-text' : ''}`}>{shown.content}</div>
      {(!shown.unnamed || shown.meta) && <div className="card-board-by">{!shown.unnamed && <><span className="card-board-label">{r(shown.by)}</span>
        <span className="card-board-name">{look && <Avatar look={look} size={56} />}<strong>{shown.name}</strong></span></>}
        {shown.meta && <span className="card-board-meta">{shown.meta}</span>}</div>}
    </div>;
  };
  const leaving = slide.leaving !== null && slide.leaving !== index ? entries[slide.leaving] : undefined;
  return <div className="card-board" role="region" aria-label={p('roundResults')}>
    <div className="q-screen-head"><p className="q-screen-chip">{title}</p>
      <p className="s-count" role="status">{r('cardOf', { current: index + 1, total: entries.length })}{stage.resultCards?.mode === 'manual' ? ` · ${r('hostClicksOn')}` : ''}</p></div>
    <div className="card-board-track" data-direction={slide.forward ? 'forward' : 'back'}>{leaving && card(leaving, 'leaving')}{card(entry, 'now')}</div>
    <div className="card-board-dots" aria-hidden="true">{entries.map((item, at) => <span key={item.key} data-state={at === index ? 'now' : at < index ? 'seen' : undefined} />)}</div>
  </div>;
}

/** Shared screen, every upload or drawing at once: a gallery of pictures, each with who made it (and its points) under it. */
export function GalleryBoard({ state, title, tiles }: { state: RoomSnapshot; title: string; tiles: { key: string; name: string; playerId?: string | null | undefined; meta: string; content: ReactNode; unnamed?: boolean }[] }) {
  const columns = tiles.length <= 1 ? 1 : tiles.length <= 4 ? 2 : tiles.length <= 9 ? 3 : 4;
  return <div className="card-board gallery-board" role="region" aria-label={p('roundResults')}>
    <div className="q-screen-head"><p className="q-screen-chip">{title}</p></div>
    <ul className="gallery-board-grid" style={{ '--gallery-columns': columns } as React.CSSProperties}>{tiles.map(tile => {
      const look = tile.playerId ? state.players.find(player => player.id === tile.playerId)?.look ?? defaultLook(tile.playerId) : null;
      return <li key={tile.key}><div className="card-board-picture">{tile.content}</div>
        {(!tile.unnamed || tile.meta) && <span className="gallery-board-by">{!tile.unnamed && <>{look && <Avatar look={look} size={36} />}<strong>{tile.name}</strong></>}{tile.meta && <b>{tile.meta}</b>}</span>}</li>; })}</ul>
  </div>;
}

function ResultSequence({ mode, items, offset, canAdvance, onNext, disabled }: {
  mode: Stage['resultCards']; items: ReactNode[]; offset: number; canAdvance: boolean; onNext?: () => void; disabled: boolean;
}) {
  const t = useTexts('roundControls');
  const [time, setTime] = useState(() => Date.now());
  useEffect(() => {
    if (!mode || typeof mode.mode !== 'number') return;
    const start = Date.parse(mode.revealedAt);
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const now = Date.now();
      setTime(now);
      const elapsed = Math.max(0, now + offset - start);
      const interval = Number(mode.mode) * 1000;
      const next = (Math.floor(elapsed / interval) + 1) * interval;
      if (next < items.length * interval) timer = setTimeout(schedule, Math.max(30, start + next - now - offset));
    };
    schedule();
    return () => clearTimeout(timer);
  }, [mode?.mode, mode?.revealedAt, offset, items.length]);
  if (!mode || !items.length) return items;
  const index = Math.min(items.length - 1, mode.mode === 'manual' ? mode.index
    : Math.max(0, Math.floor((time + offset - Date.parse(mode.revealedAt)) / (mode.mode * 1000))));
  const active = items[index];
  const card = isValidElement<{ className?: string }>(active) ? cloneElement(active, { className: [active.props.className, 'result-card-current'].filter(Boolean).join(' ') }) : active;
  return <>{card}<li className="result-card-controls">
    <span role="status">{t('cardNumber', { current: index + 1, total: items.length })}</span>
    {mode.mode === 'manual' && canAdvance && index + 1 < items.length && <button type="button" disabled={disabled} onClick={onNext}>{t('nextCard')}</button>}
  </li></>;
}

/** `board`: the shared screen shows a revealed question in the redesign's layout (reveal-stage.tsx) instead of the list of rows. */
export function StageResults({ state, stage: given, offset = 0, onNext, onGraphPlayback, onGeoReveal, disabled = false, board = false, cardTitle }: { state: RoomSnapshot; stage: Stage; offset?: number; onNext?: (() => void) | undefined; onGraphPlayback?: (action: GraphPlaybackAction) => void; onGeoReveal?: (action: GeoRevealAction) => void; disabled?: boolean; board?: boolean; cardTitle?: string }) {
  const t = useText();
  // The host's copy of the screen shows the result cards as the room gets them (page 40: skipped and hidden ones left out).
  const stage = state.role === 'host' ? roomStage(given) : given;
  const reveal = stage.reveal; if (!reveal) return null;
  const answer = reveal.answer; const input = stage.input;
  const saved = voteChoices(savedVote(state));
  const cards = (items: ReactNode[]) => <ResultSequence mode={stage.resultCards} items={items} offset={offset} canAdvance={Boolean(onNext && state.view.status === 'RUNNING' && (state.role === 'host' || state.hostPhone))} {...(onNext ? { onNext } : {})} disabled={disabled} />;
  const label = (key: string) => input?.kind === 'choice' ? input.options.find(option => option.key === key)?.label ?? key : input?.kind === 'order' ? input.items.find(item => item.key === key)?.label ?? key : key;
  const own = state.selfPlayerId ? reveal.awards.find(award => award.playerId === state.selfPlayerId) : undefined;
  if (answer?.kind === 'minigame') {
    const label = p('roundResults');
    if (state.role === 'player') return <MinigamePhoneResult stage={stage} state={state} answer={answer} reveal={reveal} label={label} offset={offset} />;
    // Where in the world?: the reveal on the globe, in three steps the host moves (page 42).
    if (answer.game === 'where-in-the-world' && ['flag', 'shape', 'neighbours', 'hot-cold', 'paint'].includes(String((stage.minigame?.settings as { play?: string } | undefined)?.play))) return <GeoPlayReveal state={state} stage={stage} answer={answer} offset={offset} />;
    if (answer.game === 'where-in-the-world') return <GeoScreenReveal state={state} stage={stage} answer={answer} offset={offset} onAction={onGeoReveal} disabled={disabled || state.view.status !== 'RUNNING'} />;
    // The game kit's result on the shared screen (board MgTvResult): a podium and places 4–9, for games whose result is one number.
    const settings = (stage.minigame?.settings ?? MINIGAMES[answer.game].defaults) as MinigameSettings;
    const format = (value: number | null) => value === null ? '—' : answer.game === 'tap-race' ? translate('minigame-kit', 'tapsN', { count: value }) : minigameResult(answer.game, value, settings, true);
    // In teams (board MgTvTeamResult): the teams on steps, each with its score and what each member got.
    if (board && PODIUM_GAMES.has(answer.game) && teamScored(stage) && answer.entries.some(entry => !entry.playerId && entry.teamId && entry.place !== null))
      return <section className="results-card mg-results-board" aria-label={label}><MinigameTeamPodium stage={stage} answer={answer} format={format} /></section>;
    if (board && PODIUM_GAMES.has(answer.game) && !stage.teams && answer.entries.some(entry => entry.playerId && entry.place !== null)) {
      return <section className="results-card mg-results-board" aria-label={label}><MinigamePodium state={state} stage={stage} answer={answer}
        format={value => value === null ? '—' : answer.game === 'tap-race' ? translate('minigame-kit', 'tapsN', { count: value }) : minigameResult(answer.game, value, settings)} /></section>;
    }
    return <RoundResultsCard title={t('results.title')} label={label} hideHeading>
      {state.role === 'host' && stage.graphPlayback && onGraphPlayback && <GraphReplayControls
        playback={stage.graphPlayback} offset={offset} onAction={onGraphPlayback} disabled={disabled || state.view.status !== 'RUNNING'} />}
      <MinigameResults state={state} stage={stage} reveal={reveal} answer={answer} offset={offset} />
    </RoundResultsCard>;
  }
  if (board && answer?.kind === 'choice') return <RevealTiles state={state} stage={stage} answer={answer} />;
  if (board && answer?.kind === 'number' && answer.answer !== null) return <NumberReveal state={state} stage={stage} answer={answer} board />;
  const unnamed = cardMarks(stage).unnamed;
  if (board && stage.resultCards && answer && (answer.kind === 'drawing' || answer.kind === 'media' || answer.kind === 'vote')) {
    const gained = (playerId: string | null | undefined, teamId?: string | null) => pointsGained(reveal, playerId, teamId);
    const votes = (count: number) => translate('room', count === 1 ? 'votesOne' : 'votesN', { count });
    const entries: CardEntry[] = answer.kind === 'drawing' ? answer.entries.map(entry => { const name = entry.teamId ? teamName(state, entry.teamId) : nameOf(state, entry.playerId ?? '');
        return { key: entry.assetId, by: 'drawnBy' as const, name, playerId: entry.playerId, unnamed: unnamed.has(entry.assetId), meta: gained(entry.playerId, entry.teamId), content: <StoredDrawing sessionId={state.view.sessionId} assetIds={[entry.assetId]} label={p('drawingBy', { name })} /> }; })
      : answer.kind === 'media' ? answer.entries.map(entry => ({ key: entry.assetId, by: 'sentBy' as const, name: nameOf(state, entry.playerId), playerId: entry.playerId, unnamed: unnamed.has(entry.assetId), meta: gained(entry.playerId),
        content: <MediaView sessionId={state.view.sessionId} media={entry} label={p('uploadFrom', { name: nameOf(state, entry.playerId) })} /> }))
      : answer.entries.flatMap(row => { const found = stage.ballot?.find(candidate => candidate.submissionId === row.submissionId); if (!found) return [];
        const name = row.teamId ? teamName(state, row.teamId) : row.playerId ? nameOf(state, row.playerId) : p('formerPlayer'); const kind = found.content.kind;
        return [{ key: row.submissionId, by: kind === 'text' ? 'writtenBy' as const : kind === 'drawing' ? 'drawnBy' as const : 'sentBy' as const, name, playerId: row.playerId, unnamed: unnamed.has(row.submissionId), ...(kind === 'text' ? { text: found.content.text } : {}),
          meta: [gained(row.playerId, row.teamId), stage.voteMode === 'ranked' ? '' : votes(row.votes)].filter(Boolean).join(' · '), content: <BallotContent sessionId={state.view.sessionId} entry={found} label={p('entryFrom', { name })} /> }]; });
    if (entries.length) return <ResultCardBoard state={state} stage={stage} entries={entries} offset={offset} title={cardTitle ?? ''} />;
  }
  if (board && answer && (answer.kind === 'drawing' || answer.kind === 'media') && answer.entries.length) {
    const gained = (playerId: string | null | undefined, teamId?: string | null) => pointsGained(reveal, playerId, teamId);
    const tiles = answer.kind === 'drawing' ? answer.entries.map(entry => { const name = entry.teamId ? teamName(state, entry.teamId) : nameOf(state, entry.playerId ?? '');
        return { key: entry.assetId, name, playerId: entry.playerId, unnamed: unnamed.has(entry.assetId), meta: gained(entry.playerId, entry.teamId), content: <StoredDrawing sessionId={state.view.sessionId} assetIds={[entry.assetId]} label={p('drawingBy', { name })} /> }; })
      : answer.entries.map(entry => ({ key: entry.assetId, name: nameOf(state, entry.playerId), playerId: entry.playerId, unnamed: unnamed.has(entry.assetId), meta: gained(entry.playerId),
        content: <MediaView sessionId={state.view.sessionId} media={entry} label={p('uploadFrom', { name: nameOf(state, entry.playerId) })} /> }));
    return <GalleryBoard state={state} title={cardTitle ?? ''} tiles={tiles} />;
  }
  // On a phone, a question with a right answer: your own result first (boards RPhone_right, RPhone_wrong); the rest folds under it.
  const verdict = state.role === 'player' && answer?.kind === 'choice' && answer.correctChoiceKey !== null ? answer : null;
  // Ordering, writing, drawing, a vote or a challenge on a phone: your points first, the same way (reveal-stage.tsx, PhonePoints).
  const ownPoints = state.role === 'player' && !verdict && pointsReveal(stage, true);
  // A picture or video round on a phone: your own upload first, the others folded under it (as a question's verdict).
  const upload = state.role === 'player' && answer?.kind === 'media' ? answer : null;
  const foldLabel = upload ? translate('room', 'uploadEveryone') : t('results.points');
  const teamsOnly = (state.role === 'display' || board) && reveal.teamAwards.length > 0;
  const everyone = (children: ReactNode) => verdict || ownPoints || (upload && upload.entries.some(entry => entry.playerId !== state.selfPlayerId)) ? <details className="results-more r-more" open={!state.screenConnected}><summary>{foldLabel}<Icon name="chevron-down" size={18} /></summary>{children}</details>
    : upload ? null : children;
  // No “Results” heading over a round's results anywhere (owner, 16 Dec 2026): the screen's own title says what it is.
  return <RoundResultsCard title={t('results.title')} label={p('roundResults')} hideHeading>
    {verdict && <PhoneVerdict state={state} stage={stage} answer={verdict} />}
    {ownPoints && <PhonePoints state={state} stage={stage} />}
    {upload && <PhoneUpload state={state} stage={stage} answer={upload} />}
    {/* On a phone your own result comes first, big: that is what you look for. */}
    {!verdict && !ownPoints && state.role === 'player' && stage.input?.kind !== 'media' && <OwnRoundPoints points={own ? formatPoints(own.amountMilli) : undefined}
      message={own ? t('results.earned', { points: formatPoints(own.amountMilli) }) : t('results.nothing')} />}
    <OwnVerdict state={state} stage={stage} />
    {everyone(<>
    {answer?.kind === 'choice' && <>
      {answer.correctChoiceKey && <CorrectRoundAnswer>{t('results.correct', { answer: label(answer.correctChoiceKey) })}</CorrectRoundAnswer>}
      <ul className="plain-list answer-bars">{answer.counts.map(row => { const total = answer.counts.reduce((sum, entry) => sum + entry.count, 0);
        return <li key={row.choiceKey} className={row.choiceKey === answer.correctChoiceKey ? 'correct' : answer.correctChoiceKey ? 'wrong' : undefined} style={{ '--share': `${total ? Math.round(row.count / total * 100) : 0}%` } as React.CSSProperties}>
          <span className="bar" aria-hidden="true" /><span className="results-bar-label">{label(row.choiceKey)}{row.choiceKey === answer.correctChoiceKey ? ' ✓' : ''}</span><span className="results-bar-count">{p(row.count === 1 ? 'answerOne' : 'answerMany', { count: row.count })}</span></li>; })}</ul>
    </>}
    {answer?.kind === 'drawing' && (answer.entries.length ? <ul className="drawing-gallery">{cards(answer.entries.map(entry => { const author = entry.teamId ? teamName(state, entry.teamId) : nameOf(state, entry.playerId ?? '');
      return <li key={entry.assetId}><StoredDrawing sessionId={state.view.sessionId} assetIds={[entry.assetId]} label={p('drawingBy', { name: author })} /><span>{author}</span></li>; }))}</ul> : <p>{p('nobodyDrew')}</p>)}
    {answer?.kind === 'number' && <NumberReveal state={state} stage={stage} answer={answer} board={false} />}
    {stage.challenge?.criteria && <CriteriaWinners state={state} criteria={stage.challenge.criteria} />}
    {answer?.kind === 'order' && answer.correctOrder && <div className="order-reveal"><p>{p('correctOrder')}</p><ol>{answer.correctOrder.map(key => <li key={key}>{label(key)}</li>)}</ol></div>}
    {answer?.kind === 'vote' && (answer.entries.length ? <ol className="ballot">{cards(answer.entries.map(row => {
      const entry = stage.ballot?.find(candidate => candidate.submissionId === row.submissionId); const author = row.teamId ? teamName(state, row.teamId) : row.playerId ? nameOf(state, row.playerId) : p('formerPlayer');
      const selected = saved.includes(row.submissionId);
      return <li key={row.submissionId} className={`ballot-entry${selected ? ' saved-vote' : ''}`}><strong>{author} · {stage.voteMode === 'ranked' ? formatPoints(String(row.votes * 1000)) + ' pts' : p(row.votes === 1 ? 'voteOne' : 'voteMany', { count: row.votes })}</strong>{entry && <BallotContent sessionId={state.view.sessionId} entry={entry} label={p('entryFrom', { name: author })} />}{selected && <SavedVoteBadge />}</li>;
    }))}</ol> : <p>{p('nothingToVote')}</p>)}
    {answer?.kind === 'media' && (answer.entries.length ? <ul className="gallery">{cards(answer.entries.map(entry => { const got = reveal.awards.find(award => award.playerId === entry.playerId)?.amountMilli;
      return <li key={entry.assetId}><MediaView sessionId={state.view.sessionId} media={entry} label={p('uploadFrom', { name: nameOf(state, entry.playerId) })} />
        <span>{nameOf(state, entry.playerId)}{got && got !== '0' ? <b className="gallery-points">{got.startsWith('-') ? '' : '+'}{formatPoints(got)}</b> : null}</span></li>; }))}</ul> : upload ? null : <p>{p('nobodyUploaded')}</p>)}
    {/* Everyone's points: folded on phones so the round fits on one screen; open on the host and shared screens,
        and on phones when no screen is watching (an arcade round), since nobody else shows them. */}
    {!(upload && !reveal.teamAwards.length) && <PointsFold folded={!verdict && !ownPoints && state.role === 'player' && Boolean(state.screenConnected)} label={t('results.points')}>
      {reveal.teamAwards.length > 0 && <><h4>{t('results.teamPoints')}</h4><TeamAwards state={state} stage={stage} awards={reveal.teamAwards} /></>}
      {/* A team round on the shared screen: the team points say it all; each player's points again pushed it off the screen (owner, 17 Dec 2026). */}
      {teamsOnly ? null : <>
      {stage.input?.kind !== 'media' && <h4><LookText k="results.points" /></h4>}
      {/* Shared screen (board RTv_points): every player in a row, the round's points on the right, most first. */}
      {stage.input?.kind === 'media' ? null : state.role === 'display' && (reveal.awards.length || state.players.length) ? <ol key={stage.id} className="scoreboard sb sb-points">{[...state.players.map(player => ({ id: player.id, milli: BigInt(reveal.awards.find(award => award.playerId === player.id)?.amountMilli ?? '0') })),
          ...reveal.awards.filter(award => !state.players.some(player => player.id === award.playerId)).map(award => ({ id: award.playerId, milli: BigInt(award.amountMilli) }))]
        .sort((a, b) => a.milli === b.milli ? nameOf(state, a.id).localeCompare(nameOf(state, b.id)) : a.milli > b.milli ? -1 : 1).map((row, index) =>
          <li key={row.id} data-top={index < 3 ? index + 1 : undefined}><span className="sb-place">{index + 1}</span><Avatar look={state.players.find(player => player.id === row.id)?.look ?? defaultLook(row.id)} size={36} />
            <span className="score-name">{nameOf(state, row.id)}</span><span className="score-points">{row.milli > 0n ? '+' : ''}{formatPoints(String(row.milli))}</span></li>)}</ol>
        : reveal.awards.length ? <PagedResultList key={stage.id} pageSize={reveal.awards.length}
        className="plain-list round-awards" rows={[...reveal.awards].sort((a, b) => {
          const difference = BigInt(b.amountMilli) - BigInt(a.amountMilli);
          return difference > 0n ? 1 : difference < 0n ? -1 : 0;
        }).map(award => <li key={award.playerId}><span>{nameOf(state, award.playerId)}</span><strong>{formatPoints(award.amountMilli)}</strong></li>)} /> : <p>{t('results.nobody')}</p>}
      </>}
    </PointsFold>}
    </>)}
  </RoundResultsCard>;
}

/**
 * The team points of a round, most first, each team with its colour. On the shared screen in columns from 5 teams, so
 * 12 teams still fit under the question (owner, 17 Dec 2026).
 */
function TeamAwards({ state, stage, awards }: { state: RoomSnapshot; stage: Stage; awards: NonNullable<Stage['reveal']>['teamAwards'] }) {
  const sorted = [...awards].sort((a, b) => { const difference = BigInt(b.amountMilli) - BigInt(a.amountMilli); return difference > 0n ? 1 : difference < 0n ? -1 : teamName(state, a.teamId).localeCompare(teamName(state, b.teamId)); });
  const columns = sorted.length <= 4 ? 1 : sorted.length <= 8 ? 2 : 3;
  return <ul className="plain-list team-awards" data-columns={columns} style={{ '--team-columns': columns } as React.CSSProperties}>{sorted.map(award => {
    const color = stage.teams?.teams.find(team => team.teamId === award.teamId)?.color ?? state.view.teamStandings.find(team => team.teamId === award.teamId)?.color;
    return <li key={award.teamId}>{color && <span className="team-awards-dot" aria-hidden="true" style={{ background: color }} />}<span className="team-awards-name">{teamName(state, award.teamId)}</span>
      <strong className="team-awards-points">{formatPoints(award.amountMilli)}</strong></li>; })}</ul>;
}

/** Host judging of a closed challenge: one award per player, then reveal. */
type Criteria = NonNullable<NonNullable<Stage['challenge']>['criteria']>;

/** Each judging criterion and who won it (shown at the reveal): “Smaak · 10 points — Ada & Bo”. */
function CriteriaWinners({ state, criteria }: { state: RoomSnapshot; criteria: Criteria }) {
  return <ul className="plain-list criteria-winners" aria-label={p('criteria')}>{criteria.map(criterion => {
    // In the room's order (who joined first), the same on every screen.
    const order = (id: string) => { const at = state.players.findIndex(player => player.id === id); return at < 0 ? Infinity : at; };
    const names = [...criterion.teamIds.map(teamId => teamName(state, teamId)), ...[...criterion.playerIds].sort((a, b) => order(a) - order(b)).map(playerId => nameOf(state, playerId))];
    return <li key={criterion.key}><span>{p('criterionPoints', { name: criterion.name, points: formatPoints(criterion.awardMilli) })}</span><strong>{names.length ? names.join(' & ') : p('criterionNobody')}</strong></li>;
  })}</ul>;
}

/** Who the host judges: the teams of a team round, otherwise the players, each with its face (or team colour) for the row. */
function judgedEntries(state: RoomSnapshot, stage: Stage) {
  const teams = stage.teams && !stage.teams.forming ? stage.teams.teams.filter(team => team.teamId) : null;
  return { teams: Boolean(teams), entries: teams ? teams.map(team => ({ id: team.teamId!, name: team.name, color: team.color, look: null }))
    : state.players.map(player => ({ id: player.id, name: player.displayName, color: null, look: player.look })) };
}
/** A judging row's face: the player's avatar, or the team's colour with its first letter (as the host's lists show them). */
function JudgeFace({ entry }: { entry: ReturnType<typeof judgedEntries>['entries'][number] }) {
  return entry.look ? <Avatar look={entry.look} size={32} /> : <span className="judge-team-dot" aria-hidden="true" style={{ background: entry.color ?? undefined }}>{entry.name.slice(0, 1).toUpperCase()}</span>;
}

/**
 * Judging categories (the host): one compact row per player or team, as the host's Players and Scores lists (board
 * HostRoomClosed), with a toggle per category on the right. A tap gives that category, a second tap takes it back;
 * several winners tie. The categories and their points are listed once above the rows, so long rooms stay short.
 */
function CriteriaPanel({ state, stage, criteria, disabled, send }: { state: RoomSnapshot; stage: Stage; criteria: Criteria; disabled: boolean; send: Send }) {
  const { teams, entries } = judgedEntries(state, stage);
  const toggle = (criterion: Criteria[number], id: string) => { const winners = teams ? criterion.teamIds : criterion.playerIds;
    const next = winners.includes(id) ? winners.filter(other => other !== id) : [...winners, id];
    send('stage.criterion', { stageRunId: stage.id, criterionKey: criterion.key, playerIds: teams ? [] : next, teamIds: teams ? next : [] }); };
  return <div role="group" aria-label={p('criteria')} className="judge-panel criteria-panel">
    <div className="judge-head"><h3>{p(teams ? 'criteriaTeams' : 'criteriaPlayers')}</h3>
      <ul className="plain-list judge-legend" aria-label={p('criteria')}>{criteria.map(criterion => { const count = (teams ? criterion.teamIds : criterion.playerIds).length;
        return <li key={criterion.key} data-given={count > 0 || undefined}>{p('criterionPoints', { name: criterion.name, points: formatPoints(criterion.awardMilli) })}{count > 0 && <Icon name="check" size={12} />}</li>; })}</ul></div>
    <ul className="plain-list judge-rows">{entries.map(entry =>
      <li key={entry.id} className="judge-row"><JudgeFace entry={entry} /><strong className="judge-who">{entry.name}</strong>
        <div className="judge-toggles" role="group" aria-label={p('criteriaFor', { name: entry.name })}>{criteria.map(criterion => { const won = (teams ? criterion.teamIds : criterion.playerIds).includes(entry.id);
          return <button key={criterion.key} type="button" className="judge-chip" aria-pressed={won} disabled={disabled} title={p('criterionPoints', { name: criterion.name, points: formatPoints(criterion.awardMilli) })}
            onClick={() => toggle(criterion, entry.id)}>{won && <Icon name="check" size={12} />}{criterion.name}</button>; })}</div></li>)}</ul>
    <p className="judge-hint">{p('criteriaHint')}</p>
  </div>;
}

/**
 * The host's free points for a challenge: one compact row per player or team (board HostRoomClosed's lists), the
 * places as small chips (when the challenge gives points by place) and the points to type, on the right. A judged row
 * shows what it got. A judgment is final.
 */
export function JudgePanel({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send }) {
  const [points, setPoints] = useState<Record<string, string>>({});
  const challenge = stage.challenge; if (!challenge) return null;
  if (challenge.criteria) return <CriteriaPanel state={state} stage={stage} criteria={challenge.criteria} disabled={disabled} send={send} />;
  // With points by place the host gives each a place in one tap (any place, ties allowed); typing points stays possible.
  const placesMilli = challenge.placesMilli;
  const limit = placesMilli?.[0] && BigInt(placesMilli[0]) > BigInt(challenge.maxAwardMilli) ? placesMilli[0] : challenge.maxAwardMilli;
  const max = formatPoints(limit);
  const { teams, entries } = judgedEntries(state, stage);
  const given = (id: string) => (teams ? challenge.judgedTeamIds : challenge.judgedPlayerIds).includes(id);
  const done = entries.filter(entry => given(entry.id)).length;
  return <div role="group" aria-label={p(teams ? 'judgeTeams' : 'judgePlayers')} className="judge-panel">
    <div className="judge-head"><h3>{p(teams ? 'judgeEachTeam' : 'judgeEachPlayer', { max })}</h3><span className="judge-count">{p('judgedCount', { done, total: entries.length })}</span></div>
    <ul className="plain-list judge-rows">{entries.map(entry => {
      const give = (amountMilli: string) => send(teams ? 'stage.judgeTeam' : 'stage.judge', { stageRunId: stage.id, [teams ? 'teamId' : 'playerId']: entry.id, amountMilli });
      const text = points[entry.id] ?? ''; const milli = pointsToMilli(text || '0', false); const valid = text !== '' && milli !== null && BigInt(milli) <= BigInt(limit);
      return <li key={entry.id} className="judge-row" data-judged={given(entry.id) || undefined}><JudgeFace entry={entry} /><strong className="judge-who">{entry.name}</strong>
        {given(entry.id) ? <span className="judge-done"><Icon name="check" size={14} />{p('judged', { name: entry.name })}</span> : <div className="judge-toggles">
          {placesMilli && <div className="judge-places" role="group" aria-label={p('placeFor', { name: entry.name })}>
            {placesMilli.map((amount, index) => <button key={index} type="button" className="judge-chip" disabled={disabled} onClick={() => give(amount)}>{ordinal(index + 1)} · {formatPoints(amount)}</button>)}</div>}
          <form className="judge-form" onSubmit={event => { event.preventDefault(); if (valid && milli) give(milli); }}>
            <input type="number" inputMode="numeric" min={0} max={Number(max)} step={1} value={text} placeholder="0"
              aria-label={p('pointsFor', { name: entry.name })} onChange={event => setPoints({ ...points, [entry.id]: event.target.value })} />
            <button className="judge-chip judge-give" disabled={disabled || !valid}>{p('award')}</button></form></div>}</li>;
    })}</ul>
    <p className="judge-hint">{p('judgmentFinal')}</p>
  </div>;
}

/** The leader in a few words (for the folded score card): “Ada · 1,200”. */
export function leaderLine(state: RoomSnapshot): string {
  const top = [...state.view.standings].sort((a, b) => { const d = BigInt(b.amountMilli) - BigInt(a.amountMilli); return d > 0n ? 1 : d < 0n ? -1 : 0; })[0];
  return top ? `${nameOf(state, top.playerId)} · ${formatPoints(top.amountMilli)}` : p('scores');
}

/** The standings. `compact`: the small floating card (no heading or note, small faces). */
/** `onScreen`: the host put the scores on the shared screen between rounds; it looks like a scoreboard scene of the players (board RTv_scores).
 * `correct`: the host may correct scores here (not in the host's preview of the screen: the Scores tab has it). */
export function Scoreboard({ state, disabled, send, compact = false, onScreen = false, correct = true, reactions, round, heading }: { state: RoomSnapshot; disabled: boolean; send: Send; compact?: boolean; onScreen?: boolean; correct?: boolean; reactions?: ReactionStore | undefined; round?: { playerId: string; amountMilli: string }[];
  /** The Scoreboard step's own heading (StepOwnSchema), or the editor's field for it. */ heading?: ReactNode }) {
  const t = useText(); const g = useTexts('growing-lists');
  const recent = useReactions(reactions);
  const bubbles = new Map(recent.map(reaction => [reaction.playerId, reaction]));
  const [edit, setEdit] = useState(''); const [correcting, setCorrecting] = useState(false);
  const [playerId, setPlayerId] = useState('');
  // A Points this round scene (board RTv_points): the last scored round's points instead of the totals, most first.
  // …or the Points this round step after a scene (scene-step.tsx): what that scene gave (`round`).
  const roundScene = Boolean(round) || (!onScreen && state.view.stage?.status === 'ACTIVE' && state.view.stage.scoreboard?.round === true);
  const totals = new Map((round ?? (roundScene ? state.view.lastAwards ?? [] : state.view.standings)).map(row => [row.playerId, row.amountMilli]));
  const rows = [...new Set([...state.players.map(player => player.id), ...totals.keys()])].map(id => ({ id, name: nameOf(state, id), milli: totals.get(id) ?? '0' }))
    .sort((a, b) => { const difference = BigInt(b.milli) - BigInt(a.milli); return difference > 0n ? 1 : difference < 0n ? -1 : a.name.localeCompare(b.name); });
  // The last scored round's points per player, and where everyone stood before them: the “+850” and “↑1” on a row.
  const gains = new Map(roundScene ? [] : (state.view.lastAwards ?? []).map(award => [award.playerId, BigInt(award.amountMilli)]));
  const before = [...rows].sort((a, b) => { const difference = (BigInt(b.milli) - (gains.get(b.id) ?? 0n)) - (BigInt(a.milli) - (gains.get(a.id) ?? 0n)); return difference > 0n ? 1 : difference < 0n ? -1 : a.name.localeCompare(b.name); }).map(row => row.id);
  const line = (row: typeof rows[number], index: number) => { const gain = gains.get(row.id) ?? 0n; const moved = gains.size ? before.indexOf(row.id) - index : 0;
    return <li key={row.id} data-top={index < 3 ? index + 1 : undefined} data-you={row.id === state.selfPlayerId || undefined}>
      <span className="sb-place">{index + 1}</span><Avatar look={state.players.find(player => player.id === row.id)?.look ?? defaultLook(row.id)} size={32} />
      <span className="score-name">{row.name}{row.id === state.selfPlayerId ? p('you') : ''}{bubbles.get(row.id) && <span key={bubbles.get(row.id)!.id}
        className={`score-reaction ${bubbles.get(row.id)!.kind}`} aria-hidden="true">{bubbles.get(row.id)!.value}</span>}</span>
      {moved !== 0 && <span className={`sb-move ${moved > 0 ? 'up' : 'down'}`}><Icon name={moved > 0 ? 'arrow-up' : 'arrow-down'} size={13} /><span className="visually-hidden">{translate('room', moved > 0 ? 'movedUp' : 'movedDown')} </span>{Math.abs(moved)}</span>}
      {gain !== 0n && state.role !== 'player' && <span className="sb-gain">{gain > 0n ? '+' : ''}{formatPoints(String(gain))}</span>}
      <span className="score-points">{roundScene && BigInt(row.milli) > 0n ? '+' : ''}{formatPoints(row.milli)}</span></li>; };
  const ownIndex = rows.findIndex(row => row.id === state.selfPlayerId);
  const selected = rows.find(row => row.id === playerId) ?? rows[0];
  const milli = pointsToMilli(edit, true);
  const finished = state.view.status === 'FINISHED';
  // A scoreboard scene puts the standings centre stage, with its own heading and selection.
  const scene = state.view.stage?.status === 'ACTIVE' ? state.view.stage.scoreboard : null;
  const players = onScreen || !scene || scene.show !== 'teams'; const teams = !onScreen && (!scene || scene.show !== 'players') && !roundScene;
  // On the shared screen a big room shows two columns and “and N more”; the host and the phones list everyone.
  const layout = scoreboardLayout(rows.length, state.role === 'display' && !compact);
  // On a phone placed below the top nine: the top nine, then your own row under them (board RPhone_scores); the Scores button lists everyone.
  const pinOwn = state.role === 'player' && !compact && ownIndex >= 9; const shown = pinOwn ? 9 : layout.shown;
  if (state.view.status === 'LOBBY' || (!rows.length && !state.view.teamStandings.length)) return null;
  return <section aria-labelledby="scores-heading" className={scene || onScreen ? 'scoreboard-scene' : compact ? 'scoreboard-compact' : undefined}><h2 id="scores-heading" className={compact ? 'visually-hidden' : undefined}>{heading ?? (scene && !onScreen ? state.view.stage!.prompt : round ? translate('scene-steps', 'points') : finished ? t('scores.final') : t('scores.title'))}</h2>
    {scene && !onScreen && teams && !state.view.teamStandings.length && scene.show === 'teams' && <p>{p('noTeams')}</p>}
    {/* The scoreboard itself (boards RTv_scores, RTv_scores40, RPhone_scores); the small floating card keeps its short rows. */}
    {players && !compact && <ol className={`scoreboard sb${layout.columns === 2 ? ' scoreboard-two' : ''}`} data-rows={Math.min(rows.length, shown)}>{rows.slice(0, shown).map((row, index) => line(row, index))}</ol>}
    {players && pinOwn && <ol className="scoreboard sb sb-you" start={ownIndex + 1}>{line(rows[ownIndex]!, ownIndex)}</ol>}
    {players && compact && <ol className={layout.columns === 2 ? 'scoreboard scoreboard-two' : 'scoreboard'}>{rows.slice(0, layout.shown).map(row =>
      <li key={row.id}><Avatar look={state.players.find(player => player.id === row.id)?.look ?? defaultLook(row.id)} size={compact ? 22 : 32} /><span className="score-name">{row.name}{row.id === state.selfPlayerId ? p('you') : ''}{bubbles.get(row.id) && <span key={bubbles.get(row.id)!.id}
        className={`score-reaction ${bubbles.get(row.id)!.kind}`} aria-hidden="true">{bubbles.get(row.id)!.value}</span>}</span><span className="score-points">{formatPoints(row.milli)}</span></li>
    )}</ol>}
    {players && layout.more > 0 && <p className="scoreboard-more">{g('andMore', { count: layout.more })} · {g('ownPlace')}</p>}
    {teams && <TeamStandings state={state} bars={state.role === 'display' && scene?.show === 'teams' && !finished} />}
    {state.role === 'host' && correct && players && rows.length > 0 && !roundScene && <>
      <button className="small-button ghost" aria-expanded={correcting} onClick={() => { if (!correcting && selected) setPlayerId(selected.id); setCorrecting(!correcting); }}>{p(correcting ? 'doneCorrecting' : 'correctScores')}</button>
      {correcting && selected && <form className="score-correction" onSubmit={event => {
        event.preventDefault();
        if (!disabled && milli && milli !== '0') { send('score.adjust', { playerId: selected.id, amountMilli: milli, reason: 'Host correction' }); setEdit(''); }
      }}>
        <label>{p('scorePlayer')}<Dropdown value={selected.id} onChange={value => { setPlayerId(value); setEdit(''); }}
          options={rows.map(row => ({ value: row.id, label: `${row.name} · ${formatPoints(row.milli)}` }))} /></label>
        <label>{p('correctFor', { name: selected.name })}<input type="number" step={1} value={edit} onChange={event => setEdit(event.target.value)} /></label>
        <button className="primary" disabled={disabled || !milli || milli === '0'}>{p('correctScore')}</button>
      </form>}
    </>}
    {!finished && !compact && !onScreen && <p>{t('scores.note')}</p>}
  </section>;
}

/** The host shows a revealed upload, drawing or vote round's results one by one or all at once (the scene's setting is the start). */
export function ResultShowPick({ stage, disabled, send }: { stage: Stage; disabled: boolean; send: (type: 'stage.resultCards', payload: { stageRunId: string; show: 'one' | 'all' }) => void }) {
  const kind = stage.reveal?.answer?.kind;
  if (!stage.revealed || (kind !== 'drawing' && kind !== 'media' && kind !== 'vote')) return null;
  const now = stage.resultCards ? 'one' : 'all'; const label = `result-show-${stage.id}`;
  return <div className="team-captain-pick result-show-pick"><span id={label}>{translate('room', 'resultsShow')}</span>
    <div className="team-segments" role="group" aria-labelledby={label}>{(['one', 'all'] as const).map(show =>
      <button key={show} type="button" aria-pressed={now === show} disabled={disabled}
        onClick={() => { if (now !== show) send('stage.resultCards', { stageRunId: stage.id, show }); }}>{translate('room', show === 'one' ? 'resultsOneByOne' : 'resultsAllAtOnce')}</button>)}</div></div>;
}
