import { useEffect, useState } from 'react';
import { PlayerCaptionSchema } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import './showcase-phone.css';

const s = (key: TextKeyOf<'showcase'>, values?: Record<string, string | number>) => translate('showcase', key, values);
const MAX = 80;

/**
 * A player's own line with what they sent (page 41, owner 23 Dec 2026): optional, up to 80 characters, shown with it once
 * the results are. Folded to one button until used; a saved caption shows with a button to change it.
 */
export function CaptionField({ saved, disabled, onSave }: { saved: string | null; disabled: boolean; onSave: (caption: string | null) => void }) {
  const [open, setOpen] = useState(false); const [text, setText] = useState(saved ?? '');
  useEffect(() => { if (!open) setText(saved ?? ''); }, [saved, open]);
  const clean = text.trim(); const valid = clean === '' || PlayerCaptionSchema.safeParse(clean).success;
  if (!open) return saved
    ? <div className="so-caption-saved"><span className="so-caption-saved-text">“{saved}”</span>
      <button type="button" className="so-caption-edit" disabled={disabled} aria-label={s('captionChange')} onClick={() => setOpen(true)}><Icon name="pencil" size={16} /></button></div>
    : <button type="button" className="so-caption-add" disabled={disabled} onClick={() => setOpen(true)}><Icon name="pencil" size={16} />{s('captionAdd')}</button>;
  return <form className="so-caption-form" onSubmit={event => { event.preventDefault(); if (!valid || disabled) return; onSave(clean || null); setOpen(false); }}>
    <label className="so-caption-label" htmlFor="so-caption-input">{s('captionLabel')}</label>
    <div className="so-caption-row">
      <input id="so-caption-input" type="text" value={text} maxLength={MAX} autoFocus enterKeyHint="done" placeholder={s('captionPlaceholder')} onChange={event => setText(event.target.value)} />
      <button type="submit" className="primary" disabled={disabled || !valid || clean === (saved ?? '')}>{s('captionSave')}</button>
    </div>
    <small className="so-caption-count" aria-live="polite">{s('captionCount', { count: MAX - text.length })}</small>
  </form>;
}
