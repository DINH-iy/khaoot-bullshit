import { useRef, useState } from 'react';
import { Icon } from '../controls/icons.js';
import { GameStyleFileSchema } from '@party/contracts';
import type { Definition } from '../model.js';
import { layerOf } from './layer.js';
import { translate, type TextKeyOf } from '../../i18n/texts.js';

const t = (key: TextKeyOf<'game-style-json'>) => translate('game-style-json', key);

export function StyleTransfer({ definition, readOnly, apply }: { definition: Definition; readOnly: boolean; apply: (next: Definition) => void }) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [source, setSource] = useState('');
  const [status, setStatus] = useState<'invalid' | 'done' | 'copied' | 'blocked' | 'pasteBlocked' | 'empty'>();
  function serializeStyle() {
    const file = { format: 'party-game-style', version: 1, game: layerOf(definition, { kind: 'game' }),
      scenes: definition.nodes.map(node => ({ key: node.key, parts: node.stages.map(stage => stage['presentation'] ?? {}) })) };
    return JSON.stringify(file, null, 2);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(serializeStyle());
      setStatus('copied');
    } catch { setStatus('blocked'); }
  }
  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setSource(text);
        setStatus(undefined);
      } else {
        setStatus('empty');
      }
    } catch {
      setStatus('pasteBlocked');
    }
    inputRef.current?.focus();
  }
  function download() {
    const url = URL.createObjectURL(new Blob([serializeStyle()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = (definition.title || 'game') + '.style.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function importStyle() {
    try {
      const file = GameStyleFileSchema.parse(JSON.parse(source));
      const parts = new Map(file.scenes.map(scene => [scene.key, scene.parts]));
      const next = { ...definition };
      if (Object.keys(file.game).length) next['presentation'] = file.game;
      else delete next['presentation'];
      next.nodes = definition.nodes.map(node => ({ ...node, stages: node.stages.map((stage, index) => {
        const layer = parts.get(node.key)?.[index];
        if (!layer) return stage;
        const result = { ...stage };
        if (Object.keys(layer).length) result['presentation'] = layer;
        else delete result['presentation'];
        return result;
      }) }));
      apply(next);
      setSource('');
      setStatus('done');
    } catch { setStatus('invalid'); }
  }
  return <details><summary>{t('title')}</summary><p className="hint">{t('hint')}</p>
    <div className="actions">
      <button type="button" onClick={download}>{t('download')}</button>
      <button type="button" onClick={copy}><Icon name={status === 'copied' ? 'check' : 'copy'} size={14} /> {t('copy')}</button>
    </div>
    {!readOnly && <><label>{t('upload')}<input type="file" accept=".json,application/json" onChange={async event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) { try { setSource(await file.text()); setStatus(undefined); } catch { setSource(''); setStatus('invalid'); } }
    }} /></label><label>{t('input')}<textarea ref={inputRef} value={source} onChange={event => { setSource(event.target.value); setStatus(undefined); }} /></label>
    <div className="actions">
      <button type="button" onClick={paste}>{t('paste')}</button>
      <button type="button" disabled={!source.trim()} onClick={importStyle}>{t('apply')}</button>
    </div></>}
    {status && <p role="status">{t(status)}</p>}
  </details>;
}
