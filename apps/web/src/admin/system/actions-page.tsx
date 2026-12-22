import { useEffect, useState } from 'react';
import { ACTION_LOG_DAYS, AdminActionListSchema, type AdminActionList } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { AdminSeg, Face } from '../admin-ui.js';
import { whenWords } from '../people/seen.js';
import { explain } from './system-shared.js';
import './system.css';

type Area = 'people' | 'games' | 'rooms' | 'content' | 'system';
type Tab = 'all' | Exclude<Area, 'system'>;
const TABS = ['all', 'people', 'games', 'rooms', 'content'] as const;
const TAB_TEXT = { all: 'tabAll', people: 'tabPeople', games: 'tabGames', rooms: 'tabRooms', content: 'tabContent' } as const;
const AREA_TEXT = { ...TAB_TEXT, system: 'areaSystem' } as const;
/** The board's tag of a line, from what kind of thing changed (“person.added” → People). System lines show under Everything. */
export const areaOf = (action: string): Area => /^(person|role)\./.test(action) ? 'people' : action.startsWith('game.') ? 'games' : action.startsWith('room.') ? 'rooms'
  : /^(storage|health)\./.test(action) ? 'system' : 'content';
/** “person.simple_editor_on” → its text, “Turned on the Simple editor for”; an action this page does not know shows as it is. */
const actionKey = (action: string) => `act_${action.replace(/[.-]/g, '_')}` as TextKeyOf<'admin-system'>;

/** Admin → Action log (board Adm_actions): what the owner and editors changed, newest first, by kind. Kept 90 days. */
export function ActionsPage() {
  const t = useTexts('admin-system'); const tp = useTexts('admin-people');
  const [data, setData] = useState<AdminActionList>(); const [error, setError] = useState(''); const [tab, setTab] = useState<Tab>('all');
  useEffect(() => { void roomApi<unknown>('/api/host/admin/actions').then(raw => setData(AdminActionListSchema.parse(raw))).catch(cause => setError(explain(t, cause))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = (data?.actions ?? []).filter(row => tab === 'all' || areaOf(row.action) === tab);
  const words = (action: string) => { const text = t(actionKey(action)); return text.startsWith('admin-system.') ? action : text; };

  return <div className="sy-page">
    <div className="sy-bar">
      <AdminSeg label={t('actionTabs')} mode="filter" value={tab} onChange={setTab} options={TABS.map(value => ({ value, label: t(TAB_TEXT[value]) }))} />
      <span className="aui-sub sy-right">{t('keptDays', { count: ACTION_LOG_DAYS })}</span>
    </div>
    {error && <p role="alert" className="aui-error">{error}</p>}
    {!data && !error && <p role="status" className="aui-sub">{t('loading')}</p>}
    {data && <ol className="aui-card sy-actions-list">
      {shown.map(row => { const when = whenWords(row.at); const who = row.byOwner ? t('you') : row.actor;
        return <li key={row.id} className="aui-row sy-action">
          <time className="aui-muted sy-action-when" dateTime={row.at} title={new Date(row.at).toLocaleString()}>{tp(when.key, when.vars)}</time>
          <Face name={who} size={24} />
          <span className="sy-action-who aui-ell">{who}</span>
          <span className="sy-grow aui-ell">{words(row.action)}{row.subject && <b> {row.subject}</b>}</span>
          <span className="aui-badge">{t(AREA_TEXT[areaOf(row.action)])}</span>
        </li>; })}
      {!shown.length && <li className="sy-empty aui-sub">{data.actions.length ? t('noActionsHere') : t('noActions')}</li>}
    </ol>}
  </div>;
}
