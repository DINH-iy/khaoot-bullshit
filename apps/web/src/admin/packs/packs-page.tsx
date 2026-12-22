import { useEffect, useState } from 'react';
import { PackAdminSchema, packPrice, PACK_SIZE, RARITY_KEYS, type Economy, type PackAdmin, type PackItemView, type PackSetAdmin, type RarityKey } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { Dropdown } from '../../ui/dropdown.js';
import { showToast } from '../../ui/toasts.js';
import { Icon } from '../../presentation/icons.js';
import { AdminHeaderActions } from '../admin-shell.js';
import { MoreMenu } from '../admin-ui.js';
import { ConfirmDialog } from '../people/person-dialogs.js';
import { ItemDialog, SetSettingsDialog, squarePicture } from './packs-dialogs.js';
import './packs.css';

type Key = TextKeyOf<'admin-packs'>;
export const RARITY_TEXT: Record<RarityKey, Key> = { common: 'rarityCommon', rare: 'rarityRare', epic: 'rarityEpic', legendary: 'rarityLegendary' };
/** Saves a change and shows `done`; answers with the whole page as stored, or null when it did not work (the error shows). */
export type Send = (path: string, body: unknown, done: string) => Promise<PackAdmin | null>;
/** Saves a card's picture (made square and small on this device first). */
export type Upload = (key: string, file: File, done: string) => Promise<PackAdmin | null>;
const NEW_SET = { price: 100, active: false, onSale: false, salePercent: 50, chances: { common: 70, rare: 22, epic: 7, legendary: 1 }, godPackOdds: 500 };
const toNumber = (text: string) => { const value = Number(text.replace(/[^\d]/g, '')); return Number.isFinite(value) ? Math.min(100_000, Math.round(value)) : 0; };
const inPacks = (set: PackSetAdmin) => set.items.filter(item => !item.retired);
/** What one card's chance in a pack slot is: its rarity's chance, shared by the cards of that rarity (board Adm_packs' Chance column). */
const cardChance = (set: PackSetAdmin, item: PackItemView) => set.chances[item.rarity] / Math.max(1, inPacks(set).filter(other => other.rarity === item.rarity).length);

/**
 * Admin → Chips & packs (board Adm_packs): the chip amounts in one row (the rest behind More amounts), the pack
 * sets on the left and the chosen set's cards on the right, each card's chance worked out from its rarity's.
 * The rarity chances, the sale, god packs and removing a set are in Set settings. Every save answers with the
 * whole page as stored; removing a set or a card never takes it from anyone's collection.
 */
