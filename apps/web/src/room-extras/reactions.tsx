import { useEffect, useState, useSyncExternalStore } from 'react';
import { REACTIONS, type OwnReaction, type RoomSnapshot, type Sound } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { SheetRows, SheetTabs } from './sheet-parts.js';
import { useTexts, type TextKeyOf } from '../i18n/texts.js';
import { useText } from '../presentation/look.js';
import { Avatar } from '../players/avatar.js';
import { translate } from '../i18n/texts.js';
const x = (key: TextKeyOf<'room-extras'>, values?: Record<string, string | number>) => translate('room-extras', key, values);
import './room-extras.css';

type Reaction = { id: number; playerId: string; at: number; value: string; kind: 'emoji' | 'sticker' | 'message' | 'own' };
/** The latest reactions for the shared screen, outside React state so a burst does not redraw the whole room. */
export function createReactionStore() {
  let items: Reaction[] = []; const listeners = new Set<() => void>();
  const notify = () => { for (const listener of listeners) listener(); };
  return {
    add(input: unknown) {
      const message = input as { id?: unknown; playerId?: unknown; reaction?: unknown; text?: unknown } | null;
      if (!message || typeof message.id !== 'number' || !Number.isInteger(message.id) || typeof message.playerId !== 'string') return;
      const index = typeof message.reaction === 'number' && Number.isInteger(message.reaction) ? message.reaction : null;
      const preset = index !== null ? REACTIONS[index] : undefined;
      // One of the game's own reactions: kept by its number, drawn from the game's list by the overlay.
      const own = index !== null && index >= REACTIONS.length;
      const value = own ? String(index - REACTIONS.length) : preset ?? (typeof message.text === 'string' ? message.text.slice(0, 60) : '');
      if (!value) return;
      const kind = own ? 'own' : preset ? /^[A-Z]/.test(value) ? 'sticker' : 'emoji' : 'message';
      items = [...items.slice(-29), { id: message.id, playerId: message.playerId, value, kind, at: Date.now() }];
      notify();
    },
    expire(now: number) { const kept = items.filter(item => now - item.at < 4200); if (kept.length !== items.length) { items = kept; notify(); } },
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    items: () => items,
  };
}
export type ReactionStore = ReturnType<typeof createReactionStore>;

/** Bottom right of the shared screen: reactions float up and fade, like a stream chat. */
export function useReactions(store?: ReactionStore) {
  const items = useSyncExternalStore(store?.subscribe ?? noSubscription, store?.items ?? noReactions, noReactions);
  useEffect(() => {
    if (!store || !items.length) return;
    const timer = setInterval(() => store.expire(Date.now()), 500);
    return () => clearInterval(timer);
  }, [store, items.length]);
  return items;
}
const empty: Reaction[] = [];
const noSubscription = () => () => {};
const noReactions = () => empty;

export function ReactionsOverlay({ state, store }: { state: RoomSnapshot; store: ReactionStore }) {
  const items = useReactions(store);
  if (!items.length) return null;
  return <div className="reactions-overlay" aria-hidden="true">{items.slice(-6).map(item => {
    const player = state.players.find(entry => entry.id === item.playerId);
    const own = item.kind === 'own' ? state.view.party?.reactions[Number(item.value)] : undefined;
    if (item.kind === 'own' && !own) return null;
    return <div key={item.id} className={`reaction ${own ? `own own-${own.kind}` : item.kind}`}>
      {player && <Avatar look={player.look} size={34} />}<span className="reaction-value">{own ? <OwnReactionView reaction={own} /> : item.value}</span>{player && <span className="reaction-name">{player.displayName}</span>}</div>;
  })}</div>;
}

/** One of the game's own reactions: an emoji, a short text, or a picture (GIFs move). */
export function OwnReactionView({ reaction }: { reaction: OwnReaction }) {
  return reaction.kind === 'picture' ? <img className="own-reaction-picture" src={`/api/media/${reaction.id}`} alt="" /> : <>{reaction.text}</>;
}

/** Kept per player, so phones sharing one browser (the testbench) each keep their own list. */
const recentKey = (playerId: string | null) => `party_recent_reactions${playerId ? `:${playerId}` : ''}`;
/** The standard reactions this player sent on this phone, newest first (at most 6; a convenience only). */
export function readRecentReactions(playerId: string | null): number[] {
  try { const parsed = JSON.parse(localStorage.getItem(recentKey(playerId)) ?? '[]') as unknown; return Array.isArray(parsed) ? parsed.filter((value): value is number => Number.isInteger(value) && value >= 0 && value < REACTIONS.length) : []; } catch { return []; }
}
function rememberReaction(playerId: string | null, index: number): number[] {
  const next = [index, ...readRecentReactions(playerId).filter(value => value !== index)].slice(0, 6);
  try { localStorage.setItem(recentKey(playerId), JSON.stringify(next)); } catch { /* only a convenience */ }
  return next;
}

/**
 * The same limit as the server (per 10 seconds), kept once for this phone: the line's strip (phone-line.tsx) and the tray
 * count the same reactions, so the phone can say "slow down" instead of silently dropping.
 */
let sentAt: number[] = [];
const live = (now: number) => { sentAt = sentAt.filter(at => now - at < 10_000); return sentAt; };
export const reactionPace = {
  waiting: (limit: number, now = Date.now()) => limit > 0 && live(now).length >= limit,
  /** Seconds until the next one may go. */
  wait: (now = Date.now()) => Math.max(1, Math.ceil((10_000 - (now - (live(now)[0] ?? now))) / 1000)),
  left: (limit: number, now = Date.now()) => Math.max(0, limit - live(now).length),
  /** Counts a reaction and remembers a standard one as recent; false when the limit holds. */
  send(limit: number, playerId: string | null, index: number, now = Date.now()) {
    if (reactionPace.waiting(limit, now)) return false;
    sentAt = [...live(now), now]; if (index < REACTIONS.length) rememberReaction(playerId, index); return true;
  },
};

