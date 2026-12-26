/** The longest a sound waits for its screen: after that it plays anyway, so a lost picture never keeps the room silent. */
export const SHOWN_WAIT_MS = 4000;
const LOOK_AGAIN_MS = 50;

/** What of the room's screen still has to come in: the way from the last scene (next-scene/layer.tsx), a map being made, or a picture on its way. */
export function stillComing(root: ParentNode = document): boolean {
  if (root.querySelector('.ns-layer, .room-grid .geo-map[data-coming]')) return true;
  return [...root.querySelectorAll<HTMLImageElement>('.room-grid img')].some(image => !image.complete && image.loading !== 'lazy' && !image.hidden);
}

/** Two frames on, so what was just put on the page is drawn; a page that draws no frames (a tab in the background) goes on too. */
function drawn(then: () => void) {
  let done = false; const go = () => { if (!done) { done = true; then(); } };
  requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 250);
}

/**
 * Runs `play` once the screen it belongs to can be seen (owner, 26 Dec 2026: never a sound while the screen is still on its
 * way): after it is drawn, its map stands and its pictures are in, at most `most` ms later. Returns how to call it off.
 */
export function whenShown(play: () => void, most = SHOWN_WAIT_MS, coming: () => boolean = stillComing): () => void {
  let off = false; const end = Date.now() + most;
  const look = (waited: boolean) => drawn(() => {
    if (off) return;
    if (Date.now() < end && coming()) { setTimeout(() => look(true), LOOK_AGAIN_MS); return; }
    // What was waited for came in just now: it is drawn first too.
    if (waited) drawn(() => { if (!off) play(); }); else play();
  });
  look(false);
  return () => { off = true; };
}
