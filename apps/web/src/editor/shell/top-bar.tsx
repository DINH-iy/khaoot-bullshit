import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../presentation/icons.js';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import type { LiveState } from '../live/use-live.js';
import { PeerDots, PeerNames, PeerPanel } from '../live/presence.js';
import { KEYS, type BarPanel, type BarRow, type BarView, type ProblemRow, type PublishModel } from './bar-model.js';
import { LanguageRows, MenuRow, MenuRows, ProblemList, PublishButtons } from './bar-panels.js';
import { Popover } from './popover.js';
import type { SaveState } from './use-draft.js';

export const VIEWS: { view: BarView; short: 'tabFlow' | 'tabScene' | 'tabLook'; full: 'viewFlow' | 'viewScene' | 'viewLook'; key: string; icon: IconName }[] = [
  { view: 'flow', short: 'tabFlow', full: 'viewFlow', key: 'F', icon: 'flow' },
  { view: 'scene', short: 'tabScene', full: 'viewScene', key: 'S', icon: 'scene' },
  { view: 'look', short: 'tabLook', full: 'viewLook', key: 'L', icon: 'look' },
];
const SAVE = { saved: 'saved', pending: 'saving', saving: 'saving', error: 'notSaved' } as const satisfies Record<SaveState, TextKeyOf<'editor-bar'>>;
const SAVE_LONG = { saved: 'saved', pending: 'pending', saving: 'saving', error: 'saveError' } as const satisfies Record<SaveState, TextKeyOf<'editor-shell'>>;

/** Everything the frame shows; the desktop bar and the phone bar draw the same things. */
export interface BarProps {
  view: BarView; setView: (view: BarView) => void; panel: BarPanel; setPanel: (panel: BarPanel) => void;
  title: string; rename: (title: string) => void; readOnly: boolean; mayEdit: boolean; setReadOnly: (next: boolean) => void;
  save: SaveState; minutes: string; overview: string; badge: { label: string; title: string }; builtIn: string | null;
  problems: ProblemRow[]; problemCount: string; game: BarRow[]; places: BarRow[]; theme: BarRow; help: BarRow;
  rehearse: BarRow[] | null; publish: PublishModel | null;
  undo: BarRow; redo: BarRow; live: LiveState; gamesHref: string | undefined;
  /** Your edits (History), next to Undo and Redo on a laptop (owner, 16 Dec 2026: it covered the scene list in the corner). */ history?: ReactNode;
}

/** What the game's save state looks like: a tick, a pulsing dot or a warning, with the short word. The full sentence is there for screen readers. */
export function SaveStatus({ save, extra }: { save: SaveState; extra?: ReactNode }) {
  const t = useTexts('editor-bar'); const long = useTexts('editor-shell');
  return <span role="status" className={`bar-save save-${save}`} title={long(SAVE_LONG[save])}>
    {save === 'saved' ? <Icon name="check" size={13} /> : save === 'error' ? <Icon name="triangle-alert" size={13} /> : <span className="bar-save-dot" aria-hidden="true" />}
    <span aria-hidden="true">{t(SAVE[save])}{extra}</span><span className="visually-hidden">{long(SAVE_LONG[save])}</span>
  </span>;
}

/** The name of the game: looks like text, becomes a field on hover or focus. */
export function TitleField({ title, rename, readOnly }: { title: string; rename: (title: string) => void; readOnly: boolean }) {
  const long = useTexts('editor-shell');
  return <><label className="visually-hidden" htmlFor="game-title">{long('gameName')}</label>
    {/* The hidden copy gives the field the width of its text, so the badges sit right after the name. */}
    <span className="bar-title-box"><span className="bar-title-size" aria-hidden="true">{title || ' '}</span>
      <input id="game-title" className="bar-title title-input" readOnly={readOnly} value={title} maxLength={160} onChange={event => rename(event.target.value)} /></span></>;
}

/**
 * The editor's top bar on a laptop (board EditorDesktop): the p. menu, the game's name and state on the left; Flow /
 * Scene / Look in the middle; Search, Undo, Redo, who is editing, Rehearse and Publish on the right.
 */
