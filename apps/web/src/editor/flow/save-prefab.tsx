import { useState } from 'react';
import type { PrefabContent } from '@party/contracts';
import type { IconName } from '../../presentation/icons.js';
import { Icon } from '../controls/icons.js';
import { Dialog } from '../../ui/dialog.js';
import { translate } from '../../i18n/texts.js';
import { CONTROLS_TEXTS } from '../controls/controls.text.js';
const t = (key: keyof typeof CONTROLS_TEXTS.en, values?: Record<string, string | number>) => translate(CONTROLS_TEXTS, key, values);
import { newId, roomApi } from '../../room/api.js';

/**
 * "Save as prefab" (board Ed_prefab): a dialog that names the selected scenes (and the connections between them)
 * to insert into any game later, from Add scene › Your prefabs. `scenes` shows what is being saved. One request id
 * per opened dialog, so a repeated click saves it once. With `onClose` (opened from a menu) it starts open; without,
 * it has its own button. What happened is said under it afterwards.
 */
export function SavePrefab({ content, defaultName, scenes = [], onClose, startOpen = false }: { content: () => PrefabContent; defaultName: string; scenes?: { name: string; icon: IconName }[]; onClose?: () => void; startOpen?: boolean }) {
  const [open, setOpen] = useState(Boolean(onClose) || startOpen); const [name, setName] = useState(defaultName); const [prefabId, setPrefabId] = useState(newId);
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const start = () => { setName(defaultName); setPrefabId(newId()); setMessage(null); setOpen(true); };
  const close = () => { setOpen(false); onClose?.(); };
  const save = () => {
    if (busy || !name.trim()) return; setBusy(true); setMessage(null);
    roomApi('/api/host/prefabs', { prefabId, name: name.trim(), content: content() })
      .then(() => { setOpen(false); setMessage({ text: t('saved', { name: name.trim() }), error: false }); },
        (cause: unknown) => setMessage({ text: t(cause instanceof Error && cause.message === 'PREFAB_LIMIT' ? 'limit' : cause instanceof Error && cause.message === 'INVALID_COMMAND' ? 'tooLarge' : 'saveFailed'), error: true }))
      .finally(() => setBusy(false));
  };
  return <div className="save-prefab">
    {open ? <Dialog icon="prefab" title={t('saveAsPrefab').replace(/…$/, '')} width={520} onClose={close} secondary={{ label: t('cancel'), kind: 'ghost', onClick: close }}
      primary={{ label: t(busy ? 'saving' : 'savePrefab'), busy, disabled: !name.trim(), onClick: save }}>
      <div className="prefab-form">
        <label>{t('prefabName')}<input value={name} maxLength={80} required autoFocus onChange={event => setName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); save(); } }} /></label>
        {scenes.length > 0 && <ul className="prefab-scenes" aria-hidden="true">{scenes.slice(0, 6).map((scene, index) => <li key={index}><span><Icon name={scene.icon} size={14} /></span>{scene.name}</li>)}
          {scenes.length > 6 && <li className="prefab-more">+{scenes.length - 6}</li>}</ul>}
        <p className="ui-hint">{t(scenes.length === 1 ? 'prefabWhatOne' : 'prefabWhatMany', { count: Math.max(1, scenes.length) })}</p>
        {message?.error && <p role="alert" className="prefab-error">{message.text}</p>}
      </div>
    </Dialog> : !onClose && <button type="button" className="small-button" onClick={start}>{t('saveAsPrefab')}</button>}
    {message && !open && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'hint warn' : 'hint'}>{message.text}</p>}
  </div>;
}
