import { useEffect, useState } from 'react';
import { AdminCleanUpSchema, AdminStorageSchema, STORAGE_PARTS, type AdminCleanUp, type AdminStorage } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { bytes, explain } from './system-shared.js';
import './system.css';

const NAMES = { library: 'partLibrary', history: 'partHistory', uploads: 'partUploads', logs: 'partLogs', database: 'partDatabase2' } as const;

/**
 * Admin → Storage (board Adm_storage): how much the server keeps, split in five parts on one bar, and the clean-up:
 * how much can go now, removed at once with Clean up now (it also runs every 10 minutes by itself).
 */
export function StoragePage() {
  const t = useTexts('admin-system');
  const [data, setData] = useState<AdminStorage>(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState<AdminCleanUp>();
  const load = () => roomApi<unknown>('/api/host/admin/storage').then(raw => { setData(AdminStorageSchema.parse(raw)); setError(''); }).catch(cause => setError(explain(t, cause)));
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const clean = () => { setBusy(true); setDone(undefined);
    void roomApi<unknown>('/api/host/admin/storage/clean-up', {}).then(raw => { setDone(AdminCleanUpSchema.parse(raw)); return load(); })
      .catch(cause => setError(explain(t, cause))).finally(() => setBusy(false)); };
  const total = data ? STORAGE_PARTS.reduce((sum, part) => sum + data.parts[part], 0) : 0;
  const canGo = data?.canGo; const anything = Boolean(canGo && (canGo.files || canGo.updates));

  return <div className="sy-page">
    {error && <p role="alert" className="aui-error">{error}</p>}
    {!data && !error && <p role="status" className="aui-sub">{t('loading')}</p>}
    {data && <>
      <section className="aui-card sy-store" aria-label={t('storageParts')}>
        <p className="sy-store-total"><strong>{bytes(total)}</strong><span className="aui-sub">{t('usedOnServer')}{data.disk && <> · {t('diskFree', { free: bytes(data.disk.free), total: bytes(data.disk.total) })}</>}</span></p>
        <div className="sy-store-bar" aria-hidden="true">{STORAGE_PARTS.map(part => data.parts[part] > 0 &&
          <span key={part} className={`part-${part}`} style={{ flexGrow: data.parts[part], minWidth: 3 }} />)}</div>
        <ul className="sy-store-legend">{STORAGE_PARTS.map(part => <li key={part}><span className={`aui-dot part-${part}`} aria-hidden="true" />{t(NAMES[part])} <span className="aui-muted">{bytes(data.parts[part])}</span></li>)}</ul>
      </section>
      <section className="aui-card sy-clean" aria-labelledby="sy-clean-title">
        <span className="sy-two sy-grow">
          <strong id="sy-clean-title">{t('cleanUp')}</strong>
          <span className="aui-sub">{t('cleanUpSub', { days: data.retentionDays })} {!anything ? t('nothingToClean')
            : canGo!.updates ? t('canGoUpdates', { size: bytes(canGo!.bytes), count: canGo!.updates.toLocaleString('en') }) : t('canGo', { size: bytes(canGo!.bytes) })}</span>
          <span className="aui-sub">{t('cleanUpAuto')}</span>
          {done && <span role="status" className="sy-clean-done">{done.removed || done.updates
            ? [done.removed ? t('cleanedFiles', { count: done.removed, size: bytes(done.bytes) }) : '', done.updates ? t('cleanedUpdates', { count: done.updates }) : ''].filter(Boolean).join(' ')
            : t('cleanedNothing')}</span>}
        </span>
        <Button label={t('cleanUpNow')} busy={busy} busyLabel={t('cleaning')} onClick={clean} />
      </section>
    </>}
  </div>;
}
