import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { HowPicture } from '../../how-it-works/picture.js';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../controls/icons.js';
import { foundCards, wallGroups, type WallCard } from './wall-cards.js';
import './wall.css';

/** Opens a dialog on top of everything and gives the focus back to what opened it. */
export function useModal(): RefObject<HTMLDialogElement | null> {
  const box = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const previous = document.activeElement as HTMLElement | null; const element = box.current; element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  return box;
}

/** A game's picture from How it works on the game's own colour: a card on the wall, and small in the set-up window. */
export function GamePicture({ of, className = '' }: { of: WallCard['how']; className?: string }) {
  return <span className={`setup-picture ht ${className}`} data-tint={of.tint} aria-hidden="true"><HowPicture of={of.key} picture={of.poster} /></span>;
}

export function Card({ card, chosen, middle = false, disabled = false, onPick }: { card: WallCard; chosen: boolean; middle?: boolean; disabled?: boolean; onPick: () => void }) {
  const id = useId();
  // Back to the still picture (its best moment) after it moved: a fresh picture stands there again.
  const [still, setStill] = useState(0); const rest = () => setStill(count => count + 1);
  return <button type="button" className={`setup-card${middle ? ' is-middle' : ''}`} data-game={card.key} aria-pressed={chosen} aria-describedby={id} disabled={disabled} onClick={onPick} onPointerLeave={rest} onBlur={rest}>
    <GamePicture key={still} of={card.how} />
    {chosen && <span className="setup-card-check" aria-hidden="true"><Icon name="check" size={18} /></span>}
    <span className="setup-card-name">{card.name}</span>
    <span className="setup-card-about" id={id}>{card.hint}</span>
  </button>;
}

/**
 * The wall of minigames (canvas page 67): a picture per minigame and per map game, in groups on one page. A chip jumps to
 * its group; Search looks in names and descriptions. `place`: where it was scrolled to, so *Another game* comes back there.
 */
