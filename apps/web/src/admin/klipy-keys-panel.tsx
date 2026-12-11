import { useEffect, useState } from 'react';
import { KlipyKeyListSchema, KLIPY_KEYS_MAX, type KlipyKeyListed } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { Loader } from '../ui/loader.js';
import { SIGNED_OUT_TEXT } from '../owner/owner-session.js';
import { Icon } from '../editor/controls/icons.js';

/**
 * Admin → GIFs: the owner's KLIPY API keys for chat GIFs (decision 3). Several keys: when one hits its rate limit, phones
 * move on to the next, in this order. Only the last four characters are shown again.
 */
export function KlipyKeysPanel() {
  const [keys, setKeys] = useState<KlipyKeyListed[]>();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const problem = (cause: unknown) => cause instanceof Error && cause.message === 'UNAUTHORIZED' ? SIGNED_OUT_TEXT : 'That did not work. Check the key and try again.';
  const run = (request: Promise<unknown>, after?: () => void) => {
    setBusy(true); setError('');
    void request.then(data => { setKeys(KlipyKeyListSchema.parse(data)); after?.(); }).catch(cause => setError(problem(cause))).finally(() => setBusy(false));
  };
  useEffect(() => { void roomApi('/api/host/klipy-keys').then(data => setKeys(KlipyKeyListSchema.parse(data))).catch(cause => setError(problem(cause))); }, []);
  if (!keys) return error ? <p role="alert" className="error">{error}</p> : <Loader label="Loading…" />;
  const full = keys.length >= KLIPY_KEYS_MAX;
  return <div className="klipy-keys">
    <p className="admin-intro">Players can send GIFs in the chat once there is a KLIPY API key here. Add more than one as a backup: when a key hits its rate limit, phones move on to the next one, from the top. Get keys at partner.klipy.com. Phones search KLIPY themselves, so a key reaches the phones of rooms with chat on.</p>
    {error && <p role="alert" className="error">{error}</p>}
    {keys.length ? <ol className="klipy-key-list" aria-label="KLIPY API keys">{keys.map((entry, index) => <li key={entry.id}>
      <span className="klipy-key-name"><Icon name="lock" size={16} /><span>Key {index + 1}{index === 0 ? ' · tried first' : ''}</span><code>…{entry.ending}</code></span>
      <small>Added {new Date(entry.addedAt).toLocaleDateString()}</small>
      <button type="button" className="danger" disabled={busy} aria-label={`Remove key ${index + 1} (…${entry.ending})`} onClick={() => run(roomApi(`/api/host/klipy-keys/${entry.id}/remove`, {}))}>
        <Icon name="trash-2" size={16} /> Remove</button>
    </li>)}</ol> : <p className="hint">No key yet: the GIF button stays hidden in the chat.</p>}
    <form className="klipy-key-add" onSubmit={event => { event.preventDefault(); if (draft.trim()) run(roomApi('/api/host/klipy-keys', { key: draft.trim() }), () => setDraft('')); }}>
      <label>{keys.length ? 'Add a backup key' : 'KLIPY API key'}
        <input value={draft} autoComplete="off" spellCheck={false} disabled={full} onChange={event => setDraft(event.target.value)} /></label>
      <button type="submit" className="primary" disabled={busy || full || !draft.trim()}><Icon name="plus" size={16} /> Add key</button>
    </form>
    {full && <p className="hint">That is the most keys ({KLIPY_KEYS_MAX}). Remove one to add another.</p>}
  </div>;
}