export function TopBar(p: BarProps) {
  const t = useTexts('editor-bar'); const long = useTexts('editor-shell'); const s = useTexts('editor-settings');
  const toggle = (panel: BarPanel) => () => p.setPanel(p.panel === panel ? null : panel); const close = () => p.setPanel(null);
  const index = VIEWS.findIndex(entry => entry.view === p.view);
  const names = p.live.peers.map(peer => peer.name);
  // A tip sits next to its button, not inside it: the button's name stays exactly its label.
  const tool = (row: BarRow) => <span className="bar-tip-host"><button type="button" className="bar-icon ui-press" data-guide={row.key} aria-label={row.label} disabled={row.disabled} onClick={row.run}><Icon name={row.icon} size={17} /></button>
    <span className="bar-tip" aria-hidden="true">{row.label}{row.kbd && <span>{row.kbd}</span>}</span></span>;
  return <header className="editor-header editor-bar">
    <div className="bar-start">
      <span className="bar-anchor bar-tip-host">
        <button type="button" className="bar-logo ui-press" data-guide="menu" aria-label={long('gameMenu')} aria-haspopup="menu" aria-expanded={p.panel === 'menu'} onClick={toggle('menu')}>
          <span className="bar-logo-mark" aria-hidden="true" /><Icon name="chevron-down" size={14} className={`bar-chevron${p.panel === 'menu' ? ' open' : ''}`} />
        </button>
        {p.panel !== 'menu' && <span className="bar-tip start" aria-hidden="true">{t('menuTip')}</span>}
        {p.panel === 'menu' && <Popover label={long('gameMenu')} menu align="start" shift={-2} width={290} className="bar-menu" onClose={close}>
          <MenuRows rows={p.game} onPick={close} /><MenuRows rows={p.places} onPick={close} />
          <div className="bar-separator" role="separator" /><MenuRow row={p.theme} onPick={close} />
          <LanguageRows onPick={close}>{row => <MenuRow row={row} onPick={() => undefined} />}</LanguageRows>
          <MenuRow row={p.help} onPick={close} />
        </Popover>}
      </span>
      <div className="bar-names">
        <div className="bar-name-row">
          <TitleField title={p.title} rename={p.rename} readOnly={p.readOnly} />
          <span className="bar-badge" title={p.badge.title}>{p.badge.label}</span>
          {p.builtIn && <span className="bar-badge crumb-builtin" title={long('yourVersionTitle', { title: p.builtIn })}>{t('yourVersion')}</span>}
          {p.readOnly && (p.mayEdit ? <button type="button" className="bar-badge viewing ui-press" aria-label={long('viewingSwitch')} title={long('viewingTitle')} onClick={() => p.setReadOnly(false)}><Icon name="eye" size={12} />{t('viewOnlyBadge')}</button>
            : <span className="bar-badge viewing"><Icon name="eye" size={12} /><span>{long('viewOnly')}</span></span>)}
        </div>
        <div className="bar-state crumb">
          <SaveStatus save={p.save} /><span className="bar-extra" aria-hidden="true">·</span><span className="bar-extra" title={p.overview}>{p.minutes}</span>
          {p.problems.length > 0 && <><span aria-hidden="true">·</span><span className="bar-anchor">
            <button type="button" className="bar-problems-button" aria-haspopup="dialog" aria-expanded={p.panel === 'problems'} onClick={toggle('problems')}><Icon name="triangle-alert" size={13} />{p.problemCount}</button>
            {p.panel === 'problems' && <Popover label={t('problemsButton')} align="start" shift={-86} width={340} className="bar-problems-popover" onClose={close}>
              <p className="bar-popover-head">{t('problemsHead')}</p><ProblemList problems={p.problems} onPick={close} />
            </Popover>}
          </span></>}
        </div>
      </div>
    </div>

    <div className="bar-tabs" role="tablist" aria-label={long('editorView')}>
      <span className="bar-tab-pill" aria-hidden="true" style={{ translate: `${index * 100}% 0` }} />
      {VIEWS.map(entry => <span key={entry.view} className="bar-tip-host" role="presentation"><button type="button" role="tab" className="ui-press" data-guide={`view-${entry.view}`} aria-label={long(entry.full)} aria-selected={p.view === entry.view} onClick={() => p.setView(entry.view)}>
        <Icon name={entry.icon} size={16} /><span className="bar-tab-label">{t(entry.short)}</span></button>
        <span className="bar-tip" aria-hidden="true">{long(entry.full)}<span>{t('goThen', { key: entry.key })}</span></span>
      </span>)}
    </div>

    <div className="bar-tools">
      <button type="button" className="bar-search ui-press" data-guide="search" aria-label={t('searchLabel')} aria-keyshortcuts="Control+K Meta+K" onClick={toggle('command')}><Icon name="search" size={15} /><span className="bar-search-label">{t('search')}</span><kbd data-key={KEYS.search} aria-hidden="true" /></button>
      {tool(p.undo)}{tool(p.redo)}{p.history}
      <span className="bar-divider" aria-hidden="true" />
      <span className="bar-anchor bar-tip-host">
        <button type="button" className="bar-people ui-press" aria-label={s('everyoneEditing')} aria-expanded={p.panel === 'people'} onClick={toggle('people')}><PeerDots live={p.live} /></button><PeerNames live={p.live} />
        {p.panel !== 'people' && <span className="bar-tip" aria-hidden="true">{names.length ? t('peopleEditing', { names: names.join(', ') }) : t('youEditing')}</span>}
        {p.panel === 'people' && <Popover label={s('everyoneEditing')} width={260} onClose={close}><PeerPanel live={p.live} /></Popover>}
      </span>
      {(p.rehearse || p.publish) && <span className="bar-divider" aria-hidden="true" />}
      {p.rehearse && <span className="bar-anchor">
        <button type="button" className="bar-rehearse ui-press" data-guide="rehearse" aria-haspopup="menu" aria-expanded={p.panel === 'rehearse'} onClick={toggle('rehearse')}><Icon name="play" size={13} className="bar-filled" />{t('rehearse')}</button>
        {p.panel === 'rehearse' && <Popover label={t('rehearse')} menu shift={-36} width={300} className="bar-rehearse-menu" onClose={close}>
          <p className="bar-popover-intro">{t('rehearseIntro')}</p><MenuRows rows={p.rehearse} onPick={close} />
        </Popover>}
      </span>}
      {p.publish && <span className="bar-anchor">
        <button type="button" className="bar-publish ui-press" data-guide="publish" aria-haspopup="dialog" aria-expanded={p.panel === 'publish'}
          aria-label={p.problems.length ? t('publishAria', { problems: p.problemCount }) : t('publish')} onClick={toggle('publish')}>
          {t('publish')}{p.problems.length > 0 && <span className="bar-publish-count" aria-hidden="true">{p.problems.length}</span>}</button>
        {p.panel === 'publish' && <Popover label={t('publish')} shift={-32} width={340} className="bar-publish-popover" onClose={close}>
          <div className="bar-publish-head"><strong>{p.publish.title}</strong><span>{p.publish.sub}</span></div>
          {p.problems.length > 0 && <ProblemList problems={p.problems} goLabel={t('goTo')} onPick={close} />}
          <PublishButtons publish={p.publish} onPick={() => undefined} />
        </Popover>}
      </span>}
    </div>
  </header>;
}