/**
 * React (boards 51/14–15): Reactions and Sounds as two tabs. The game's own reactions first, then the standard ones the host
 * allows, the ones this phone sent last first: emoji six a row, words as pills. Under them how many are left for now.
 * Sounds: one row each with ▶; they play on the big screen, one at a time.
 */
export function ReactionTray({ onSend, choices, limit, playerId = null, own = [], reactions = true, sounds, onSound }: { onSend: (reaction: number) => void; choices: readonly number[]; limit: number; playerId?: string | null;
  own?: readonly OwnReaction[]; reactions?: boolean; sounds?: { list: readonly Sound[]; waitUntil: number; offset: number } | undefined; onSound?: ((sound: number) => void) | undefined }) {
  const t = useText(); const s = useTexts('sounds'); const [sent, setSent] = useState<number | null>(null);
  // The same limit as the server, shared with the line's reactions (reactionPace).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  const waiting = reactionPace.waiting(limit, now);
  // The reactions this phone sent last come first (kept on the phone; only the standard ones, which are the same in every game).
  const [used, setUsed] = useState(() => readRecentReactions(playerId));
  const send = (index: number) => { const at = Date.now(); if (!reactionPace.send(limit, playerId, index, at)) return; setNow(at); onSend(index); setSent(index);
    if (index < REACTIONS.length) setUsed(readRecentReactions(playerId)); };
  const allowed = REACTIONS.map((_, index) => index).filter(index => choices.includes(index));
  const ordered = [...used.filter(index => allowed.includes(index)), ...allowed.filter(index => !used.includes(index))];
  const word = (value: string) => /^[A-Z]/.test(value);
  const emoji = ordered.filter(index => !word(REACTIONS[index]!)); const words = ordered.filter(index => word(REACTIONS[index]!));
  const ownLabel = (reaction: OwnReaction, index: number) => x('send', { reaction: reaction.kind === 'picture' ? `${s('own')} ${index + 1}` : reaction.text });
  // Reactions and sounds as two tabs, so neither list scrolls under the other.
  const hasSounds = Boolean(sounds && sounds.list.length > 0 && onSound);
  const [tab, setTab] = useState<'reactions' | 'sounds'>(reactions ? 'reactions' : 'sounds');
  const part = reactions && hasSounds ? tab : reactions ? 'reactions' : 'sounds';
  const left = reactionPace.left(limit, now);
  return <div className="reaction-tray">
    {reactions && hasSounds && <SheetTabs label={t('react.title')} value={part} onChange={setTab} options={[{ value: 'reactions', label: x('reactions') }, { value: 'sounds', label: s('sounds') }]} />}
    {part === 'reactions' && <>
      {own.length > 0 && <div className="reaction-grid own" role="group" aria-label={s('own')}>{own.map((reaction, index) =>
        <button key={`own-${index}`} type="button" className={`own-${reaction.kind}`} aria-label={ownLabel(reaction, index)}
          disabled={waiting} onClick={() => send(REACTIONS.length + index)}><OwnReactionView reaction={reaction} /></button>)}</div>}
      {emoji.length > 0 && <div className="reaction-grid" role="group" aria-label={x('reactAll')}>{emoji.map(index =>
        <button key={index} type="button" aria-label={x('send', { reaction: REACTIONS[index]! })} disabled={waiting} onClick={() => send(index)}>{REACTIONS[index]}</button>)}</div>}
      {words.length > 0 && <div className="reaction-words">{words.map(index =>
        <button key={index} type="button" aria-label={x('send', { reaction: REACTIONS[index]! })} disabled={waiting} onClick={() => send(index)}>{REACTIONS[index]}</button>)}</div>}
      <p className="reaction-foot" role="status"><span className="reaction-foot-text">{waiting ? x('slowDown', { limit, seconds: reactionPace.wait(now) }) : x('reactShows')}</span>
        {limit > 0 && <><span className="reaction-left">{x('leftCount', { count: left })}</span>
          <span className="reaction-left-bar" aria-hidden="true"><span style={{ width: `${Math.round(left / limit * 100)}%` }} /></span></>}</p>
      {sent !== null && <p role="status" className="visually-hidden">{x('sent', { reaction: sent < REACTIONS.length ? REACTIONS[sent]! : s('own') })}</p>}
    </>}
    {part === 'sounds' && sounds && onSound && <SoundButtons sounds={sounds} onSound={onSound} now={now} />}
  </div>;
}

/** The soundboard on a phone: one row per sound with ▶, all waiting while this phone or the room has to wait. */
function SoundButtons({ sounds, onSound, now }: { sounds: { list: readonly Sound[]; waitUntil: number; offset: number }; onSound: (sound: number) => void; now: number }) {
  const s = useTexts('sounds');
  const left = Math.ceil((sounds.waitUntil - (now + sounds.offset)) / 1000);
  return <section className="sound-board" aria-label={s('sounds')}>
    <SheetRows>{sounds.list.map((sound, index) => { const name = sound.kind === 'builtin' ? s(sound.name) : sound.label;
      return <button key={index} type="button" className="sheet-row sound-row" aria-label={s('play', { sound: name })} disabled={left > 0} onClick={() => onSound(index)}>
        <span className="sheet-row-icon"><Icon name="volume-2" size={21} /></span><span className="sheet-row-label">{name}</span>
        <span className="sound-play" aria-hidden="true"><Icon name="play" size={17} /></span></button>; })}</SheetRows>
    <p className="sheet-foot" role="status">{left > 0 ? s('wait', { seconds: left }) : s('ready')}</p>
  </section>;
}
