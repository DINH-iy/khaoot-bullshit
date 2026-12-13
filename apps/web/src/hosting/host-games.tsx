import { useEffect, useRef, useState } from 'react';
import { formatRoomCode, type HostMenu } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import type { IconName } from '../presentation/icons.js';
import { Button } from '../ui/button.js';
import { Dialog } from '../ui/dialog.js';
import { useTexts, type TextKeyOf } from '../i18n/texts.js';
import { AvatarStack } from '../ui/avatar-stack.js';
import { editorName, useGameActivity, useShortDate } from './game-activity.js';

/** Who made a game, as the one looking reads it: by you, by Sam, or by the owner (games without an author are the owner's). */
export function madeBy(game: { author?: { name: string; you: boolean } | null | undefined }, viewerIsOwner: boolean, s: (key: 'byYou' | 'byAuthor' | 'byOwner', values?: { name: string }) => string) {
  return game.author ? (game.author.you ? s('byYou') : s('byAuthor', { name: game.author.name })) : viewerIsOwner ? s('byYou') : s('byOwner');
}

type Room = HostMenu['rooms'][number];
type BuiltIn = HostMenu['games'][number];
type Mine = HostMenu['myGames'][number];
type Feature = BuiltIn['features'][number];
type Colors = BuiltIn['colors'];
type Text = TextKeyOf<'hosting'>;

const FEATURES: Record<Feature, { label: Text; icon: IconName }> = {
  quiz: { label: 'fQuiz', icon: 'circle-help' }, order: { label: 'fOrder', icon: 'list-ordered' }, writing: { label: 'fWriting', icon: 'pencil-line' },
  drawing: { label: 'fDrawing', icon: 'brush' }, uploads: { label: 'fUploads', icon: 'upload' }, votes: { label: 'fVotes', icon: 'vote' },
  minigames: { label: 'fMinigames', icon: 'gamepad-2' }, teams: { label: 'fTeams', icon: 'trophy' }, routes: { label: 'fRoutes', icon: 'split' },
  duels: { label: 'fDuels', icon: 'swords' }, challenges: { label: 'fChallenges', icon: 'flag' },
};
const FILTER_ORDER: Feature[] = ['quiz', 'order', 'writing', 'drawing', 'uploads', 'votes', 'minigames', 'teams', 'routes', 'duels', 'challenges'];
const ROOM_STATUS: Record<Room['status'], Text> = { LOBBY: 'statusLobby', RUNNING: 'statusRunning', PAUSED: 'statusPaused', RECOVERING: 'statusRecovering', FINISHED: 'statusFinished' };

/** Dark or light words on a cover, whichever reads better on its first colour. */
function inkOn(color: string) {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1]; if (!hex) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(value => value <= .03928 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4) as [number, number, number];
  return .2126 * r + .7152 * g + .0722 * b > .4 ? '#18181b' : '#ffffff';
}

/** A game's cover as a background: its look's colours, or the quiet panel colour when there is none. */
export const coverBackground = (colors?: { from: string; to: string } | undefined) => colors ? `linear-gradient(135deg, ${colors.from}, ${colors.to})` : 'var(--ui-soft)';

