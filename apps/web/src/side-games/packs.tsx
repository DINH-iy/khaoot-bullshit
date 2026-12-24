import { rumble } from '../room-extras/phone-feedback.js';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { packPrice, PackResultSchema, RARITY_KEYS, type PackItemView, type PackResult, type PackSetView, type RarityKey } from '@party/contracts';
import { newId } from '../room/api.js';
import { chips, sideApi, sideProblem, st } from './side-api.js';
import { Icon } from '../presentation/icons.js';
import { BottomSheet } from '../room-extras/bottom-sheet.js';

const rarityName = (key: string) => { const index = RARITY_KEYS.indexOf(key as RarityKey); return index < 0 ? key : st('rarities').split('|')[index] ?? key; };
const rankOf = (found: PackItemView | undefined) => RARITY_KEYS.indexOf(found?.rarity ?? 'common');
type Lookup = (key: string) => PackItemView | undefined;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Opening a pack, like a pack of trading cards: the sealed foil pack (drag the seal off), then the cards
 * one by one, the best last (tap for the next; "Show all" skips), and the four together at the end. The
 * server has already decided what is inside; this only shows it. With reduced motion the cards show at once.
 */
type Opening = { result: PackResult; set: PackSetView; order: string[]; phase: 'tearing' | 'revealing' | 'done'; shown: number; known: Set<string> };

/**
 * Packs can be previewed for free or bought with chips to collect their items. The owner makes
 * the pack sets (Admin → Chips & packs), each with its own price, chances and items; the player picks one.
 */
