import { useId, useLayoutEffect, useRef, useState } from 'react';
import { isMinigameKey, MINIGAME_COUNTDOWN_MS, MINIGAMES, parseMinigameSettings } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { updateStage, type Definition, type Node, type Stage } from '../model.js';
import { MinigameFields } from './fields/minigame-fields.js';
import { ScenePreview } from './scene-preview.js';
import { SwitchRow } from '../../ui/switch-row.js';
import './minigame-configuration.css';

type Panel = 'settings' | 'timing' | 'preview';

type Props = { definition: Definition; node: Node; index: number; onApply: (stage: Stage) => void };

/** *Minigame draw*: the games one is drawn from, with the time and text of the scene. A single minigame is set up in editor/minigame/. */
export function MinigameDrawConfiguration(props: Props) {
  const t = useTexts('minigame-configuration');
  const model = useTexts('editor-model');
  const [open, setOpen] = useState(false);
  const stage = props.node.stages[props.index]!;
  return <div className="ed-chosen">
    <strong>{model('kDraw')}</strong>
    <div className="configuration-launch">
      <button type="button" className="small-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>{t('title')}</button>
    </div>
    {open && <ConfigurationDialog {...props} initial={stage} onClose={() => setOpen(false)} />}
  </div>;
}

function ConfigurationDialog({ definition, node, index, onApply, initial, onClose }: Props & { initial: Stage; onClose: () => void }) {
  const t = useTexts('minigame-configuration');
  const model = useTexts('editor-model');
  const fields = useTexts('editor-fields');
  const inspector = useTexts('editor-inspector');
  const rounds = useTexts('roundControls');
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const preview = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(initial);
  const [device, setDevice] = useState<'phone' | 'sharedScreen'>(initial['game'] === 'count-the-dots' ? 'sharedScreen' : 'phone');
  const [panel, setPanel] = useState<Panel>('settings');
  useLayoutEffect(() => {
    if (device === 'sharedScreen') preview.current?.parentElement?.scrollTo({ top: 0 });
  }, [device]);
  const game = String(draft['game'] ?? '');
  const known = isMinigameKey(game);
  const valid = known && parseMinigameSettings(game, draft['settings']) !== null;
  const draftDefinition = updateStage(definition, node.key, index, () => draft);
  const draftNode = draftDefinition.nodes.find(candidate => candidate.key === node.key)!;
  useLayoutEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);

  const fieldsPanel = <div key="fields" className="configuration-fields" role="region" aria-label={panel === 'timing' ? t('timing') : t('settings')}>
    <div className="configuration-pane" hidden={panel === 'timing'}>
      <MinigameFields part="settings" definition={draftDefinition} node={draftNode} index={index}
        onChange={next => {
          const updated = next.nodes.find(candidate => candidate.key === node.key)!.stages[index]!;
          if (updated['game'] !== draft['game']) setDevice(updated['game'] === 'count-the-dots' ? 'sharedScreen' : 'phone');
          setDraft(updated);
        }} />
    </div>
    <div className="configuration-pane" hidden={panel !== 'timing'}>
      <label>{inspector('lMinigame')}
        <textarea rows={1} value={draft.prompt ?? ''} maxLength={2000} onChange={event => {
          const prompt = event.currentTarget.value;
          setDraft(previous => ({ ...previous, prompt }));
        }} />
      </label>
      <div className="configuration-timing">
        <label>{inspector('timer')}
          <input type="number" inputMode="numeric" min={1} max={3600} placeholder={known ? String(MINIGAMES[game].defaultSeconds) : undefined}
            value={typeof draft.durationMs === 'number' ? Math.round(draft.durationMs / 1000) : ''} onChange={event => {
              const seconds = event.currentTarget.valueAsNumber;
              const durationMs = Number.isFinite(seconds) ? Math.round(Math.min(3600, Math.max(1, seconds))) * 1000 : null;
              setDraft(previous => ({ ...previous, durationMs }));
            }} />
        </label>
        <label>{rounds('countdown')}
          <input type="number" min={0} max={15} value={Number(draft['countdownSeconds'] ?? MINIGAME_COUNTDOWN_MS / 1000)}
            onChange={event => {
              const countdownSeconds = Number(event.currentTarget.value);
              if (Number.isInteger(countdownSeconds) && countdownSeconds >= 0 && countdownSeconds <= 15) {
                setDraft(previous => ({ ...previous, countdownSeconds }));
              }
            }} />
        </label>
      </div>
      {/* The Ready moment (game kit): on unless the scene says `ready: false`; a scene with its own explanation waits for the host. */}
      <SwitchRow label={t('ready')} hint={draft['explain'] ? t('readyExplained') : t('readyHint')} disabled={Boolean(draft['explain'])}
        on={!draft['explain'] && draft['ready'] !== false} onChange={on => setDraft(previous => {
          const { ready: _ready, ...rest } = previous; return (on ? rest : { ...rest, ready: false }) as typeof previous;
        })} />
    </div>
  </div>;
  const previewPanel = <div key="preview" className="configuration-preview" ref={preview} role="region" aria-label={fields('preview')}>
    <ScenePreview key={JSON.stringify([game, draft['settings'], draft.durationMs, draft['countdownSeconds'], device])}
      definition={draftDefinition} node={draftNode} index={index} device={device} interactive compactIntro />
  </div>;

  return <dialog className="scene-preview-dialog minigame-configuration" ref={dialog} aria-labelledby={title}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="configuration-window">
      <header>
        <h2 id={title}>{model('kDraw')}</h2></header>
      <div className="configuration-toolbar" data-panel={panel}>
        <div className="segmented configuration-nav" role="group" aria-label={t('title')}>
          <button type="button" aria-pressed={panel === 'settings'} onClick={() => setPanel('settings')}>{t('settings')}</button>
          <button type="button" aria-pressed={panel === 'timing'} onClick={() => setPanel('timing')}>{t('timing')}</button>
          <button className="configuration-preview-tab" type="button" aria-pressed={panel === 'preview'} onClick={() => setPanel('preview')}>{fields('preview')}</button>
        </div>
        <div className="segmented configuration-devices" role="group" aria-label={fields('preview')}>
          {(['phone', 'sharedScreen'] as const).map(choice => <button type="button" key={choice}
            aria-pressed={device === choice} onClick={() => setDevice(choice)}>{fields(choice)}</button>)}
        </div>
      </div>
      <div className="configuration-columns" data-panel={panel} data-device={device}>
        {device === 'sharedScreen' ? [previewPanel, fieldsPanel] : [fieldsPanel, previewPanel]}
      </div>
      <footer className="configuration-actions">
        <button type="button" className="small-button" autoFocus onClick={onClose}>{t('cancel')}</button>
        <button type="button" className="configuration-apply" disabled={!valid} onClick={() => { if (draft !== initial) onApply(draft); onClose(); }}>{t('apply')}</button>
      </footer>
    </div>
  </dialog>;
}
