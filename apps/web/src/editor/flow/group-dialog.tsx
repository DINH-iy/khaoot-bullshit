import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FLOW_GROUP_COLOURS, FLOW_GROUP_NAME_MAX, type FlowGroupColour } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../controls/icons.js';
import { ColorPicker } from '../../ui/color-picker.js';

function GroupDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  // Escape with the colour picker open closes only the picker. The browser turns that Escape into a request to close
  // the dialog (the picker never sees the key), so the request is handed on to the picker as its Escape.
  return <dialog ref={dialog} className="ed-dialog group-edit-dialog" aria-labelledby={id}
    onCancel={event => {
      event.preventDefault();
      const picker = dialog.current?.querySelector('.color-pop');
      if (picker) picker.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); else onClose();
    }}>
    <h2 id={id}>{title}</h2>
    {children}
  </dialog>;
}

export function RenameGroupDialog({ name, fallback, onClose, onSave }: {
  name: string | undefined; fallback: string; onClose: () => void; onSave: (name: string) => void;
}) {
  const t = useTexts('editor-flow');
  const controls = useTexts('editor-controls');
  const [value, setValue] = useState(name ?? '');
  return <GroupDialog title={t('renameGroup')} onClose={onClose}>
    <form data-unsaved={value !== (name ?? '') || undefined} onSubmit={event => { event.preventDefault(); onSave(value.trim()); }}>
      <label>{t('groupNameField')}<input autoFocus onFocus={event => event.currentTarget.select()} value={value} placeholder={fallback}
        maxLength={FLOW_GROUP_NAME_MAX} onChange={event => setValue(event.currentTarget.value)} /></label>
      <p className="hint">{t('groupNameHint')}</p>
      <div className="actions">
        <button type="button" onClick={onClose}>{controls('cancel')}</button>
        <button className="primary" type="submit" data-popup-save>{t('saveGroupName')}</button>
      </div>
    </form>
  </GroupDialog>;
}

export function GroupColourDialog({ colour, onClose, onSelect }: {
  colour: FlowGroupColour | undefined; onClose: () => void; onSelect: (colour: FlowGroupColour | undefined) => void;
}) {
  const t = useTexts('editor-flow');
  const label = useTexts('flow-group-colours');
  const controls = useTexts('editor-controls');
  const [first] = useState(() => colour?.startsWith('#') ? colour : '#b8430f'); const [custom, setCustom] = useState<string>(first);
  return <GroupDialog title={t('groupColour')} onClose={onClose}>
    <div className="flow-group-colours">
      {(['default', ...FLOW_GROUP_COLOURS] as const).map(choice => {
        const value = choice === 'default' ? undefined : choice;
        return <button type="button" key={choice} data-group-colour={value} aria-pressed={value === colour} onClick={() => onSelect(value)}>
          <span className="flow-group-swatch" aria-hidden="true">{value === undefined ? '—' : value === colour && <Icon name="check" size={14} />}</span><span className="visually-hidden">{label(choice)}</span>
        </button>;
      })}
    </div>
    <div className="flow-group-custom-colour" data-unsaved={custom !== first || undefined}>
      <ColorPicker value={custom} onChange={setCustom} label={label('custom')} opaque>{label('custom')}</ColorPicker>
      <button type="button" className="primary" data-popup-save disabled={custom === colour} onClick={() => onSelect(custom)}>{label('apply')}</button>
    </div>
    <div className="actions"><button type="button" onClick={onClose}>{controls('cancel')}</button></div>
  </GroupDialog>;
}
