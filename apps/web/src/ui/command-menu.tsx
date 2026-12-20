import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import './components.css';
import './motion.css';
import './command-menu.css';

/** One row of a command menu: shown under its group's heading. `always`: listed before anything is typed. */
export interface MenuCommand<Group extends string = string> { key: string; group: Group; icon: IconName; label: string; hint?: string; kbd?: string; disabled?: boolean; run: () => void; always?: boolean }

/**
 * A command menu (Ctrl/⌘ K; boards EditorDesktopCommand and the admin sidebar): without a search it shows the short
 * list (`always`); typing searches every row by its label and hint. ↑ ↓ move, ↵ runs, Esc closes. Groups keep the
 * order given, so the arrow keys follow what is on screen.
 */
export function CommandMenu<Group extends string>({ commands, groups, label, searchLabel, placeholder, onClose }: {
  commands: MenuCommand<Group>[]; groups: readonly { key: Group; label: string }[]; label: string; searchLabel: string; placeholder: string; onClose: () => void;
}) {
  const t = useTexts('ui-components'); const [query, setQuery] = useState(''); const [at, setAt] = useState(0); const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found = words.length ? commands.filter(command => words.every(word => `${command.label} ${command.hint ?? ''}`.toLowerCase().includes(word))) : commands.filter(command => command.always);
    return groups.flatMap(group => found.filter(command => command.group === group.key));
  }, [commands, groups, query]);
  const heading = (group: Group) => groups.find(entry => entry.key === group)?.label;
  const current = Math.min(at, Math.max(0, shown.length - 1));
  useEffect(() => { list.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [current, shown]);
  const run = (command: MenuCommand<Group> | undefined) => { if (!command || command.disabled) return; onClose(); command.run(); };
  const keys = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); if (shown.length) setAt((current + (event.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length); }
    else if (event.key === 'Enter') { event.preventDefault(); run(shown[current]); }
    else if (event.key === 'Tab') event.preventDefault();
  };
  return createPortal(<div className="command-scrim" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="command-menu ui-pop-in" role="dialog" aria-modal="true" aria-label={label} onKeyDown={keys}>
      <label className="command-search">
        <Icon name="search" size={17} /><span className="visually-hidden">{searchLabel}</span>
        <input autoFocus type="text" role="combobox" aria-expanded="true" aria-controls={id} aria-autocomplete="list" aria-activedescendant={shown[current] ? `${id}-${shown[current].key}` : undefined}
          placeholder={placeholder} value={query} onChange={event => { setQuery(event.target.value); setAt(0); }} />
        <kbd>Esc</kbd>
      </label>
      <div ref={list} id={id} className="command-list" role="listbox" aria-label={searchLabel}>
        {!shown.length && <p className="command-empty">{t('commandNothingFound', { query: query.trim() })}</p>}
        {shown.map((command, index) => [
          command.group !== shown[index - 1]?.group && <p key={`${command.group}-head`} className="command-head" role="presentation">{heading(command.group)}</p>,
          <button key={command.key} id={`${id}-${command.key}`} type="button" role="option" tabIndex={-1} aria-selected={index === current} aria-disabled={command.disabled || undefined}
            className={`command-row${index === current ? ' on' : ''}`} onPointerMove={() => setAt(index)} onClick={() => run(command)}>
            <Icon name={command.icon} size={16} /><span className="command-label">{command.label}</span>
            {command.hint && <span className="command-hint">{command.hint}</span>}
            {command.kbd ? <kbd>{command.kbd}</kbd> : <span className="command-nokey" aria-hidden="true" />}
          </button>])}
      </div>
      <div className="command-foot" aria-hidden="true">
        <span><Icon name="arrow-up" size={12} /><Icon name="arrow-down" size={12} /> {t('commandToMove')}</span><span>↵ {t('commandToRun')}</span><span>{t('commandToClose')}</span>
      </div>
    </div>
  </div>, document.body);
}