/** Your open rooms (canvas boards Host, HostClose): two cards a row, the code big (click to copy), Return to room; ✕ asks first. */
export function OpenRooms({ rooms, busy, onReturn, onClose }: { rooms: Room[]; busy: boolean; onReturn: (room: Room) => void; onClose: (room: Room) => void }) {
  const t = useTexts('hosting');
  const [copied, setCopied] = useState<string | null>(null); const [closing, setClosing] = useState<Room | null>(null);
  useEffect(() => { if (!copied) return; const timer = setTimeout(() => setCopied(null), 1600); return () => clearTimeout(timer); }, [copied]);
  if (!rooms.length) return null;
  return <section className="host-rooms" aria-labelledby="rooms-heading">
    <h2 id="rooms-heading" className="host-rooms-title"><span className="host-live-dot" aria-hidden="true" />{t('openRooms')} · {rooms.length}</h2>
    <ul className="host-room-grid">{rooms.map(room => <li key={room.sessionId} className="host-room">
      <button type="button" className="host-room-code"
        onClick={() => { void navigator.clipboard.writeText(room.roomCode).then(() => setCopied(room.roomCode), () => setCopied(null)); }}>
        <strong>{formatRoomCode(room.roomCode)}</strong><small>{copied === room.roomCode ? <><Icon name="check" size={12} /> {t('copied')}</> : t('clickToCopy')}</small></button>
      <span className="host-room-text"><strong>{room.title}</strong>
        <span className="host-room-meta"><span className={`host-status ${room.status.toLowerCase()}`}><span aria-hidden="true" />{t(ROOM_STATUS[room.status])}</span>
          {t(room.playerCount === 1 ? 'playerOne' : 'playerMany', { count: room.playerCount })}</span></span>
      {/* Named with its code: several rooms can be open. */}
      <button type="button" className="ui-button ui-press dark md" aria-label={t('returnLabel', { code: formatRoomCode(room.roomCode) })} disabled={busy} onClick={() => onReturn(room)}><span className="ui-ell">{t('returnToRoom')}</span></button>
      <button type="button" className="host-room-close" aria-label={t('closeLabel', { code: formatRoomCode(room.roomCode) })} title={t('closeTitle')} disabled={busy} onClick={() => setClosing(room)}><Icon name="x" size={18} /></button>
    </li>)}</ul>
    {closing && <Dialog title={t('closeAsk', { code: formatRoomCode(closing.roomCode) })} sub={t('closeQuestion')} onClose={() => setClosing(null)} width={440} danger
      primary={{ label: t('yesClose'), onClick: () => { onClose(closing); setClosing(null); } }} secondary={{ label: t('keepIt'), onClick: () => setClosing(null) }}>{null}</Dialog>}
  </section>;
}

type Card = {
  id: string; title: string; description?: string; features: Feature[]; colors?: Colors | undefined; badge?: string;
  stageCount?: number | undefined; minutes?: number | undefined; timed?: boolean | undefined; branches?: boolean | undefined;
  by?: string | undefined; open?: (() => void) | undefined;
  // Your games: when it was last saved (and by whom), and who has it open in the editor now.
  edited?: { at: string; text: string; by?: string | undefined } | undefined; editors?: string[] | undefined; secondary?: { label: string; run: () => void } | undefined; extra?: { label: string; run: () => void } | undefined; note?: string | undefined;
};

/**
 * Choose a game (canvas boards HostNoSel, Host, HostBar): find a game, filter by what is in it, your games and the built-in
 * games as cards in their own colours. Picking a card opens its panel: what it is, rounds and time, what is in it, Open room.
 */
