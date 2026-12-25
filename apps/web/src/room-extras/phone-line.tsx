import { createContext, useContext, useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { REACTIONS, TEXT_DEFAULTS, type ArcadeGame, type PhoneMenuIcons } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { GAME_COVERS } from '../presentation/game-covers.js';
import { useMinigameCovers } from '../presentation/minigame-covers.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { useText } from '../presentation/look.js';
import { PhoneMenuIcon } from './phone-menu-icon.js';
import { readRecentReactions, reactionPace } from './reactions.js';
import './phone-line.css';

// The line at the top of a phone during the whole game (canvas page 50, option A): Menu left, React right, between them
// the round (its game or your team, the name and one short line), the break votes once someone asked, and the time.
// The bar at the bottom is only in the lobby (phone-dock.tsx).

const x = (key: TextKeyOf<'room-extras'>, values?: Record<string, string | number>) => translate('room-extras', key, values);

export type PhoneSheet = 'menu' | 'scores' | 'players' | 'react' | 'chat' | 'gifs' | 'settings' | 'mic' | 'feedback' | 'games' | 'challenges' | 'leave' | null;
/** Where the chat opens: the team's chat (from “is choosing”) or a private conversation (from Players or a message). */
export type ChatStart = { channel: 'team' | 'private'; partner?: string | undefined } | null;
type Shown = { sheet: PhoneSheet; trail: Exclude<PhoneSheet, null>[]; motion: 'fwd' | 'bck' | null; chat: ChatStart; news: boolean; strip: boolean };

/**
 * Which phone sheet is open (and the pages it came from, for ‹ back), whether Menu has news, and whether the line shows the
 * reactions: shared by the line (in the round's head) and the menu's sheet (phone-dock.tsx), which sit in different places.
 */
let shown: Shown = { sheet: null, trail: [], motion: null, chat: null, news: false, strip: false };
const listeners = new Set<() => void>();
const change = (next: Partial<Shown>) => { shown = { ...shown, ...next }; for (const listener of listeners) listener(); };
export const phoneSheets = {
  get: () => shown,
  /** Opens a page on its own (from the line, a card or a message): nothing to go back to. */
  open: (sheet: PhoneSheet, chat: ChatStart = null) => change({ sheet, trail: sheet ? [sheet] : [], motion: null, chat }),
  /** One page deeper in the same sheet: it slides in from the right, and ‹ comes back here. */
  go: (sheet: Exclude<PhoneSheet, null>, chat: ChatStart = null) => change({ sheet, trail: [...(shown.sheet ? shown.trail : []), sheet], motion: 'fwd', chat }),
  /** ‹ back: the page before slides in from the left; from the first page the sheet closes. */
  back: () => { const trail = shown.trail.slice(0, -1); change(trail.length ? { sheet: trail.at(-1)!, trail, motion: 'bck', chat: null } : { sheet: null, trail: [], motion: null, chat: null }); },
  canGoBack: () => shown.trail.length > 1,
  news: (news: boolean) => { if (shown.news !== news) change({ news }); },
  strip: (strip: boolean) => { if (shown.strip !== strip) change({ strip }); },
  reset: () => change({ sheet: null, trail: [], motion: null, chat: null, news: false, strip: false }),
  subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
};
export const usePhoneSheets = () => useSyncExternalStore(phoneSheets.subscribe, phoneSheets.get);

/** What the line can do in this room (room-screen.tsx gives it): reactions, the break vote. Without it the line is a picture (the editor). */
export type PhoneControls = {
  reactions: boolean; sounding: boolean; reactionChoices: readonly number[]; reactionLimit: number; playerId: string | null; onReact: (reaction: number) => void;
  breakVotes: { votes: number; needed: number; voted: boolean } | null; onBreak: (vote: boolean) => void;
  menuIcons?: PhoneMenuIcons | undefined; breakMark: string;
};
export const PhoneControlsContext = createContext<PhoneControls | null>(null);
/** The editor's phone pictures: what the game allows, nothing that sends. */
export const previewControls = (reactions: boolean, menuIcons?: PhoneMenuIcons | undefined): PhoneControls => ({ reactions, sounding: false, reactionChoices: [], reactionLimit: 0, playerId: null,
  onReact: () => {}, breakVotes: null, onBreak: () => {}, menuIcons, breakMark: TEXT_DEFAULTS['break.icon'] });

/** The six reactions in the line: the ones you sent last, then the board's six, then the rest the host allows (only emoji fit). */
const LINE_DEFAULTS = [1, 2, 5, 3, 6, 7];
export function lineReactions(recent: readonly number[], choices: readonly number[]) {
  const emoji = (index: number) => choices.includes(index) && !/^[A-Z]/.test(REACTIONS[index] ?? 'A');
  return [...new Set([...recent, ...LINE_DEFAULTS, ...choices])].filter(emoji).slice(0, 6);
}

/** The game's mark: its colour with its icon (the owner's own cover picture when there is one). */
export function GameMark({ game }: { game: ArcadeGame }) {
  const cover = GAME_COVERS[game]; const own = useMinigameCovers()[game];
  if (own) return <span className="phone-line-mark is-picture" aria-hidden="true"><img src={`/api/media/${own.mediaId}`} alt="" draggable={false} style={{ objectPosition: `${own.x}% ${own.y}%` }} /></span>;
  return <span className="phone-line-mark" aria-hidden="true" style={{ '--mark': cover.glow, '--mark-dark': cover.dark } as CSSProperties}><Icon name={cover.icon} size={20} /></span>;
}
/** Your team in the line: its letter (or its celebration emoji) in its colour. */
export function TeamMark({ team }: { team: { name: string; color: string; celebration?: { emoji?: string } | null | undefined } }) {
  return <span className="phone-line-mark is-team" aria-hidden="true" style={{ '--mark': team.color } as CSSProperties}>{team.celebration?.emoji ?? team.name.slice(0, 1).toUpperCase()}</span>;
}

/**
 * The line. `mark` the game's or team's mark; `name` the round (cut off with … when it doesn't fit); `sub` the one thing that
 * matters now (“You answer”, the team's place); `time` the clock; `children` what sits under it (the time bar).
 */
export function PhoneLine({ mark, name, sub, crown = false, time, ending = false, tools, onAbout, label, children, preview = false }: {
  mark?: ReactNode; name: ReactNode; sub?: string | null | undefined; crown?: boolean | undefined; time?: ReactNode; ending?: boolean; tools?: ReactNode;
  onAbout?: (() => void) | undefined; label?: string; children?: ReactNode;
  /** The editor's phone pictures: the same line, nothing to press. */ preview?: boolean;
}) {
  const controls = useContext(PhoneControlsContext); const live = !preview && controls;
  const sheets = usePhoneSheets(); const t = useText();
  const strip = Boolean(live && sheets.strip && controls.reactions);
  // No React button when the room has reactions off (and no sounds); the editor's picture follows the game's setting.
  const reacts = controls ? controls.reactions || controls.sounding : preview;
  const votes = controls?.breakVotes;
  const title = <span className="phone-line-name">{name}</span>;
  return <div className="phone-line" role="group" aria-label={label ?? translate('room', 'thisRound')} aria-hidden={preview || undefined}>
    {strip && controls ? <ReactionStrip controls={controls} /> : <div className="phone-line-row">
      <span className="phone-line-menu">
        <button type="button" className="phone-line-button" aria-label={x('menu')} aria-haspopup="dialog" aria-expanded={live ? sheets.sheet === 'menu' : undefined}
          tabIndex={preview ? -1 : undefined} onClick={live ? () => phoneSheets.open(sheets.sheet === 'menu' ? null : 'menu') : undefined}>
          <Icon name={live && sheets.sheet === 'menu' ? 'x' : 'menu'} size={24} /></button>
        {live && sheets.news && <span className="phone-line-dot" role="img" aria-label={x('news')} />}
      </span>
      {mark}
      <span className="phone-line-text">
        {onAbout && live ? <button type="button" className="phone-line-about" aria-haspopup="dialog" aria-label={`${name} · ${translate('room', 'aboutRound')}`} onClick={onAbout}>{title}</button> : title}
        {sub && <span className="phone-line-sub">{crown && <Icon name="crown" size={15} />}<span>{sub}</span></span>}
      </span>
      {votes && votes.votes > 0 && <button type="button" className="phone-line-break" aria-pressed={votes.voted} tabIndex={preview ? -1 : undefined}
        aria-label={x('lineBreak', { votes: votes.votes, needed: votes.needed })} onClick={live ? () => controls.onBreak(!votes.voted) : undefined}>
        <PhoneMenuIcon action="break" icons={controls?.menuIcons} breakMark={controls && controls.breakMark !== TEXT_DEFAULTS['break.icon'] ? controls.breakMark : undefined} />
        <span aria-hidden="true">{votes.votes}/{votes.needed}</span></button>}
      {time !== undefined && time !== null && time !== '' && <span className={`phone-line-time${ending ? ' is-ending' : ''}`}>{time}</span>}
      {tools}
      {reacts && <button type="button" className="phone-line-button" aria-label={x('react')} title={t('react.open')} aria-expanded={live ? sheets.strip : undefined} tabIndex={preview ? -1 : undefined}
        onClick={live ? () => (controls.reactions ? phoneSheets.strip(true) : phoneSheets.open('react')) : undefined}>
        <PhoneMenuIcon action="react" icons={controls?.menuIcons} /></button>}
    </div>}
    {children}
  </div>;
}

/** React turned the line into your last six reactions: one tap sends, it stays open for more; + opens all of them and the sounds. */
function ReactionStrip({ controls }: { controls: PhoneControls }) {
  const [recent] = useState(() => readRecentReactions(controls.playerId)); const [pop, setPop] = useState<{ index: number; n: number } | null>(null);
  const [, tick] = useState(0); const waiting = reactionPace.waiting(controls.reactionLimit);
  // While the limit holds, the buttons wait and come back by themselves.
  useEffect(() => { if (!waiting) return; const timer = setInterval(() => tick(n => n + 1), 500); return () => clearInterval(timer); }, [waiting]);
  const shown = lineReactions(recent, controls.reactionChoices);
  return <div className="phone-line-row phone-line-strip">
    {shown.map(index => <button key={index} type="button" className="phone-line-emoji" aria-label={x('send', { reaction: REACTIONS[index]! })} disabled={waiting}
      onClick={() => { if (!reactionPace.send(controls.reactionLimit, controls.playerId, index)) return; controls.onReact(index); setPop(previous => ({ index, n: (previous?.n ?? 0) + 1 })); }}>
      <span key={pop?.index === index ? pop.n : 0} className={pop?.index === index ? `is-sent${pop.n % 2 ? ' odd' : ''}` : undefined}>{REACTIONS[index]}</span></button>)}
    <span className="phone-line-strip-end">
      <button type="button" className="phone-line-button" aria-label={x('lineAllReactions')} onClick={() => { phoneSheets.strip(false); phoneSheets.open('react'); }}><Icon name="plus" size={24} /></button>
      <button type="button" className="phone-line-button" aria-label={translate('room', 'close')} onClick={() => phoneSheets.strip(false)}><Icon name="x" size={24} /></button>
    </span>
    {waiting && <span className="visually-hidden" role="status">{x('slowDown', { limit: controls.reactionLimit, seconds: reactionPace.wait() })}</span>}
  </div>;
}