export function Packs({ sessionId, balance, onBalance, collection, onCollected, sets, otherItems, forChips }: {
  sessionId: string; balance: number; onBalance: (balance: number) => void; collection: Map<string, number>; onCollected: (items: string[]) => void; forChips: boolean;
  sets: PackSetView[]; otherItems: PackItemView[];
}) {
  const [opening, setOpening] = useState<Opening>(); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [book, setBook] = useState(false);
  const [chosenId, setChosenId] = useState(sets[0]?.id); const chosen = sets.find(set => set.id === chosenId) ?? sets[0];
  const all = [...sets.flatMap(set => set.items), ...otherItems]; const item: Lookup = key => all.find(entry => entry.key === key);
  // The collection below learns the new items once they are shown (not before: that would give the pack away),
  // or when the panel closes halfway.
  const pending = useRef<string[] | null>(null);
  const collect = () => { if (pending.current) { onCollected(pending.current); pending.current = null; } };
  useEffect(() => () => collect(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const open = async () => {
    if (!chosen || busy || (price > 0 && price > balance)) return;
    collect(); setBusy(true); setError(''); const set = chosen;
    try {
      const result = PackResultSchema.parse(await sideApi(sessionId, '/packs', { roundId: newId(), setId: set.id, ...(price === 0 ? { preview: true } : {}) })); onBalance(result.balance);
      pending.current = (result.collected ?? forChips) ? result.items : null;
      // The best card last; equal ones keep the pack's order.
      const order = result.items.map((key, index) => ({ key, index })).sort((a, b) => rankOf(item(a.key)) - rankOf(item(b.key)) || a.index - b.index).map(entry => entry.key);
      const known = new Set(collection.keys());
      if (reducedMotion()) { setOpening({ result, set, order, phase: 'done', shown: order.length, known }); collect(); }
      else setOpening({ result, set, order, phase: 'tearing', shown: 0, known });
    } catch (cause) { setError(sideProblem(cause)); } finally { setBusy(false); }
  };
  const phase = opening?.phase;
  useEffect(() => {
    if (phase !== 'tearing') return;
    const timer = setTimeout(() => setOpening(current => current?.phase === 'tearing' ? { ...current, phase: 'revealing' } : current), 650);
    return () => clearTimeout(timer);
  }, [phase]);
  const next = () => {
    if (!opening) return;
    if (opening.shown >= opening.order.length) { setOpening({ ...opening, phase: 'done' }); collect(); return; }
    setOpening({ ...opening, shown: opening.shown + 1 });
  };
  const showAll = () => { if (opening) { setOpening({ ...opening, phase: 'done', shown: opening.order.length }); collect(); } };
  if (!chosen) return <div className="side-game packs"><p className="pack-hint">{st('noPacks')}</p></div>;
  const owned = chosen.items.filter(entry => collection.has(entry.key)).length;
  const others = otherItems.filter(entry => collection.has(entry.key));
  const price = forChips ? packPrice(chosen) : 0;
  // Board Side_packs: the set tabs, the pack, its chances and the collection bar in the middle; the whole collection folds away at the bottom.
  return <div className="side-game packs">
    <div className="side-stage">
    {/* Which set to open: only before opening or once a pack is done, so a pack is never swapped halfway. */}
    {sets.length > 1 && (!opening || phase === 'done') && <div className="pack-sets" role="radiogroup" aria-label={st('packSet')}>
      {sets.map(set => <button key={set.id} type="button" role="radio" aria-checked={set.id === chosen.id} disabled={busy} className={`pack-set${set.id === chosen.id ? ' chosen' : ''}`} onClick={() => setChosenId(set.id)}>
        <strong>{set.name}</strong>{forChips && set.sale ? <span className="pack-set-sale">{st('off', { percent: set.sale })}</span> : null}
        <small>{forChips ? <><Icon name="coins" size={12} /> {set.sale ? <><s>{set.price.toLocaleString()}</s> {packPrice(set).toLocaleString()}</> : set.price.toLocaleString()} · </> : null}
          {set.items.filter(entry => collection.has(entry.key)).length}/{set.items.length}</small></button>)}
    </div>}
    {opening && phase === 'revealing' && <RevealStack opening={opening} item={item} onNext={next} onShowAll={showAll} />}
    {/* A god pack shows itself only at the end, once every card is turned over. */}
    {opening && phase === 'done' && opening.result.god && <><p className="god-pack-banner" role="status">{st('godPack')}<small>{st('godOnly')}</small></p>
      <span className="pack-confetti" aria-hidden="true">{Array.from({ length: 40 }, (_, index) => <i key={index} style={{ left: `${(index * 29) % 100}%`, animationDelay: `${(index % 9) * 80}ms`, background: ['#ffcf4a', '#ff5fa2', '#7ce0ff', '#c77dff', '#fff'][index % 5] }} />)}</span></>}
    {opening && phase === 'done' && <h3 className="pack-headline">{packHeadline(opening, item)}</h3>}
    {opening && phase === 'done' && <ul className="pack-reveal" aria-label={st('inPack')}>{opening.order.map((key, index) => { const found = item(key); return <li key={`${opening.result.roundId}-${index}`} className={`rarity-${found?.rarity ?? 'common'}`} style={{ animationDelay: `${index * 90}ms` }}>
      <span aria-hidden="true"><ItemArt item={found} /></span><strong>{found?.name ?? key}</strong><small>{rarityName(found?.rarity ?? '')}</small></li>; })}</ul>}
    {opening && phase === 'done' && price > 0 && balance < price && <p className="pack-hint">{st('winMore')}</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {(!opening || phase === 'tearing') && <FoilPack name={chosen.name}
      tearing={phase === 'tearing'} busy={busy} disabled={price > 0 && price > balance} onOpen={() => void open()} />}
    {price === 0 && <p className="pack-hint">{st('freePackHint')}</p>}
    </div>
    {/* The whole collection folds away, so the pack stays the main thing. Items no longer in any pack
        on sale show only to whoever has some. */}
    {phase !== 'revealing' && <div className="side-controls pack-controls">
      {/* Board Side_packs: the big button opens the pack (the tear plays); dragging the seal still works. */}
      <button type="button" className="pack-book-row" aria-haspopup="dialog" onClick={() => setBook(true)}><Icon name="gift" size={20} /><strong>{st('yourCollection')}</strong>
        <progress max={chosen.items.length} value={owned} aria-label={st('ofCount', { name: chosen.name, owned, total: chosen.items.length })} />
        <span aria-hidden="true">{st('ownedOf', { owned, total: chosen.items.length })}</span><Icon name="chevron-right" size={18} /></button>
      <button type="button" className="primary side-go pack-open" disabled={busy || phase === 'tearing' || (price > 0 && price > balance)} onClick={() => void open()}>
        {price === 0 ? st('openFreePack') : st(opening ? 'openAnother' : 'openFor', { amount: chips(price) })}</button>
    </div>}
    {book && <BottomSheet title={st('yourCollection')} onClose={() => setBook(false)}><Collection set={chosen} collection={collection} others={others} /></BottomSheet>}
  </div>;
}

/** What the pack brought (52/16): how many are new, and the best one when it is epic or legendary. */
function packHeadline(opening: Opening, item: Lookup) {
  const fresh = new Set(opening.order.filter(key => !opening.known.has(key))).size;
  const best = opening.order.map(key => item(key)?.rarity ?? 'common').sort((a, b) => RARITY_KEYS.indexOf(b) - RARITY_KEYS.indexOf(a))[0];
  if (!fresh) return st('packNothingNew');
  return best === 'epic' || best === 'legendary' ? st('packNewBest', { count: fresh, rarity: rarityName(best).toLocaleLowerCase() }) : st('packNew', { count: fresh });
}

/** Your collection (52/17): the items by rarity with each rarity's chance; ×2 on doubles, a ? for what you have not found. */
function Collection({ set, collection, others }: { set: PackSetView; collection: Map<string, number>; others: PackItemView[] }) {
  const group = (rarity: RarityKey, entries: PackItemView[], chance: number | null) => entries.length > 0 && <section key={rarity} className={`book-group rarity-${rarity}`} aria-labelledby={`book-${rarity}`}>
    <h3 id={`book-${rarity}`}><span className="book-dot" aria-hidden="true" />{rarityName(rarity)}{chance !== null && <small>{st('chancePercent', { percent: chance })}</small>}</h3>
    <ul className="book-items">{entries.map(entry => { const count = collection.get(entry.key) ?? 0;
      return <li key={entry.key} className={count ? undefined : 'missing'} title={count ? `${entry.name}: ${entry.flavor}` : undefined}>
        {count ? <><span aria-hidden="true"><ItemArt item={entry} /></span><span className="visually-hidden">{entry.name}{count > 1 ? `, ×${count}` : ''}</span>
          {count > 1 && <b aria-hidden="true">×{count}</b>}</> : <><span aria-hidden="true">?</span><span className="visually-hidden">{st('notFound')}</span></>}</li>; })}</ul>
  </section>;
  return <div className="book">
    {RARITY_KEYS.map(rarity => group(rarity, set.items.filter(entry => entry.rarity === rarity), set.chances[rarity]))}
    {others.length > 0 && <><h3 className="book-other">{st('noLonger')}</h3>{RARITY_KEYS.map(rarity => group(rarity, others.filter(entry => entry.rarity === rarity), null))}</>}
  </div>;
}

function FoilPack({ name, tearing, busy, disabled, onOpen }: {
  name: string; tearing: boolean; busy: boolean; disabled: boolean; onOpen: () => void;
}) {
  const grip = useRef<{ id: number; x: number; y: number }>(null);
  const [pull, setPull] = useState({ x: 0, y: 0 });
  const release = () => { grip.current = null; setPull({ x: 0, y: 0 }); };
  useEffect(() => { if (!busy && !tearing) release(); }, [busy, tearing]);
  return <div className="pack-stage">
    <button type="button" className={`foil-pack${tearing ? ' tearing' : ''}`} disabled={disabled || busy || tearing}
      // The pack is for the finger (drag the seal); the Open button under it is the one for keys and screen readers.
      aria-hidden="true" tabIndex={-1}
      style={{ '--foil-x': `${pull.x}px`, '--foil-y': `${pull.y}px` } as CSSProperties}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientY - box.top > 60) return;
        grip.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = grip.current;
        if (!start || start.id !== event.pointerId) return;
        setPull({ x: Math.max(-95, Math.min(95, event.clientX - start.x)), y: Math.max(-55, Math.min(0, event.clientY - start.y)) });
      }}
      onPointerUp={event => {
        const start = grip.current;
        if (!start || start.id !== event.pointerId) return;
        if (Math.hypot(event.clientX - start.x, Math.min(0, event.clientY - start.y)) >= 55) {
          grip.current = null;
          onOpen();
        } else release();
      }}
      onPointerCancel={release}
      onLostPointerCapture={() => { if (grip.current) release(); }}
>
      <span className="foil-top" aria-hidden="true"><span>··············</span></span>
      <span className="foil-body" aria-hidden="true"><span className="foil-shine" /><strong>{name}</strong></span>
    </button>
    <p id="pack-drag-hint" className="pack-hint" role={busy ? 'status' : undefined}>{busy ? st('openingPack') : st('dragPack')}</p>
  </div>;
}

