import { useEffect, useState } from 'react';
import { MediaLibrarySchema, sceneMediaUrl } from '@party/contracts';
import { roomApi } from '../room/api.js';

export type SoundSets = Record<string, { id: string; url: string }[]>;

/**
 * The library's folders that hold songs or sounds, with their files: each is a sound set (owner, 14 Dec 2026), and
 * wherever a song or sound is placed it can be one of a folder's at random instead. Empty without access.
 */
export function useSoundSets() {
  const [sets, setSets] = useState<SoundSets>({});
  useEffect(() => {
    let live = true;
    void roomApi('/api/host/media').then(data => {
      if (!live) return;
      const found: SoundSets = {};
      for (const item of MediaLibrarySchema.parse(data).items) if (item.kind === 'audio' && item.folder) (found[item.folder] ??= []).push({ id: item.id, url: sceneMediaUrl(item.id) });
      setSets(found);
    }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  return sets;
}

/** The sound sets' names, in order. */
export function useLibraryFolders() {
  return Object.keys(useSoundSets()).sort((a, b) => a.localeCompare(b));
}
