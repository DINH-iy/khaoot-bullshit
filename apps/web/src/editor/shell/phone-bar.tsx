import { Icon } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { PeerDots, PeerNames } from '../live/presence.js';
import type { BarRow } from './bar-model.js';
import { MenuRow, ProblemList, PublishButtons } from './bar-panels.js';
import { Sheet } from './popover.js';
import { SaveStatus, TitleField, VIEWS, type BarProps } from './top-bar.js';

/**
 * The editor's top bar on a phone (board EditorPhone): back to your games, the game's name and state, Undo and the
 * ••• game menu, which opens as a sheet (EditorPhoneMenu).
 */
export function PhoneBar(p: BarProps) {
  const t = useTexts('editor-bar'); const long = useTexts('editor-shell'); const close = () => p.setPanel(null);
  const names = p.live.peers.map(peer => peer.name);
  const others = names.length > 1 ? t('editingToo', { names: t('and', { list: names.slice(0, -1).join(', '), last: names.at(-1)! }) }) : names.length ? t('editingTooOne', { name: names[0]! }) : t('onlyYou');
  const find = (key: string) => p.game.find(row => row.key === key);
  const share = find('share'); const viewOnly = find('viewOnly');
  const quick: BarRow[] = [{ ...p.redo, label: t('redo') }, ...(share ? [{ ...share, label: t('share') }] : []), ...(viewOnly ? [viewOnly] : [])];
  const rows = p.game.filter(row => row.key !== 'share' && row.key !== 'viewOnly');
  return <header className="editor-header editor-bar phone">
    {p.gamesHref ? <a className="bar-phone-icon ui-press" href={p.gamesHref} aria-label={t('backToGames')}><Icon name="chevron-left" size={22} /></a> : <span className="bar-phone-gap" />}
    <div className="bar-names">
      <TitleField title={p.title} rename={p.rename} readOnly={p.readOnly} />
      <div className="bar-state crumb"><SaveStatus save={p.save} extra={` · ${p.readOnly ? t('viewOnlyBadge') : p.badge.label}`} />
        {names.length > 0 && <span className="bar-phone-peers"><PeerDots live={p.live} /></span>}<PeerNames live={p.live} /></div>
    </div>
    <button type="button" className="bar-phone-icon muted ui-press" data-guide="undo" aria-label={p.undo.label} disabled={p.undo.disabled} onClick={p.undo.run}><Icon name="undo-2" size={20} /></button>
    <button type="button" className="bar-phone-icon ui-press" data-guide="menu" aria-label={long('gameMenu')} aria-haspopup="dialog" aria-expanded={p.panel === 'menu'} onClick={() => p.setPanel('menu')}><Icon name="ellipsis" size={22} className="bar-dots" /></button>
    {p.panel === 'menu' && <Sheet label={long('gameMenu')} className="bar-menu-sheet" onClose={close}>
      <div className="bar-sheet-top"><div><strong>{p.title}</strong><span>{others}</span></div><span className="bar-sheet-peers"><PeerDots live={p.live} max={4} /></span></div>
      <div className="bar-quick">{quick.map(row => <button key={row.key} type="button" className="ui-press" aria-pressed={row.checked} disabled={row.disabled} onClick={() => { if (row.key !== 'redo') close(); row.run?.(); }}>
        <Icon name={row.icon} size={20} />{row.label}</button>)}</div>
      {/* The other places (host menu, admin) are one step away behind the back arrow, as on the board. */}
      <div className="bar-sheet-rows">{rows.map(row => <MenuRow key={row.key} row={row} role="none" onPick={close} />)}</div>
      <div className="bar-sheet-foot"><span>{t('forYou')}</span>
        <button type="button" className="ui-press" aria-label={p.theme.label} onClick={p.theme.run}><Icon name={p.theme.icon} size={17} />{p.theme.icon === 'moon' ? t('dark') : t('light')}</button>
        <button type="button" className="ui-press" aria-label={p.help.label} onClick={() => { close(); p.help.run?.(); }}><Icon name={p.help.icon} size={17} />{t('help')}</button></div>
    </Sheet>}
  </header>;
}

/**
 * Floating over the bottom of the editor on a phone: the problems (when there are any), Flow / Scene / Look, and
 * the round Play & publish button; the last two open one sheet (EditorPhonePublish).
 */
export function PhoneDock(p: BarProps) {
  const t = useTexts('editor-bar'); const long = useTexts('editor-shell'); const close = () => p.setPanel(null);
  const index = VIEWS.findIndex(entry => entry.view === p.view);
  return <nav className="bar-dock" aria-label={long('editorView')}>
    {p.problems.length > 0 ? <button type="button" className="bar-dock-problems ui-press" aria-label={p.problemCount} onClick={() => p.setPanel('publish')}>
      <Icon name="triangle-alert" size={20} /><span aria-hidden="true">{p.problems.length}</span></button> : <span className="bar-dock-gap" />}
    <div className="bar-dock-tabs" role="tablist" aria-label={long('editorView')}>
      <span className="bar-tab-pill" aria-hidden="true" style={{ translate: `${index * 100}% 0` }} />
      {VIEWS.map(entry => <button key={entry.view} type="button" role="tab" className="ui-press" data-guide={`view-${entry.view}`} aria-label={long(entry.full)} aria-selected={p.view === entry.view} onClick={() => p.setView(entry.view)}>
        <Icon name={entry.icon} size={18} /><span>{t(entry.short)}</span></button>)}
    </div>
    {p.rehearse || p.publish ? <button type="button" className="bar-dock-play ui-press" data-guide="rehearse publish" aria-label={t('playPublishAria')} aria-haspopup="dialog" aria-expanded={p.panel === 'publish'} onClick={() => p.setPanel('publish')}>
      <Icon name="play" size={18} className="bar-filled" /></button> : <span className="bar-dock-gap" />}
    {p.panel === 'publish' && <Sheet label={t('playPublishAria')} className="bar-publish-sheet" onClose={close}>
      <div className="bar-sheet-title"><strong>{t('playPublish')}</strong>{p.publish && <span>{p.publish.phoneSub}</span>}</div>
      {p.problems.length > 0 && <div className="bar-fix"><p>{t('fixBefore', { problems: p.problemCount })}</p><ProblemList problems={p.problems} goLabel={t('goTo')} onPick={close} /></div>}
      {p.rehearse && <div className="bar-sheet-rehearse"><p className="bar-head">{t('rehearseHead')}</p>
        {p.rehearse.map(({ kbd: _key, phone, ...row }) => <MenuRow key={row.key} row={{ ...row, ...(phone && !row.disabled ? phone : {}) }} role="none" onPick={close} />)}</div>}
      {p.publish && <PublishButtons publish={p.publish} onPick={() => undefined} />}
    </Sheet>}
  </nav>;
}
