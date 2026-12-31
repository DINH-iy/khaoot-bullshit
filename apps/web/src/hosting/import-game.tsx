import { useState } from 'react';
import { DraftSchema } from '@party/contracts';
import guide from '../../../../docs/guides/importing-games.md?raw';
import { newId, roomApi } from '../room/api.js';
import { useTexts } from '../i18n/texts.js';
import { rich } from '../i18n/rich.js';
import { Icon } from '../editor/controls/icons.js';

// The instructions an AI needs: the marked section of the guide, so the app and the guide never disagree.
export const aiInstructions = (() => {
  const start = guide.indexOf('<!-- ai-instructions:start -->'); const end = guide.indexOf('<!-- ai-instructions:end -->');
  return guide.slice(start + '<!-- ai-instructions:start -->'.length, end).replace(/^\s*## Instructions for the AI\s*/, '').trim();
})();

/** Create a game from pasted text, for example a game an AI wrote from the copied instructions. */
export function ImportGame({ onGuide }: { onGuide?: () => void } = {}) {
  const t = useTexts('hosting');
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [copied, setCopied] = useState(false);
  const copy = () => { void navigator.clipboard.writeText(aiInstructions).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => setMessage(t('copyBlocked'))); };
  const submit = () => {
    setBusy(true); setMessage('');
    void roomApi('/api/host/games/import', { gameId: newId(), text }).then(data => location.assign(`/?edit=${DraftSchema.parse(data).gameId}`))
      .catch(cause => setMessage(cause instanceof Error && cause.message === 'INVALID_COMMAND'
        ? t('notJson') : t('importFailed'))).finally(() => setBusy(false));
  };
  // Shown in the host menu's Import dialog, which carries the heading.
  // Board HostImport: how it works on the left (with the instructions to copy), the game text on the right.
  const looks = (() => { try { const game = JSON.parse(text) as { title?: unknown; scenes?: unknown }; return typeof game?.title === 'string' && Array.isArray(game.scenes) ? { title: game.title, scenes: game.scenes.length } : null; } catch { return null; } })();
  return <div className="import-game import-two">
    <div className="import-how">
      <p>{t('importIntro')}</p>
      <ol className="steps">
        <li>{rich(t('step1'), { copy: <strong>{t('copyInstructions')}</strong> })}
          <div className="actions"><button type="button" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={16} /> {t(copied ? 'instructionsCopied' : 'copyInstructions')}</button></div></li>
        <li>{t('step2')}</li>
        <li>{rich(t('step3'), { import: <strong>{t('import')}</strong> })}</li>
        <li>{t('step4')}</li>
        <li>{rich(t('step5'), { rehearse: <strong>{t('rehearse')}</strong>, publish: <strong>{t('publish')}</strong> })}</li>
      </ol>
      {/* The full guide (boards Guide*) opens over this dialog; Back to import closes it again. */}
      {onGuide && <button type="button" className="guide-toggle" aria-haspopup="dialog" onClick={onGuide}><Icon name="file-text" size={18} /> {t('fullGuide')}</button>}
    </div>
    <form className="import-form" data-unsaved={Boolean(text.trim()) || undefined} onSubmit={event => { event.preventDefault(); submit(); }}>
      <label>{t('gameText')}<textarea className="import-text" value={text} onChange={event => setText(event.target.value)} placeholder={'{ "title": "Quiz night", "scenes": [ … ] }'} spellCheck={false} /></label>
      {looks && <p className="import-looks" role="status"><Icon name="check" size={14} />{t(looks.scenes === 1 ? 'looksLikeOne' : 'looksLike', { title: looks.title, count: looks.scenes })}</p>}
      <p className="hint">{rich(t('importNeeds'), { export: <strong>{t('exportAsText')}</strong> })}</p>
      {message && <p role="alert" className="error">{message}</p>}
      <button className="primary" data-popup-save disabled={busy || text.trim().length < 2}>{t(busy ? 'importing' : 'import')}</button>
    </form>
  </div>;
}
