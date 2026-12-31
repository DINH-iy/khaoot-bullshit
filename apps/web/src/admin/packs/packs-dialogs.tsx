import { useEffect, useRef, useState } from 'react';
import { PACK_PICTURE_SIDE, RARITY_KEYS, type Chances, type PackItemView, type PackSetAdmin, type RarityKey } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { Dropdown } from '../../ui/dropdown.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { Icon } from '../../presentation/icons.js';
import { ConfirmDialog } from '../people/person-dialogs.js';
import { NumberBox, RARITY_TEXT, type Send, type Upload } from './packs-page.js';

/**
 * Set settings (beyond board Adm_packs, owner's choice 20 Dec 2026): the name, the chance of each rarity (they add
 * up to 100), the sale, god packs, and removing the set (collections keep its cards).
 */
export function SetSettingsDialog({ set, send, onClose }: { set: PackSetAdmin; send: Send; onClose: () => void }) {
  const t = useTexts('admin-packs');
  const [start] = useState({ name: set.name, onSale: set.onSale, salePercent: set.salePercent, godPackOdds: set.godPackOdds, chances: set.chances });
  const [draft, setDraft] = useState(start);
  const [busy, setBusy] = useState(false); const [removing, setRemoving] = useState(false);
  const total = RARITY_KEYS.reduce((sum, key) => sum + draft.chances[key], 0);
  const chance = (key: RarityKey, value: number) => setDraft({ ...draft, chances: { ...draft.chances, [key]: Math.min(100, value) } as Chances });
  const save = async () => {
    setBusy(true);
    const saved = await send(`/sets/${set.id}`, { ...draft, name: draft.name.trim(), price: set.price, active: set.active }, t('setSaved', { name: draft.name.trim() }));
    setBusy(false); if (saved) onClose();
  };
  if (removing) return <ConfirmDialog title={t('removeSetAsk', { name: set.name })} sub={t('removeSetAskSub')} action={t('remove')} onClose={() => setRemoving(false)}
    onConfirm={() => send(`/sets/${set.id}/delete`, {}, t('setRemoved', { name: set.name })).then(saved => { if (saved) onClose(); })} />;
  return <Dialog title={t('settingsOf', { name: set.name })} unsaved={JSON.stringify(draft) !== JSON.stringify(start)} onClose={onClose} width={480} secondary={{ label: t('cancel'), onClick: onClose }}
    primary={{ label: t('save'), onClick: () => void save(), busy, disabled: total !== 100 || !draft.name.trim() }}>
    <div className="aui-form">
      <label className="aui-field">{t('name')}<input value={draft.name} maxLength={60} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
      <div className="pk-dialog-block"><span className="aui-lbl">{t('rarityChances')}</span>
        <div className="pk-chances">{RARITY_KEYS.map(key => <NumberBox key={key} label={t(RARITY_TEXT[key])} value={draft.chances[key]} onChange={value => chance(key, value)} width={64} suffix="%" />)}</div>
        <span className={`pk-check${total === 100 ? '' : ' warn'}`} aria-live="polite"><Icon name={total === 100 ? 'check' : 'triangle-alert'} size={14} />
          {total === 100 ? t('chancesOk') : t('chancesOff', { total })}</span></div>
      <div className="aui-soft-row"><SwitchRow label={t('onSale')} hint={t('onSaleHint')} on={draft.onSale} onChange={onSale => setDraft({ ...draft, onSale })} /></div>
      <div className="pk-dialog-pair">
        <NumberBox label={t('salePercent')} value={draft.salePercent} onChange={salePercent => setDraft({ ...draft, salePercent: Math.min(99, Math.max(1, salePercent)) })} width={70} suffix="%" />
        <NumberBox label={t('godPack')} value={draft.godPackOdds} onChange={godPackOdds => setDraft({ ...draft, godPackOdds })} width={90} />
      </div>
      <span className="aui-sub">{t('godPackHint')}</span>
      <Button kind="ghost" className="pk-remove" icon="trash-2" label={t('removeSet')} onClick={() => setRemoving(true)} />
    </div>
  </Dialog>;
}

