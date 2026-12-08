import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { BAR_TEXTS } from './bar.text.js';
import type { Command } from './bar-model.js';

const GROUPS = { scenes: 'groupScenes', add: 'groupAdd', game: 'groupGame', goTo: 'groupGoTo' } as const satisfies Record<Command['group'], keyof typeof BAR_TEXTS.en>;

/**
 * The command menu (Ctrl/⌘ K, board EditorDesktopCommand): find a scene, add one, or run a command. Without a
 * search it shows the short list (`always`); typing searches every scene and command. ↑ ↓ move, ↵ runs, Esc closes.
 */
export function CommandMenu({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const t = useTexts(BAR_TEXTS); const [query, setQuery] = useState(''); const [at, setAt] = useState(0); const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found = words.length ? commands.filter(command => words.every(word => `${command.label} ${command.hint ?? ''}`.toLowerCase().includes(word))) : commands.filter(command => command.always);
    // Kept in group order, so the arrow keys follow what is on screen.
    return (Object.keys(GROUPS) as Command['group'][]).flatMap(group => found.filter(command => command.group === group));
  }, [commands, query]);
  const current = Math.min(at, Math.max(0, shown.length - 1));
  useEffect(() => { list.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [current, shown]);
  const run = (command: Command | undefined) => { if (!command || command.disabled) return; onClose(); command.run(); };
  const keys = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); if (shown.length) setAt((current + (event.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length); }
    else if (event.key === 'Enter') { event.preventDefault(); run(shown[current]); }
    else if (event.key === 'Tab') event.preventDefault();
  };
  return createPortal(<div className="command-scrim" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="command-menu ui-pop-in" role="dialog" aria-modal="true" aria-label={t('commandMenu')} onKeyDown={keys}>
      <label className="command-search">
        <Icon name="search" size={17} /><span className="visually-hidden">{t('searchLabel')}</span>
        <input autoFocus type="text" role="combobox" aria-expanded="true" aria-controls={id} aria-autocomplete="list" aria-activedescendant={shown[current] ? `${id}-${shown[current].key}` : undefined}
          placeholder={t('searchPlaceholder')} value={query} onChange={event => { setQuery(event.target.value); setAt(0); }} />
        <kbd>Esc</kbd>
      </label>
      <div ref={list} id={id} className="command-list" role="listbox" aria-label={t('searchLabel')}>
        {!shown.length && <p className="command-empty">{t('nothingFound', { query: query.trim() })}</p>}
        {shown.map((command, index) => [
          command.group !== shown[index - 1]?.group && <p key={`${command.group}-head`} className="command-head" role="presentation">{t(GROUPS[command.group])}</p>,
          <button key={command.key} id={`${id}-${command.key}`} type="button" role="option" tabIndex={-1} aria-selected={index === current} aria-disabled={command.disabled || undefined}
            className={`command-row${index === current ? ' on' : ''}`} onPointerMove={() => setAt(index)} onClick={() => run(command)}>
            <Icon name={command.icon} size={16} /><span className="command-label">{command.label}</span>
            {command.hint && <span className="command-hint">{command.hint}</span>}
            {command.kbd ? <kbd>{command.kbd}</kbd> : <span className="command-nokey" aria-hidden="true" />}
          </button>])}
      </div>
      <div className="command-foot" aria-hidden="true">
        <span><Icon name="arrow-up" size={12} /><Icon name="arrow-down" size={12} /> {t('toMove')}</span><span>↵ {t('toRun')}</span><span>{t('toClose')}</span>
      </div>
    </div>
  </div>, document.body);
}
