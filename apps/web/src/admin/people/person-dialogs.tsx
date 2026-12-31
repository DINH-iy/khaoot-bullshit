import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { PersonKeyViewSchema, type PersonKeyView, type Role } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { Dialog } from '../../ui/dialog.js';
import { Dropdown } from '../../ui/dropdown.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { Button } from '../../ui/button.js';
import { Icon } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { explainPeople } from './people-errors.js';

/** The personal link is opened on the person's phone; the key after # never reaches the server's logs. */
export const personalLink = (key: string) => `${location.origin}/#person=${key}`;
/** A role picker's options: Player only (no role), then the owner's roles. */
export const roleOptions = (roles: Role[] | undefined, playerOnly: string) => [{ value: '', label: playerOnly }, ...(roles ?? []).map(role => ({ value: role.id, label: role.name }))];

/** Add a person (board Adm_addPerson): a name, their role and the Simple editor; their key shows right after. */
export function AddPersonDialog({ roles, onClose, onAdded }: { roles: Role[] | undefined; onClose: () => void; onAdded: (view: PersonKeyView) => void }) {
  const t = useTexts('admin-people');
  const [name, setName] = useState(''); const [roleId, setRoleId] = useState(''); const [simple, setSimple] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const add = () => {
    if (!name.trim() || busy) return; setBusy(true); setError('');
    void roomApi('/api/host/people', { name: name.trim(), roleId: roleId || null, simpleEditor: simple })
      .then(view => onAdded(PersonKeyViewSchema.parse(view))).catch(cause => { setError(explainPeople(t, cause)); setBusy(false); });
  };
  return <Dialog title={t('addTitle')} unsaved={Boolean(name.trim() || roleId || simple)} onClose={onClose} width={460} secondary={{ label: t('cancel'), onClick: onClose }}
    primary={{ label: t('addPerson'), onClick: add, busy, disabled: !name.trim() }}>
    <form className="aui-form" onSubmit={event => { event.preventDefault(); add(); }}>
      <label className="aui-field">{t('name')}<input autoFocus value={name} maxLength={40} required onChange={event => setName(event.target.value)} /></label>
      <div className="aui-field"><span id="add-person-role">{t('newRole')}</span>
        <Dropdown label={t('newRole')} value={roleId} options={roleOptions(roles, t('playerOnly'))} onChange={setRoleId} /></div>
      <div className="aui-soft-row"><SwitchRow label={t('simpleEditor')} hint={t('simpleHint')} on={simple} onChange={setSimple} /></div>
      <span className="aui-sub">{t('addNote')}</span>
      {error && <p role="alert" className="aui-error">{error}</p>}
      <button type="submit" hidden />
    </form>
  </Dialog>;
}

/** A person's key, shown once (board Adm_newKey): large, Copy key and Copy link, and a small QR code to scan. */
export function KeyDialog({ view, onDone }: { view: PersonKeyView; onDone: () => void }) {
  const t = useTexts('admin-people'); const url = personalLink(view.key); const [copied, setCopied] = useState('');
  const image = useMemo(() => { try { const qr = qrcode(0, 'M'); qr.addData(url, 'Byte'); qr.make(); return qr.createDataURL(4, 8); } catch { return null; } }, [url]);
  const copy = (what: string, value: string) => { void navigator.clipboard.writeText(value).then(() => setCopied(what)).catch(() => setCopied('')); };
  return <Dialog title={t('keyTitle', { name: view.name })} sub={t('keySub', { name: view.name })} onClose={onDone} width={480} primary={{ label: t('done'), onClick: onDone }}>
    <div className="aui-key-dialog">
      <p className="aui-key">{view.key}</p>
      <div className="aui-key-buttons">
        <Button kind="secondary" icon={copied === 'key' ? 'check' : 'copy'} label={copied === 'key' ? t('keyCopied') : t('copyKey')} onClick={() => copy('key', view.key)} />
        <Button kind="secondary" icon={copied === 'link' ? 'check' : 'globe'} label={copied === 'link' ? t('linkCopied') : t('copyLink')} onClick={() => copy('link', url)} />
      </div>
      {image && <div className="aui-qr"><img src={image} alt={t('qrAlt', { name: view.name })} width={72} height={72} /><span>{t('qrHint')}</span></div>}
      <p className="aui-note"><Icon name="key-round" size={14} />{t('keyLost', { name: view.name })}</p>
    </div>
  </Dialog>;
}

/** One name to type (renaming a person, making or renaming a group or a role). */
export function NameDialog({ title, label, start = '', action, onClose, onSave }: {
  title: string; label: string; start?: string; action: string; onClose: () => void; onSave: (name: string) => Promise<unknown>;
}) {
  const t = useTexts('admin-people'); const [name, setName] = useState(start); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const save = () => {
    const next = name.trim(); if (!next || busy) return; if (next === start) { onClose(); return; }
    setBusy(true); setError(''); void onSave(next).then(onClose).catch(cause => { setError(explainPeople(t, cause)); setBusy(false); });
  };
  return <Dialog title={title} unsaved={name !== start} onClose={onClose} width={420} secondary={{ label: t('cancel'), onClick: onClose }} primary={{ label: action, onClick: save, busy, disabled: !name.trim() }}>
    <form className="aui-form" onSubmit={event => { event.preventDefault(); save(); }}>
      <label className="aui-field">{label}<input autoFocus value={name} maxLength={40} onChange={event => setName(event.target.value)} /></label>
      {error && <p role="alert" className="aui-error">{error}</p>}
      <button type="submit" hidden />
    </form>
  </Dialog>;
}

/** Asks before something that cannot be undone, or that signs someone out; the red button runs it. */
export function ConfirmDialog({ title, sub, action, danger = true, onClose, onConfirm }: {
  title: string; sub: string; action: string; danger?: boolean; onClose: () => void; onConfirm: () => Promise<unknown>;
}) {
  const t = useTexts('admin-people'); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const run = () => { setBusy(true); setError(''); void onConfirm().then(onClose).catch(cause => { setError(explainPeople(t, cause)); setBusy(false); }); };
  return <Dialog title={title} sub={sub} onClose={onClose} width={440} danger={danger} secondary={{ label: t('cancel'), onClick: onClose }}
    primary={{ label: action, onClick: run, busy }}>
    {error ? <p role="alert" className="aui-error">{error}</p> : null}
  </Dialog>;
}
