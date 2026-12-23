import { useEffect, useState } from 'react';
import { MapillaryKeyListedSchema, type MapillaryKeyListed } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { Loader } from '../ui/loader.js';
import { SIGNED_OUT_TEXT } from '../owner/owner-session.js';
import { Icon } from '../editor/controls/icons.js';

/**
 * Admin → Street view: the owner's Mapillary token (owner, 22 Dec 2026). Street view and Surprise me's street photos
 * stay off until it is here. Only its last four characters are shown again.
 */
export function MapillaryKeyPanel() {
  const [key, setKey] = useState<MapillaryKeyListed>();
  const [draft, setDraft] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const problem = (cause: unknown) => cause instanceof Error && cause.message === 'UNAUTHORIZED' ? SIGNED_OUT_TEXT : 'That did not work. Check the token and try again.';
  const run = (request: Promise<unknown>, after?: () => void) => {
    setBusy(true); setError('');
    void request.then(data => { setKey(MapillaryKeyListedSchema.parse(data)); after?.(); }).catch(cause => setError(problem(cause))).finally(() => setBusy(false));
  };
  useEffect(() => { void roomApi('/api/host/mapillary-key').then(data => setKey(MapillaryKeyListedSchema.parse(data))).catch(cause => setError(problem(cause))); }, []);
  if (!key) return error ? <p role="alert" className="error">{error}</p> : <Loader label="Loading…" />;
  return <div className="klipy-keys">
    <p className="admin-intro">Street view rounds and Surprise me's street photos come from Mapillary (free, CC BY-SA). Get a client token at mapillary.com/dashboard/developers (Register an application, then copy its Client token, which starts with MLY|). The editor uses it to find a street or photo near each place. Phones and screens showing a street get it too, because Mapillary's viewer runs in the browser; client tokens are made for that. Google Street View comes later.</p>
    {error && <p role="alert" className="error">{error}</p>}
    {key.set ? <ol className="klipy-key-list" aria-label="Mapillary token"><li>
      <span className="klipy-key-name"><Icon name="lock" size={16} /><span>Mapillary token</span><code>…{key.ending}</code></span>
      <small>Added {new Date(key.addedAt).toLocaleDateString()}</small>
      <button type="button" className="danger" disabled={busy} aria-label={`Remove the Mapillary token (…${key.ending})`} onClick={() => run(roomApi('/api/host/mapillary-key/remove', {}))}>
        <Icon name="trash-2" size={16} /> Remove</button>
    </li></ol> : <p className="hint">No token yet: Street view can't be chosen, and Surprise me only asks Wikimedia Commons.</p>}
    <form className="klipy-key-add" onSubmit={event => { event.preventDefault(); if (draft.trim()) run(roomApi('/api/host/mapillary-key', { token: draft.trim() }), () => setDraft('')); }}>
      <label>{key.set ? 'Replace the token' : 'Mapillary client token'}
        <input value={draft} autoComplete="off" spellCheck={false} onChange={event => setDraft(event.target.value)} /></label>
      <button type="submit" className="primary" disabled={busy || !draft.trim()}><Icon name="plus" size={16} /> {key.set ? 'Replace' : 'Add token'}</button>
    </form>
  </div>;
}