export function GameGrid({ builtIn, mine, busy, owner = false, onOpenBuiltIn, onOpenMine, onEditBuiltIn, onRestoreBuiltIn }: {
  builtIn: BuiltIn[]; mine: Mine[]; busy: boolean; owner?: boolean; onOpenBuiltIn: ((key: string) => void) | null; onOpenMine: ((gameId: string) => void) | null;
  onEditBuiltIn?: ((key: string) => void) | undefined; onRestoreBuiltIn?: ((key: string) => void) | undefined;
}) {
  const t = useTexts('hosting'); const s = useTexts('share');
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState<Feature | null>(null); const [selected, setSelected] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  // “/” jumps to Find a game, as the board's kbd chip says.
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key !== '/' || (event.target as HTMLElement | null)?.closest('input, textarea, [contenteditable]')) return; event.preventDefault(); search.current?.focus(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  // Every game of yours, drafts too (as before the redesign): a draft says so on its cover and its panel says how to play it.
  // When each of your games was last saved, and who has it open in the editor now (as on Your games).
  const activity = useGameActivity(mine.length > 0); const shortDate = useShortDate();
  const mineCards: Card[] = mine.map(game => { const status = activity.get(game.gameId); const latest = status && status.updatedAt >= game.updatedAt ? status : game; return {
    id: `mine:${game.gameId}`, title: game.title, features: game.card?.features ?? [], colors: game.card?.colors,
    ...(game.published ? {} : { badge: t('notPublished') }),
    stageCount: game.card?.stageCount, minutes: game.card?.minutes, timed: game.card?.timed, branches: game.card?.branches, by: madeBy(game, owner, s),
    open: onOpenMine && game.published ? () => onOpenMine(game.gameId) : undefined,
    secondary: (game.can ?? []).includes('game.edit') ? { label: t('edit'), run: () => location.assign(`/?edit=${game.gameId}`) } : undefined,
    edited: { at: latest.updatedAt, text: shortDate(latest.updatedAt), by: latest.lastEditor ? s('byAuthor', { name: editorName(latest.lastEditor) }) : undefined },
    editors: (status?.openEditors ?? []).map(editorName),
  }; });
  const builtInCards: Card[] = builtIn.map(game => ({
    id: `builtin:${game.key}`, title: game.title, description: game.description, features: game.features, colors: game.colors,
    ...(game.custom?.inUse ? { badge: t('versionBadge') } : {}), stageCount: game.stageCount, minutes: game.minutes, timed: game.timed, branches: game.branches,
    open: onOpenBuiltIn ? () => onOpenBuiltIn(game.key) : undefined,
    secondary: onEditBuiltIn ? { label: t(game.custom ? 'editYourVersion' : 'makeOwnVersion'), run: () => onEditBuiltIn(game.key) } : undefined,
    extra: game.custom && onRestoreBuiltIn ? { label: t('restoreOriginal'), run: () => onRestoreBuiltIn(game.key) } : undefined,
  }));
  const needle = query.trim().toLocaleLowerCase();
  const fits = (card: Card) => (!filter || card.features.includes(filter)) && (!needle || card.title.toLocaleLowerCase().includes(needle));
  const used = FILTER_ORDER.filter(feature => [...mineCards, ...builtInCards].some(card => card.features.includes(feature)));
  const current = [...mineCards, ...builtInCards].find(card => card.id === selected) ?? null;
  const grid = (cards: Card[], title: Text) => { const shown = cards.filter(fits); if (!shown.length) return null;
    return <section className="host-card-group" aria-label={t(title)}><h3>{t(title)}</h3>
      <ul className="host-card-grid">{shown.map(card => <li key={card.id}><GameCard card={card} selected={card.id === selected} onSelect={() => setSelected(card.id === selected ? null : card.id)} /></li>)}</ul></section>; };
  const yours = grid(mineCards, 'yourGames'); const builtIns = grid(builtInCards, 'builtInGames');
  return <section className={`host-choose${current ? ' with-panel' : ''}`} aria-labelledby="choose-heading">
    <div className="host-choose-head"><h2 id="choose-heading">{t('chooseGame')}</h2>
      <label className="host-search"><Icon name="search" size={16} /><input ref={search} type="search" value={query} placeholder={t('findGame')} aria-label={t('findGame')} onChange={event => setQuery(event.target.value)} /><kbd aria-hidden="true">/</kbd></label></div>
    {used.length > 1 && <div className="host-filters" role="radiogroup" aria-label={t('chooseGame')}>
      <button type="button" role="radio" aria-checked={filter === null} onClick={() => setFilter(null)}>{t('filterAll')}</button>
      {used.map(feature => <button key={feature} type="button" role="radio" aria-checked={filter === feature} onClick={() => setFilter(filter === feature ? null : feature)}>{t(FEATURES[feature].label)}</button>)}
    </div>}
    {yours}{builtIns}
    {!yours && !builtIns && <p className="hint" role="status">{t('noMatch')}</p>}
    {current && <GamePanel card={current} busy={busy} onClose={() => setSelected(null)} />}
  </section>;
}

function Cover({ card, large = false }: { card: Card; large?: boolean }) {
  const t = useTexts('hosting');
  const colors = card.colors; const ink = colors ? inkOn(colors.from) : '#18181b';
  const meta = card.stageCount !== undefined && card.minutes !== undefined ? t(card.branches ? 'cardRoundsUpTo' : card.stageCount === 1 ? 'cardRoundOne' : 'cardRounds', { count: card.stageCount, minutes: card.minutes }) : null;
  return <div className={`host-cover${large ? ' large' : ''}`} style={colors ? { background: coverBackground(colors), color: ink } : undefined}>
    {card.badge && !large && <span className="host-cover-badge">{card.badge}</span>}
    <strong>{card.title}</strong>
    {large ? meta && <small>{meta}</small> : colors?.answers && <span className="host-cover-stripes" aria-hidden="true">{colors.answers.map((color, index) => <i key={index} style={{ background: color }} />)}</span>}
  </div>;
}

