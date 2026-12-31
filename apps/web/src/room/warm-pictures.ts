import { useEffect } from 'react';

// The pictures last made ready, kept so the browser keeps them decoded; a few scenes' worth at most.
const kept = new Map<string, HTMLImageElement>();
const KEEP = 24;

/**
 * The host's screen and the shared screen get the pictures of the scene Next brings (the room's `nextPictures`) and decode
 * them while this scene plays, so the next one does not wait for them when it comes. A picture that fails is simply left out.
 */
export function useWarmPictures(urls: readonly string[] | undefined) {
  const key = urls?.join(' ') ?? '';
  useEffect(() => {
    for (const url of key.split(' ')) {
      if (!url || kept.has(url)) continue;
      const image = new Image(); image.decoding = 'async'; image.src = url;
      kept.set(url, image); image.decode().catch(() => kept.delete(url));
      while (kept.size > KEEP) kept.delete(kept.keys().next().value!);
    }
  }, [key]);
}
