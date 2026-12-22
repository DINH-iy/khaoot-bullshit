import { useEffect, useState } from 'react';
import { APP_PERMISSIONS, GAME_PERMISSIONS, PeopleSummarySchema, RoleListSchema, type Permission, type Role } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { Button } from '../../ui/button.js';
import { AdminHeaderActions, useRefreshCounts } from '../admin-shell.js';
import { MoreMenu, Tick } from '../admin-ui.js';
import { ConfirmDialog, NameDialog } from './person-dialogs.js';
import { explainPeople } from './people-errors.js';
import './people.css';

// Admin → Roles (board Adm_roles): the owner's roles and what each may do. People get a role on their page; a shared
// game gets a role per person in the editor's Invite people panel. The server checks every permission on every request.
const NAMES = {
  'games.make': 'permMake', 'games.all': 'permAll', 'media.manage': 'permMedia', 'rooms.rehearse': 'permRehearseApp', 'rooms.host': 'permHost',
  'game.view': 'permView', 'game.edit': 'permEdit', 'game.publish': 'permPublish', 'game.savePoints': 'permSavePoints', 'game.rehearse': 'permRehearse',
  'game.copy': 'permCopy', 'game.share': 'permShare', 'game.remove': 'permRemove',
} as const satisfies Record<Permission, TextKeyOf<'admin-people'>>;
const HINTS = {
  'games.make': 'permMakeHint', 'games.all': 'permAllHint', 'media.manage': 'permMediaHint', 'rooms.rehearse': 'permRehearseAppHint', 'rooms.host': 'permHostHint',
  'game.view': 'permViewHint', 'game.edit': 'permEditHint', 'game.publish': 'permPublishHint', 'game.savePoints': 'permSavePointsHint', 'game.rehearse': 'permRehearseHint',
  'game.copy': 'permCopyHint', 'game.share': 'permShareHint', 'game.remove': 'permRemoveHint',
} as const satisfies Record<Permission, TextKeyOf<'admin-people'>>;

/** The roles, for pickers and the Roles page. */
export function useRoles() {
  const [roles, setRoles] = useState<Role[]>(); const [failed, setFailed] = useState<unknown>();
  const load = () => roomApi<unknown>('/api/host/roles').then(data => { setRoles(RoleListSchema.parse(data).roles); setFailed(undefined); }).catch(cause => setFailed(cause ?? true));
  useEffect(() => { void load(); }, []);
  return { roles, failed, reload: load };
}

type Ask = { kind: 'make' } | { kind: 'rename'; role: Role } | { kind: 'delete'; role: Role };

export function RolesPanel() {
  const t = useTexts('admin-people'); const refreshCounts = useRefreshCounts();
  const { roles, failed, reload } = useRoles(); const [error, setError] = useState(''); const [ask, setAsk] = useState<Ask | null>(null);
  const [players, setPlayers] = useState<number>();
  useEffect(() => { void roomApi<unknown>('/api/host/people/summary').then(data => { const summary = PeopleSummarySchema.parse(data); setPlayers(summary.people - summary.editors); }).catch(() => undefined); }, [roles]);
  const save = (role: Role, body: { name?: string; permissions?: readonly Permission[] }) =>
    roomApi(`/api/host/roles/${role.id}`, { name: body.name ?? role.name, permissions: body.permissions ?? role.permissions }, 'PUT').then(reload);
  return <div className="aui-section-gap">
    <AdminHeaderActions><Button icon="plus" label={t('newRoleButton')} onClick={() => setAsk({ kind: 'make' })} /></AdminHeaderActions>
    {(error || failed !== undefined) && <p role="alert" className="aui-error">{error || explainPeople(t, failed)}</p>}
    {!roles && failed === undefined && <p role="status" className="aui-sub">{t('loading')}</p>}
    {roles && <div className="role-cards">
      {roles.map(role => <RoleCard key={`${role.id}:${role.permissions.join(',')}`} role={role} onError={setError} onSave={permissions => save(role, { permissions })}
        onRename={() => setAsk({ kind: 'rename', role })} onDelete={() => setAsk({ kind: 'delete', role })} />)}
      <RoleCard players={players} />
    </div>}
    {ask?.kind === 'make' && <NameDialog title={t('newRoleTitle')} label={t('name')} action={t('makeRole')} onClose={() => setAsk(null)}
      onSave={name => roomApi('/api/host/roles', { name, permissions: [] }).then(() => { void reload(); refreshCounts(); })} />}
    {ask?.kind === 'rename' && <NameDialog title={t('renameTitle', { name: ask.role.name })} label={t('name')} start={ask.role.name} action={t('save')} onClose={() => setAsk(null)}
      onSave={name => save(ask.role, { name })} />}
    {ask?.kind === 'delete' && <ConfirmDialog title={t('deleteRoleAsk', { name: ask.role.name })} sub={t('deleteRoleAskSub')} action={t('delete')} onClose={() => setAsk(null)}
      onConfirm={() => roomApi(`/api/host/roles/${ask.role.id}/delete`, {}).then(() => { void reload(); refreshCounts(); })} />}
  </div>;
}

