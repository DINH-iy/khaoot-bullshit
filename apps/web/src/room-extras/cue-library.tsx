import { useEffect, useState } from 'react';
import { MediaLibrarySchema, type LibraryItem } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { AudioDialog } from '../presentation/audio-player.js';
import { useTexts } from '../i18n/texts.js';
import { MEDIA_TEXTS } from '../editor/scene/fields/media.text.js';

export function CueLibrary({ onPick, close }: { onPick: (item: LibraryItem) => void; close: () => void }) {
  const t = useTexts(MEDIA_TEXTS);
  const [items, setItems] = useState<LibraryItem[]>();
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  useEffect(() => {
    let live = true;
    void roomApi('/api/host/media').then(data => {
      if (live) setItems(MediaLibrarySchema.parse(data).items.filter(item => item.kind === 'audio'));
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  const matches = items?.filter(item => item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <AudioDialog title={t('library')} close={close}>
    <label>{t('audios')}<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
    {failed ? <p role="alert">{t('libraryFailed')}</p> : !items ? <p role="status">{t('loading')}</p> :
      matches?.length ? <ul className="cue-library-list">{matches.map(item => <li key={item.id}>
        <button type="button" onClick={() => onPick(item)}>{item.name}</button>
      </li>)}</ul> : <p>{t(items.length ? 'noFiles' : 'noSongs')}</p>}
  </AudioDialog>;
}