function GameCard({ card, selected, onSelect }: { card: Card; selected: boolean; onSelect: () => void }) {
  const t = useTexts('hosting');
  const meta = card.stageCount !== undefined && card.minutes !== undefined ? t(card.branches ? 'cardRoundsUpTo' : card.stageCount === 1 ? 'cardRoundOne' : 'cardRounds', { count: card.stageCount, minutes: card.minutes }) : null;
  const tags = card.features.slice(0, 3); const more = card.features.length - tags.length;
  return <button type="button" className="host-card" aria-pressed={selected} onClick={onSelect}>
    <Cover card={card} />
    {/* On a phone the cover sits on the left and the title moves here (board HostPhone); the cover's title still names the button. */}
    <span className="host-card-body"><span className="host-card-title" aria-hidden="true"><strong>{card.title}</strong>{card.badge && <em>{card.badge}</em>}</span>{card.by && <small className="host-card-by"><Icon name="pencil" size={12} />{card.by}</small>}{meta && <small>{meta}</small>}
      <CardActivity card={card} />
      {tags.length > 0 && <span className="host-card-tags">{tags.map(feature => <span key={feature}>{t(FEATURES[feature].label)}</span>)}{more > 0 && <span className="more">+{more}</span>}</span>}</span>
  </button>;
}

/** When your game was last saved, and the faces of whoever has it open in the editor now. */
function CardActivity({ card }: { card: Card }) {
  const t = useTexts('hosting'); const g = useTexts('host-games-table');
  if (!card.edited && !card.editors?.length) return null;
  return <small className="host-card-activity">
    {card.edited && <time dateTime={card.edited.at} title={card.edited.by}>{t('editedWhen', { date: card.edited.text })}</time>}
    {card.editors && card.editors.length > 0 && <span className="host-card-editors" title={g('editingLabel', { names: card.editors.join(', ') })}>
      <AvatarStack people={card.editors.map(name => ({ name }))} size={20} max={3} /><span className="visually-hidden">{g('editingLabel', { names: card.editors.join(', ') })}</span></span>}
  </small>;
}

/** The picked game (canvas board HostBar): cover, what it is, rounds · time · timing, what is in it, then Open room and its other actions. */
function GamePanel({ card, busy, onClose }: { card: Card; busy: boolean; onClose: () => void }) {
  const t = useTexts('hosting');
  const [restoring, setRestoring] = useState(false);
  useEffect(() => { const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [onClose]);
  return <aside className="host-panel" aria-label={card.title}>
    <div className="host-panel-cover"><Cover card={card} large /><button type="button" className="host-panel-close" aria-label={t('closePanel')} onClick={onClose}><Icon name="x" size={18} /></button></div>
    <div className="host-panel-body">
      {card.by && <p className="host-panel-by"><Icon name="pencil" size={14} />{card.by}</p>}
      <CardActivity card={card} />
      {card.description && <p className="host-panel-text">{card.description}</p>}
      {card.stageCount !== undefined && <dl className="host-panel-stats">
        <div><dt>{t('rounds')}</dt><dd>{card.branches ? t('upTo', { count: card.stageCount }) : card.stageCount}</dd></div>
        {card.minutes !== undefined && <div><dt>{t('toPlay')}</dt><dd>{t('minutesShort', { minutes: card.minutes })}</dd></div>}
        <div><dt>{card.timed ? t('perRound') : t('hostCloses')}</dt><dd>{card.timed ? t('timedLabel') : t('untimed')}</dd></div>
      </dl>}
      {card.features.length > 0 && <><h3>{t('inThisGame')}</h3>
        <ul className="host-panel-features">{card.features.map(feature => <li key={feature}><span aria-hidden="true"><Icon name={FEATURES[feature].icon} size={16} /></span>{t(FEATURES[feature].label)}</li>)}</ul></>}
      {!card.open && <p className="hint">{t('notPublishedYet')}</p>}
    </div>
    <div className="host-panel-foot">
      {card.open && <Button label={t('openRoom')} size="lg" full kbd="↵" disabled={busy} onClick={card.open} className="host-panel-open" />}
      {/* A game that cannot be opened yet (not published): editing it is the way forward, so it takes Open room's place. */}
      {card.secondary && (card.open
        ? <Button kind="secondary" label={card.secondary.label} full disabled={busy} onClick={card.secondary.run} />
        : <Button label={card.secondary.label} size="lg" full icon="pencil" disabled={busy} onClick={card.secondary.run} className="host-panel-open" />)}
      {card.extra && (restoring
        ? <p className="host-panel-ask" role="group" aria-label={t('restoreAsk')}>{t('restoreAsk')}
          <Button kind="danger" size="sm" solid label={t('yesRestore')} onClick={() => { setRestoring(false); card.extra!.run(); }} /><Button kind="ghost" size="sm" label={t('keepMine')} onClick={() => setRestoring(false)} /></p>
        : <Button kind="ghost" size="sm" label={card.extra.label} disabled={busy} onClick={() => setRestoring(true)} />)}
    </div>
  </aside>;
}