/** An item's picture when it has one, otherwise its emoji. */
export function ItemArt({ item }: { item: PackItemView | undefined }) {
  return item?.image ? <img className="item-art" src={item.image} alt="" draggable={false} /> : <>{item?.emoji}</>;
}

/** The cards one at a time: the latest big and turned over, the earlier ones small above it, the rest still in the stack. */
function RevealStack({ opening, item, onNext, onShowAll }: { opening: Opening; item: Lookup; onNext: () => void; onShowAll: () => void }) {
  const { order, shown } = opening; const current = shown > 0 ? order[shown - 1]! : null; const found = current ? item(current) : undefined;
  const rarity = found?.rarity ?? 'common'; const left = order.length - shown; const last = shown >= order.length;
  // Epic and legendary make the phone buzz briefly (where phones allow it).
  useEffect(() => {
    if (!current || reducedMotion()) return;
    const pattern = rarity === 'legendary' ? [70, 50, 70, 50, 160] : rarity === 'epic' ? [60, 40, 90] : null;
    if (pattern) rumble(pattern);
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const big = rarity === 'epic' || rarity === 'legendary'; const sparks = rarity === 'rare' ? 8 : 16;
  return <div className={`pack-stage revealing reveal-${current ? rarity : 'none'}`}>
    {/* A flash over the whole sheet for epic and legendary, and confetti for legendary. */}
    {current && big && <span key={`flash-${shown}`} className={`pack-flash flash-${rarity}`} aria-hidden="true" />}
    {current && rarity === 'legendary' && <span key={`confetti-${shown}`} className="pack-confetti" aria-hidden="true">{Array.from({ length: 28 }, (_, index) => <i key={index} style={{ left: `${(index * 37) % 100}%`, animationDelay: `${(index % 7) * 90}ms`, background: ['#ffcf4a', '#ff5fa2', '#7ce0ff', '#c77dff', '#fff'][index % 5] }} />)}</span>}
    <ol className="pack-row" aria-label={st('shownSoFar')}>{order.slice(0, Math.max(0, shown - 1)).map((key, index) => { const earlier = item(key); return <li key={index} className={`rarity-${earlier?.rarity ?? 'common'}`} title={earlier?.name}><span aria-hidden="true"><ItemArt item={earlier} /></span></li>; })}
      {/* The cards still to come, as on board Side_reveal (the one in your hand counts as shown). */}
      {Array.from({ length: left }, (_, index) => <li key={`left-${index}`} className="still-to-come" aria-hidden="true">?</li>)}</ol>
    <div className="pack-stack">
      {/* The rest of the stack, face down and all alike (nothing gives away what comes), behind the current card. */}
      {Array.from({ length: Math.min(left, 3) }, (_, index) => <span key={index} className="card-back stacked" style={{ transform: `translate(${(index + 1) * 5}px, ${(index + 1) * 5}px)` }} aria-hidden="true" />)}
      <button type="button" className="card-next" onClick={onNext} aria-label={st(last ? 'seeAll' : shown === 0 ? 'turnFirst' : 'turnNext')}>
        {current ? <span key={shown} className={`pack-card flipped rarity-${rarity}`}>
          <span className="card-face card-back" aria-hidden="true" />
          <span className="card-face card-front">
            {rarity === 'legendary' && <span className="card-rays" aria-hidden="true" />}
            {rarity !== 'common' && <span className="card-burst" aria-hidden="true">{Array.from({ length: sparks }, (_, index) => <i key={index} style={{ transform: `rotate(${index * (360 / sparks)}deg)` }} />)}</span>}
            {rarity === 'rare' && <span className="card-stars" aria-hidden="true">{['✦', '✧', '✦', '✧', '✦'].map((star, index) => <i key={index}>{star}</i>)}</span>}
            <span className="card-emoji" aria-hidden="true"><ItemArt item={found} /></span><strong>{found?.name}</strong><small>{rarityName(rarity)}</small>
            <em className="card-flavor">{found?.flavor}</em>
          </span>
          {big && <span className="card-stamp" aria-hidden="true">{st(rarity === 'legendary' ? 'legendary' : 'epic')}</span>}
        </span> : <span className="pack-card"><span className="card-face card-back" aria-hidden="true" /></span>}
      </button>
    </div>
    <p className="pack-hint" role="status">{current ? `${rarityName(rarity)}: ${found?.name}. ` : ''}{last ? st('tapAll') : st('tapNext', { count: left })}</p>
    <div className="reveal-controls">
      {!last && <button type="button" className="pack-skip" onClick={onShowAll}><Icon name="zap" /> {st('showAll')}</button>}
      <button type="button" className="primary" onClick={onNext}>{st(last ? 'seeAll' : shown === 0 ? 'firstCard' : 'nextCard')}</button>
    </div>
  </div>;
}