type ItemInput = { name: string; emoji: string; rarity: RarityKey; flavor: string };
/** A card, new or changed: emoji or picture, name, rarity and its line. A saved card's picture is saved at once, a new card's together with the card. */
export function ItemDialog({ set, item: opened, send, upload, onClose }: { set: PackSetAdmin; item: PackItemView | null; send: Send; upload: Upload; onClose: () => void }) {
  // A new card whose picture could not be saved is already in the set: from there on the window changes that card.
  const [item, setItem] = useState(opened);
  const t = useTexts('admin-packs'); const file = useRef<HTMLInputElement>(null);
  const [start] = useState<ItemInput>(item ? { name: item.name, emoji: item.emoji, rarity: item.rarity, flavor: item.flavor } : { name: '', emoji: '', rarity: 'common', flavor: '' });
  const [draft, setDraft] = useState(start);
  const [busy, setBusy] = useState(false); const [image, setImage] = useState(item?.image ?? null);
  // The picture chosen for a card that is not saved yet, shown from this device.
  const [waiting, setWaiting] = useState<{ file: File; url: string } | null>(null); const [refused, setRefused] = useState(false);
  useEffect(() => () => { if (waiting) URL.revokeObjectURL(waiting.url); }, [waiting]);
  const save = async () => {
    setBusy(true);
    const before = new Set(set.items.map(entry => entry.key));
    const saved = item ? await send(`/items/${item.key}`, draft, t('cardSaved', { name: draft.name.trim() })) : await send(`/sets/${set.id}/items`, draft, t('cardAdded', { name: draft.name.trim() }));
    let done = Boolean(saved);
    const made = item ?? saved?.sets.find(entry => entry.id === set.id)?.items.find(entry => !before.has(entry.key));
    if (saved && waiting && made) {
      setItem(made); done = Boolean(await upload(made.key, waiting.file, t('cardAdded', { name: draft.name.trim() })));
      if (!done) { setWaiting(null); setRefused(true); }
    }
    setBusy(false); if (done) onClose();
  };
  const picked = async (chosen: File) => {
    setRefused(false);
    if (!item) { try { (await createImageBitmap(chosen)).close(); setWaiting({ file: chosen, url: URL.createObjectURL(chosen) }); } catch { setRefused(true); } return; }
    setBusy(true);
    const saved = await upload(item.key, chosen, t('pictureSaved', { name: item.name }));
    setBusy(false); if (saved) setImage(saved.sets.flatMap(entry => entry.items).find(entry => entry.key === item.key)?.image ?? null);
  };
  const dropPicture = async () => {
    if (!item) { setWaiting(null); return; } setBusy(true);
    const saved = await send(`/items/${item.key}/picture/delete`, {}, t('pictureRemoved', { name: item.name }));
    setBusy(false); if (saved) setImage(null);
  };
  const shown = waiting?.url ?? image;
  return <Dialog title={item ? t('editCardTitle', { name: item.name }) : t('addCardTitle', { name: set.name })} unsaved={waiting !== null || JSON.stringify(draft) !== JSON.stringify(start)} onClose={onClose} width={460}
    secondary={{ label: t('cancel'), onClick: onClose }} primary={{ label: item ? t('save') : t('addCard'), onClick: () => void save(), busy, disabled: !draft.name.trim() }}>
    <div className="aui-form">
      <div className="pk-card-top">
        <span className="pk-card-face">{shown ? <img src={shown} alt={t('pictureOf', { name: draft.name || t('thisCard') })} /> : <span aria-hidden="true">{draft.emoji || '🙂'}</span>}</span>
        <div className="pk-card-face-tools">
          {!shown && <label className="aui-field">{t('emoji')}<input value={draft.emoji} maxLength={16} placeholder="🙂" onChange={event => setDraft({ ...draft, emoji: event.target.value })} /></label>}
          <span className="pk-card-pictures">
            <input ref={file} type="file" accept="image/*" className="visually-hidden" aria-label={t('choosePicture')} tabIndex={-1}
              onChange={event => { const chosen = event.target.files?.[0]; event.target.value = ''; if (chosen) void picked(chosen); }} />
            <Button kind="secondary" size="sm" icon="image-up" label={shown ? t('otherPicture') : t('usePicture')} disabled={busy} onClick={() => file.current?.click()} />
            {shown && <Button kind="ghost" size="sm" className="pk-remove" label={t('removePicture')} disabled={busy} onClick={() => void dropPicture()} />}
          </span>
          {refused && <span role="alert" className="aui-error">{t('notAPicture')}</span>}
        </div>
      </div>
      <label className="aui-field">{t('name')}<input autoFocus value={draft.name} maxLength={40} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
      <div className="aui-field">{t('rarity')}<Dropdown label={t('rarity')} value={draft.rarity} onChange={value => setDraft({ ...draft, rarity: value as RarityKey })}
        options={RARITY_KEYS.map(value => ({ value, label: t(RARITY_TEXT[value]) }))} /></div>
      <label className="aui-field">{t('flavor')}<input value={draft.flavor} maxLength={120} placeholder={t('flavorPlaceholder')} onChange={event => setDraft({ ...draft, flavor: event.target.value })} /></label>
    </div>
  </Dialog>;
}

/** A picture file made square (cropped to the middle) and PACK_PICTURE_SIDE pixels a side, as a PNG. */
export async function squarePicture(file: File): Promise<Blob> {
  let bitmap: ImageBitmap; try { bitmap = await createImageBitmap(file); } catch { throw new Error('NOT_A_PICTURE'); }
  const side = Math.min(bitmap.width, bitmap.height); const size = Math.max(16, Math.min(PACK_PICTURE_SIDE, side));
  const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
  canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size); bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('NOT_A_PICTURE'); return blob;
}
