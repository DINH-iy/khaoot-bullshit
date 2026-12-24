import { useEffect, useState } from 'react';
import { MapillaryKeyListedSchema, type MapillaryKeyListed } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { Loader } from '../ui/loader.js';
import { SIGNED_OUT_TEXT } from '../owner/owner-session.js';
import { Icon } from '../editor/controls/icons.js';

/**
 * Admin → Street view: the owner's Google key (owner, 24 Dec 2026: Static Street View, asked first) and Mapillary token
 * (owner, 22 Dec 2026). Street view and Surprise me's street photos stay off until one is here. Only their last four
 * characters are shown again.
 */
export function MapillaryKeyPanel() {
  return <>
    <TokenPanel path="/api/host/google-street-key" name="Google key" field="Google Maps Platform API key" none="No key yet: street view only asks Mapillary."
      intro="Google Street View has the best coverage: almost every public road. Make a key in Google Cloud: create a project, turn on billing (Google asks for it even within the free use), enable the Street View Static API and make an API key under APIs & Services › Credentials; restrict it to the Street View Static API. The key stays on this server: the editor uses it to find a street near each place (free), and phones and screens get the street's four pictures through this server, so they never see the key or where the street is. Each picture shown on a device is one load; Google gives 10,000 a month free (about 25 games of 9 players and 10 places), then $7 per 1,000. Set a daily limit in Google Cloud to be safe." />
    <TokenPanel path="/api/host/mapillary-key" name="Mapillary token" field="Mapillary client token" none="No token yet: without a Google key, Street view can't be chosen, and Surprise me only asks Wikimedia Commons."
      intro="Where Google has no street, street view and Surprise me's street photos come from Mapillary (free, CC BY-SA). Get a client token at mapillary.com/dashboard/developers (Register an application, then copy its Client token, which starts with MLY|). The editor uses it to find a street or photo near each place. Phones and screens showing a Mapillary street get it too, because Mapillary's viewer runs in the browser; client tokens are made for that." />
  </>;
}

function TokenPanel({ path, name, field, none, intro }: { path: string; name: string; field: string; none: string; intro: string }) {
  const [key, setKey] = useState<MapillaryKeyListed>();
  const [draft, setDraft] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const problem = (cause: unknown) => cause instanceof Error && cause.message === 'UNAUTHORIZED' ? SIGNED_OUT_TEXT : `That did not work. Check the ${name.split(' ')[1]} and try again.`;
  const run = (request: Promise<unknown>, after?: () => void) => {
    setBusy(true); setError('');
    void request.then(data => { setKey(MapillaryKeyListedSchema.parse(data)); after?.(); }).catch(cause => setError(problem(cause))).finally(() => setBusy(false));
  };
  useEffect(() => { void roomApi(path).then(data => setKey(MapillaryKeyListedSchema.parse(data))).catch(cause => setError(problem(cause))); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!key) return error ? <p role="alert" className="error">{error}</p> : <Loader label="Loading…" />;
  return <div className="klipy-keys">
    <p className="admin-intro">{intro}</p>
    {error && <p role="alert" className="error">{error}</p>}
    {key.set ? <ol className="klipy-key-list" aria-label={name}><li>
      <span className="klipy-key-name"><Icon name="lock" size={16} /><span>{name}</span><code>…{key.ending}</code></span>
      <small>Added {new Date(key.addedAt).toLocaleDateString()}</small>
      <button type="button" className="danger" disabled={busy} aria-label={`Remove the ${name} (…${key.ending})`} onClick={() => run(roomApi(`${path}/remove`, {}))}>
        <Icon name="trash-2" size={16} /> Remove</button>
    </li></ol> : <p className="hint">{none}</p>}
    <form className="klipy-key-add" onSubmit={event => { event.preventDefault(); if (draft.trim()) run(roomApi(path, { token: draft.trim() }), () => setDraft('')); }}>
      <label>{key.set ? `Replace the ${name.split(' ')[1]}` : field}
        <input value={draft} autoComplete="off" spellCheck={false} onChange={event => setDraft(event.target.value)} /></label>
      <button type="submit" className="primary" disabled={busy || !draft.trim()}><Icon name="plus" size={16} /> {key.set ? 'Replace' : `Add ${name.split(' ')[1]}`}</button>
    </form>
  </div>;
}
