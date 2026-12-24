import { useEffect, useState } from 'react';
import { seatHeaders } from '../room/test-seat.js';

/**
 * A chat photo, fetched the way every room request is (the app's own request header, the seat on the test bench), and shown
 * from memory. A plain <img src> cannot send that header, and the server refuses a photo without it (a guard against other
 * sites), so photos stayed empty. Each photo is fetched once per page; the oldest are let go when there are many.
 */
const KEEP = 80;
const loaded = new Map<string, Promise<string | null>>();

function load(url: string): Promise<string | null> {
  let found = loaded.get(url);
  if (!found) {
    found = fetch(url, { credentials: 'same-origin', headers: { 'x-party-request': '1', ...seatHeaders() } })
      .then(async response => (response.ok ? URL.createObjectURL(await response.blob()) : null))
      .catch(() => null);
    // A failed fetch is not kept: the next showing tries again.
    void found.then(blob => { if (!blob) loaded.delete(url); });
    loaded.set(url, found);
    while (loaded.size > KEEP) {
      const [oldest, picture] = loaded.entries().next().value!;
      loaded.delete(oldest); void picture.then(blob => { if (blob) URL.revokeObjectURL(blob); });
    }
  }
  return found;
}

/** The photo's address in memory, or undefined while it is on its way (or could not be had). */
export function useChatPicture(url: string | null): string | undefined {
  const [shown, setShown] = useState<{ url: string; blob: string } | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    void load(url).then(blob => { if (live && blob) setShown({ url, blob }); });
    return () => { live = false; };
  }, [url]);
  return shown && shown.url === url ? shown.blob : undefined;
}