export function PacksPage() {
  const t = useTexts('admin-packs');
  const [data, setData] = useState<PackAdmin>(); const [error, setError] = useState(''); const [chosen, setChosen] = useState<string | null>(null);
  const problem = (cause: unknown) => setError(cause instanceof Error && cause.message === 'UNAUTHORIZED' ? t('errorSignedOut') : t('errorSave'));
  useEffect(() => { void roomApi('/api/host/packs').then(reply => setData(PackAdminSchema.parse(reply))).catch(problem); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const send: Send = async (path, body, done) => {
    setError('');
    try { const saved = PackAdminSchema.parse(await roomApi(`/api/host/packs${path}`, body)); setData(saved); showToast({ id: 'packs', tone: 'ok', text: done }); return saved; }
    catch (cause) { problem(cause); return null; }
  };
  const upload: Upload = async (key, file, done) => {
    setError('');
    try {
      const response = await fetch(`/api/host/packs/items/${encodeURIComponent(key)}/picture`, { method: 'POST', credentials: 'same-origin',
        headers: { 'x-party-request': '1', 'content-type': 'image/png' }, body: await squarePicture(file) });
      const reply = await response.json() as { ok: boolean; data?: unknown; error?: { code: string } };
      if (!reply.ok) throw new Error(reply.error?.code ?? 'FAILED');
      const saved = PackAdminSchema.parse(reply.data); setData(saved); showToast({ id: 'packs', tone: 'ok', text: done }); return saved;
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'NOT_A_PICTURE') setError(t('notAPicture')); else problem(cause);
      return null;
    }
  };
  // A new set opens at once (hidden from players until it is made active).
  const addSet = async () => {
    const before = new Set(data?.sets.map(set => set.id));
    const saved = await send('/sets', { name: t('newSetName'), ...NEW_SET }, t('setAdded'));
    const made = saved?.sets.find(set => !before.has(set.id)); if (made) setChosen(made.id);
  };
  const set = data?.sets.find(entry => entry.id === chosen) ?? data?.sets[0];
  return <div className="pk-page">
    <AdminHeaderActions><Button icon="plus" label={t('newSet')} onClick={() => void addSet()} /></AdminHeaderActions>
    {error && <p role="alert" className="aui-error">{error}</p>}
    {!data && !error && <p role="status" className="aui-sub">{t('loading')}</p>}
    {data && <>
      <Amounts key={JSON.stringify(data.economy)} economy={data.economy} onSave={economy => void send('/economy', economy, t('amountsSaved'))} />
      {data.sets.length === 0 ? <p className="aui-sub">{t('noSets')}</p> : <div className="pk-grid">
        <nav className="aui-card aui-table pk-sets" aria-label={t('sets')}>{data.sets.map(entry =>
          <button key={entry.id} type="button" className={`aui-row pk-set-line${entry.id === set?.id ? ' on' : ''}`} aria-current={entry.id === set?.id ? 'true' : undefined} onClick={() => setChosen(entry.id)}>
            <SetIcon set={entry} />
            <span className="pk-set-text"><span className="pk-set-name aui-ell">{entry.name}</span>
              <span className="aui-sub aui-ell">{t('setLine', { cards: inPacks(entry).length, price: packPrice(entry).toLocaleString() })}{entry.onSale ? ` · ${t('onSaleShort', { percent: entry.salePercent })}` : ''}</span></span>
            <span className={`pk-state${entry.active ? ' on' : ''}`}>{entry.active ? t('active') : t('hidden')}</span>
          </button>)}</nav>
        {set && <SetCard key={set.id} set={set} send={send} upload={upload} />}
      </div>}
    </>}
  </div>;
}

/** The set's own picture: its first card's picture or emoji. */
function SetIcon({ set }: { set: PackSetAdmin }) {
  const first = inPacks(set)[0];
  return <span className="pk-set-icon" aria-hidden="true">{first?.image ? <img src={first.image} alt="" /> : first?.emoji || <Icon name="gift" size={16} />}</span>;
}

/** The chips row (board: Start with, Per round played, Save amounts); More amounts shows what places and wins earn. */
function Amounts({ economy, onSave }: { economy: Economy; onSave: (economy: Economy) => void }) {
  const t = useTexts('admin-packs'); const [draft, setDraft] = useState(economy); const [more, setMore] = useState(false);
  const earn = (change: Partial<Economy['earn']>) => setDraft({ ...draft, earn: { ...draft.earn, ...change } });
  const place = (index: 0 | 1 | 2, value: number) => { const next = [...draft.earn.place] as Economy['earn']['place']; next[index] = value; earn({ place: next }); };
  const changed = JSON.stringify(draft) !== JSON.stringify(economy);
  return <section className="aui-card pk-amounts" aria-labelledby="pk-chips">
    <div className="pk-amounts-row">
      <h2 id="pk-chips" className="pk-amounts-title">{t('chips')}</h2>
      <NumberBox label={t('startWith')} value={draft.startChips} onChange={startChips => setDraft({ ...draft, startChips })} width={110} />
      <NumberBox label={t('perRound')} value={draft.earn.played} onChange={played => earn({ played })} width={90} />
      <Button kind="ghost" size="sm" icon={more ? 'chevron-up' : 'chevron-down'} label={more ? t('fewerAmounts') : t('moreAmounts')} onClick={() => setMore(!more)} />
      <span className="pk-gap" />
      {changed && <Button kind="ghost" label={t('undo')} onClick={() => setDraft(economy)} />}
      <Button label={t('saveAmounts')} disabled={!changed} onClick={() => onSave(draft)} />
    </div>
    {more && <div className="pk-amounts-more">
      <NumberBox label={t('perPoint')} value={draft.earn.perPoint} onChange={perPoint => earn({ perPoint: Math.min(100, perPoint) })} width={70} />
      <NumberBox label={t('place1')} value={draft.earn.place[0]} onChange={value => place(0, value)} width={80} />
      <NumberBox label={t('place2')} value={draft.earn.place[1]} onChange={value => place(1, value)} width={80} />
      <NumberBox label={t('place3')} value={draft.earn.place[2]} onChange={value => place(2, value)} width={80} />
      <NumberBox label={t('minigameWon')} value={draft.earn.roundWin} onChange={roundWin => earn({ roundWin })} width={80} />
      <NumberBox label={t('arcadeWon')} value={draft.earn.arcadeWin} onChange={arcadeWin => earn({ arcadeWin })} width={80} />
      <span className="aui-sub pk-more-note">{t('amountsNote')}</span>
    </div>}
  </section>;
}

/** A label beside a number field (board: “Start with [1,000]”); typing keeps digits only. */
export function NumberBox({ label, value, onChange, width, disabled = false, suffix }: { label: string; value: number; onChange?: (value: number) => void; width: number; disabled?: boolean; suffix?: string }) {
  return <label className="pk-number"><span>{label}</span>
    <span className="pk-number-box" style={{ width }}><input inputMode="numeric" value={value.toLocaleString()} disabled={disabled} readOnly={!onChange}
      onChange={event => onChange?.(toNumber(event.target.value))} />{suffix && <span className="aui-muted">{suffix}</span>}</span></label>;
}

/** The chosen set (board Adm_packs' right side): price, cards per pack, Active/Hidden, then its cards with their chances. */
function SetCard({ set, send, upload }: { set: PackSetAdmin; send: Send; upload: Upload }) {
  const t = useTexts('admin-packs');
  const [price, setPrice] = useState(set.price); const [settings, setSettings] = useState(false);
  const [editing, setEditing] = useState<PackItemView | 'new' | null>(null); const [removing, setRemoving] = useState<PackItemView | null>(null);
  const items = inPacks(set);
  const input = { name: set.name, price: set.price, active: set.active, onSale: set.onSale, salePercent: set.salePercent, chances: set.chances, godPackOdds: set.godPackOdds };
  const missing = RARITY_KEYS.filter(key => set.chances[key] > 0 && !items.some(item => item.rarity === key));
  const savePrice = () => { if (price !== set.price) void send(`/sets/${set.id}`, { ...input, price }, t('priceSaved', { name: set.name })); };
  return <section className="aui-card pk-set" aria-labelledby="pk-set-name">
    <div className="pk-set-head">
      <SetIcon set={set} /><h2 id="pk-set-name" className="pk-set-title aui-ell">{set.name}</h2>
      {set.onSale && <span className="aui-badge accent">{t('onSaleShort', { percent: set.salePercent })}</span>}
      <span className="pk-gap" />
      <span onBlur={savePrice} onKeyDown={event => { if (event.key === 'Enter') savePrice(); }}><NumberBox label={t('price')} value={price} onChange={setPrice} width={90} /></span>
      <NumberBox label={t('cardsPerPack')} value={PACK_SIZE} width={70} disabled />
      <Dropdown className="pk-state-pick" label={t('stateOf', { name: set.name })} value={set.active ? 'active' : 'hidden'}
        options={[{ value: 'active', label: t('active') }, { value: 'hidden', label: t('hidden') }]}
        onChange={value => void send(`/sets/${set.id}`, { ...input, active: value === 'active' }, value === 'active' ? t('nowActive', { name: set.name }) : t('nowHidden', { name: set.name }))} />
      <Button kind="secondary" icon="sliders-horizontal" label={t('setSettings')} onClick={() => setSettings(true)} />
    </div>
    <div className="pk-cards" role="table" aria-label={t('cardsIn', { name: set.name })}>
      <div className="aui-th" role="row"><span role="columnheader" className="pk-c-icon"><span className="visually-hidden">{t('picture')}</span></span>
        <span role="columnheader" className="pk-c-name">{t('card')}</span><span role="columnheader" className="pk-c-rarity">{t('rarity')}</span>
        <span role="columnheader" className="pk-c-chance num">{t('chance')}</span><span className="pk-c-more" /></div>
      {items.map(item => <div key={item.key} className="aui-row pk-card" role="row">
        <span role="cell" className="pk-c-icon">{item.image ? <img src={item.image} alt="" /> : <span aria-hidden="true">{item.emoji}</span>}</span>
        <span role="cell" className="pk-c-name"><span className="aui-ell">{item.name}</span>{item.flavor && <span className="aui-sub aui-ell">{item.flavor}</span>}</span>
        <span role="cell" className="pk-c-rarity"><span className={`pk-rarity ${item.rarity}`}>{t(RARITY_TEXT[item.rarity])}</span></span>
        <span role="cell" className="pk-c-chance num">{formatChance(cardChance(set, item))}</span>
        <span role="cell" className="pk-c-more"><MoreMenu label={t('moreFor', { name: item.name })} items={[
          { label: t('editCard'), run: () => setEditing(item) },
          { label: t('removeCard'), danger: true, run: () => setRemoving(item) },
        ]} /></span>
      </div>)}
      {!items.length && <p className="aui-sub pk-none">{t('noCards')}</p>}
    </div>
    <div className="pk-foot">
      <Button kind="secondary" icon="plus" label={t('addCard')} onClick={() => setEditing('new')} />
      <span className="pk-gap" />
      {missing.length ? <span className="pk-check warn"><Icon name="triangle-alert" size={14} />{t('missingRarity', { rarities: missing.map(key => t(RARITY_TEXT[key]).toLowerCase()).join(` ${t('or')} `) })}</span>
        : <span className="pk-check"><Icon name="check" size={14} />{t('chancesOk')}</span>}
    </div>
    {settings && <SetSettingsDialog set={set} send={send} onClose={() => setSettings(false)} />}
    {editing && <ItemDialog set={set} item={editing === 'new' ? null : editing} send={send} upload={upload} onClose={() => setEditing(null)} />}
    {removing && <ConfirmDialog title={t('removeCardAsk', { name: removing.name })} sub={t('removeCardAskSub')} action={t('remove')} onClose={() => setRemoving(null)}
      onConfirm={() => send(`/items/${removing.key}/delete`, {}, t('cardRemoved', { name: removing.name }))} />}
  </section>;
}

/** A chance as the board writes it: whole percent, or one decimal under 10 % when it is not whole. */
export const formatChance = (value: number) => `${value >= 10 || Number.isInteger(value) ? Math.round(value) : value.toFixed(1)}%`;