export function MinigameWall({ value, titleId, place, without, onPick, onClose }: { /** Games that cannot be chosen now, such as one that is in this draw already. */ without?: ((key: string) => boolean) | undefined; value?: string | undefined; titleId: string; place?: RefObject<number>; onPick: (key: string) => void; onClose: () => void }) {
  const t = useTexts('minigame-wall'); const [query, setQuery] = useState(''); const groups = useMemo(() => wallGroups().map(group => ({ ...group, cards: group.cards.filter(card => !without?.(card.key)) })).filter(group => group.cards.length), [t]); const shown = useMemo(() => foundCards(groups, query), [groups, query]);
  const list = useRef<HTMLDivElement>(null); const search = useRef<HTMLInputElement>(null); const [at, setAt] = useState('all'); const [middle, setMiddle] = useState<string | null>(null);
  useLayoutEffect(() => {
    const area = list.current!; const chosen = area.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (place?.current) area.scrollTop = place.current; else chosen?.scrollIntoView({ block: 'center' });
    // With a keyboard, typing searches at once; on a touch screen the keys stay away.
    if (matchMedia('(hover: hover)').matches) search.current?.focus({ preventScroll: true }); else area.focus({ preventScroll: true });
  }, []);
  // On a touch screen the picture in the middle moves.
  useEffect(() => {
    const area = list.current; if (!area || matchMedia('(hover: hover)').matches) return;
    const watch = new IntersectionObserver(entries => { for (const entry of entries) if (entry.isIntersecting) setMiddle((entry.target as HTMLElement).dataset['game'] ?? null); }, { root: area, rootMargin: '-46% 0px -46% 0px' });
    area.querySelectorAll('.setup-card').forEach(card => watch.observe(card)); return () => watch.disconnect();
  }, [shown]);
  const scrolled = () => {
    const area = list.current!; if (place) place.current = area.scrollTop;
    const heads = [...area.querySelectorAll<HTMLElement>('[data-group]')]; const top = area.getBoundingClientRect().top + 40;
    const now = area.scrollTop < 8 ? null : area.scrollTop + area.clientHeight >= area.scrollHeight - 2 ? heads.at(-1) : heads.findLast(head => head.getBoundingClientRect().top <= top);
    setAt(now?.dataset['group'] ?? 'all');
  };
  const jump = (key: string) => {
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' as const : 'smooth' as const;
    if (key === 'all') list.current?.scrollTo({ top: 0, behavior: smooth }); else list.current?.querySelector(`[data-group="${key}"]`)?.scrollIntoView({ block: 'start', behavior: smooth });
  };
  // The arrow keys walk over the cards as they lie: up and down to the nearest card in the next row.
  const onKey = (event: KeyboardEvent) => {
    const card = (event.target as HTMLElement).closest<HTMLElement>('.setup-card'); if (!card || !event.key.startsWith('Arrow')) return;
    const cards = [...list.current!.querySelectorAll<HTMLElement>('.setup-card')]; const index = cards.indexOf(card); let next: HTMLElement | undefined;
    if (event.key === 'ArrowRight') next = cards[index + 1]; else if (event.key === 'ArrowLeft') next = cards[index - 1];
    else { const own = card.getBoundingClientRect(); const down = event.key === 'ArrowDown';
      const others = cards.map(other => ({ other, box: other.getBoundingClientRect() })).filter(({ box }) => down ? box.top > own.top + 4 : box.top < own.top - 4);
      const row = down ? Math.min(...others.map(({ box }) => box.top)) : Math.max(...others.map(({ box }) => box.top));
      next = others.filter(({ box }) => Math.abs(box.top - row) < 4).toSorted((a, b) => Math.abs(a.box.left - own.left) - Math.abs(b.box.left - own.left))[0]?.other; }
    event.preventDefault(); next?.focus();
  };
  return <div className="setup-wall" onKeyDown={onKey}>
    <header className="setup-wall-head"><h2 id={titleId}>{t('title')}</h2>
      <label className="setup-wall-search"><Icon name="search" size={18} /><input ref={search} type="search" value={query} placeholder={t('search')} aria-label={t('search')} onChange={event => { setQuery(event.currentTarget.value); list.current!.scrollTop = 0; }}
        onKeyDown={event => { if (event.key === 'Enter' && query.trim() && shown[0]) { event.preventDefault(); onPick(shown[0].cards[0]!.key); } else if (event.key === 'ArrowDown') { event.preventDefault(); list.current?.querySelector<HTMLElement>('.setup-card')?.focus(); } }} /></label>
      <button type="button" className="setup-wall-close ui-press" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button></header>
    {!query.trim() && <div className="setup-wall-chips" role="group" aria-label={t('sorts')}>
      <button type="button" className="setup-chip ui-press" aria-pressed={at === 'all'} onClick={() => jump('all')}>{t('all')}</button>
      {groups.map(group => <button key={group.key} type="button" className="setup-chip ui-press" aria-pressed={at === group.key} onClick={() => jump(group.key)}><Icon name={group.icon} size={17} />{group.name}</button>)}</div>}
    <div ref={list} className="setup-wall-list" tabIndex={-1} onScroll={scrolled}>
      {shown.map(group => <section key={group.key} data-group={group.key} aria-label={group.name}>
        <h3 aria-hidden="true"><Icon name={group.icon} size={18} />{group.name}</h3>
        <div className="setup-wall-cards">{group.cards.map(card => <Card key={card.key} card={card} chosen={card.key === value} middle={card.key === middle} onPick={() => onPick(card.key)} />)}</div></section>)}
      {!shown.length && <p className="setup-wall-none" role="status">{t('none', { query: query.trim() })}</p>}
    </div>
  </div>;
}

/** The wall in a window of its own: where a minigame is chosen for a new scene (the Add scene picker and Add a part). */
export function MinigameWallDialog({ onPick, onClose, without }: { without?: ((key: string) => boolean) | undefined; onPick: (key: string) => void; onClose: () => void }) {
  const box = useModal(); const title = useId();
  return <dialog ref={box} className="setup-window is-wall" aria-labelledby={title} onPointerDown={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onClick={event => { event.stopPropagation(); if (event.target === event.currentTarget) onClose(); }}>
    <MinigameWall titleId={title} without={without} onPick={onPick} onClose={onClose} /></dialog>;
}