/**
 * One role: its name and people, the app permissions as ticks and the shared-game ones as chips; every change saves
 * at once (and goes back if saving fails). Without `role` it is the Player only card: people without a role, nothing ticked.
 */
function RoleCard({ role, players, onSave, onError, onRename, onDelete }: {
  role?: Role; players?: number | undefined; onSave?: (permissions: readonly Permission[]) => Promise<unknown>; onError?: (text: string) => void; onRename?: () => void; onDelete?: () => void;
}) {
  const t = useTexts('admin-people');
  const [permissions, setPermissions] = useState<readonly Permission[]>(role?.permissions ?? []); const [busy, setBusy] = useState(false);
  const toggle = (permission: Permission) => {
    if (!role || !onSave) return;
    const next = permissions.includes(permission) ? permissions.filter(entry => entry !== permission) : [...permissions, permission];
    setPermissions(next); setBusy(true); onError?.('');
    void onSave(next).catch(cause => { setPermissions(role.permissions); onError?.(explainPeople(t, cause)); }).finally(() => setBusy(false));
  };
  const name = role?.name ?? t('playerOnly'); const count = role ? role.people : players;
  const inUse = role ? role.people > 0 || role.shares > 0 : true;
  return <section className="aui-card role-card" aria-label={t('roleCard', { name })}>
    <div className="role-card-head"><h2 className="role-card-name aui-ell">{name}</h2>
      {count !== undefined && <span className="aui-badge" title={role?.shares ? t('sharedGames', { count: role.shares }) : undefined}>{t(count === 1 ? 'peopleOne' : 'peopleMany', { count })}</span>}
      {role && <MoreMenu label={t('moreFor', { name })} items={[
        { label: t('rename'), run: () => onRename?.() },
        { label: t('deleteRole'), danger: true, disabled: role.builtIn || inUse, title: role.builtIn ? t('builtInRole') : inUse ? t('roleInUse') : undefined, run: () => onDelete?.() },
      ]} />}</div>
    <span className="aui-lbl role-card-label">{t('inTheApp')}</span>
    {APP_PERMISSIONS.map(permission => {
      const on = permissions.includes(permission);
      return <button key={permission} type="button" role="checkbox" aria-checked={on} className="role-permission" disabled={!role || busy} onClick={() => toggle(permission)}>
        <Tick on={on} /><span className="role-permission-text"><span className="role-permission-name">{t(NAMES[permission])}</span><span className="aui-sub">{t(HINTS[permission])}</span></span></button>;
    })}
    <span className="aui-lbl role-card-label second">{t('onSharedGame')}</span>
    <div className="role-chips">{GAME_PERMISSIONS.map(permission => {
      const on = permissions.includes(permission);
      return <button key={permission} type="button" aria-pressed={on} className={`role-chip${on ? ' on' : ''}`} title={t(HINTS[permission])} disabled={!role || busy} onClick={() => toggle(permission)}>
        {on && <Icon name="check" size={11} />}{t(NAMES[permission])}</button>;
    })}</div>
    {!role && <span className="aui-sub role-card-note">{t('playerOnlyNote')}</span>}
  </section>;
}
