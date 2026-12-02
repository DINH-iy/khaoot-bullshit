import { useRef, useState } from 'react';
import { GameStyleFileSchema } from '@party/contracts';
import type { Definition } from '../model.js';
import { layerOf } from './layer.js';
import { defineTexts, translate } from '../../i18n/texts.js';

const labels = defineTexts('game-style-json', {
  paste: 'Paste JSON', pasteBlocked: 'Clipboard unavailable. Paste directly into the text field.', empty: 'The clipboard contains no text.',
  copy: 'Copy JSON', copied: 'Style JSON copied.', blocked: 'Clipboard access was blocked. Use Export JSON.',
  title: 'Game style JSON', download: 'Export JSON', input: 'Paste style JSON', upload: 'Open JSON file', apply: 'Apply style',
  hint: 'Includes the whole game look and matching scene parts. Fonts and media use library references.',
  invalid: 'Check the file. A version 1 game style JSON object is required.', done: 'Game style imported.',
}, { nl: {
  paste: 'JSON plakken', pasteBlocked: 'Klembord niet beschikbaar. Plak rechtstreeks in het tekstveld.', empty: 'Het klembord bevat geen tekst.',
  copy: 'JSON kopiëren', copied: 'Stijl-JSON gekopieerd.', blocked: 'Klembordtoegang is geblokkeerd. Gebruik JSON exporteren.',
  title: 'Spelstijl als JSON', download: 'JSON exporteren', input: 'Plak stijl-JSON', upload: 'JSON-bestand openen', apply: 'Stijl toepassen',
  hint: 'Bevat de spelstijl en bijpassende scèneonderdelen. Lettertypen en media verwijzen naar de bibliotheek.',
  invalid: 'Controleer het bestand. Een spelstijl in JSON-formaat met versie 1 is vereist.', done: 'Spelstijl geïmporteerd.',
}, de: {
  paste: 'JSON einfügen', pasteBlocked: 'Zwischenablage nicht verfügbar. Füge den Text direkt ins Textfeld ein.', empty: 'Die Zwischenablage enthält keinen Text.',
  copy: 'JSON kopieren', copied: 'Stil-JSON kopiert.', blocked: 'Zugriff auf die Zwischenablage blockiert. Verwende JSON exportieren.',
  title: 'Spielstil als JSON', download: 'JSON exportieren', input: 'Stil-JSON einfügen', upload: 'JSON-Datei öffnen', apply: 'Stil anwenden',
  hint: 'Enthält den Spielstil und passende Szenenteile. Schriften und Medien verweisen auf die Bibliothek.',
  invalid: 'Eine Spielstil-JSON-Datei der Version 1 ist erforderlich.', done: 'Spielstil importiert.',
}, ro: {
  paste: 'Lipește JSON', pasteBlocked: 'Clipboard indisponibil. Lipește direct în câmpul de text.', empty: 'Clipboardul nu conține text.',
  copy: 'Copiază JSON', copied: 'Stilul JSON a fost copiat.', blocked: 'Accesul la clipboard a fost blocat. Folosește Exportă JSON.',
  title: 'Stilul jocului în JSON', download: 'Exportă JSON', input: 'Lipește stilul JSON', upload: 'Deschide fișierul JSON', apply: 'Aplică stilul',
  hint: 'Include stilul jocului și părțile scenelor corespunzătoare. Fonturile și fișierele media folosesc referințe la bibliotecă.',
  invalid: 'Este necesar un obiect JSON de stil de joc cu versiunea 1.', done: 'Stil importat.',
} });
const t = (key: keyof typeof labels.en) => translate(labels, key);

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
      <button type="button" onClick={copy}>{t('copy')}</button>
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
