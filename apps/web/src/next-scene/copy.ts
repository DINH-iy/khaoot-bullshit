/**
 * A still copy of the shared screen as it is now, to see it leave while the next scene already stands under it: no ids
 * or field names (they would answer for the real ones), drawings and videos as the picture they show, nothing playing.
 */
export function copyScreen(live: HTMLElement): HTMLElement {
  const copy = live.cloneNode(true) as HTMLElement;
  const from = [live, ...live.querySelectorAll<HTMLElement>('*')]; const to = [copy, ...copy.querySelectorAll<HTMLElement>('*')];
  from.forEach((element, index) => {
    const twin = to[index]; if (!twin) return;
    // An svg finds its own gradients by id; elsewhere an id must stay the only one.
    if (!twin.closest('svg')) twin.removeAttribute('id');
    twin.removeAttribute('name'); twin.removeAttribute('autofocus');
    if (element.scrollTop || element.scrollLeft) twin.dataset['nsScroll'] = `${element.scrollTop},${element.scrollLeft}`;
    if (element instanceof HTMLCanvasElement) paint(twin as HTMLCanvasElement, element, element.width, element.height);
    else if (element instanceof HTMLVideoElement) {
      const frame = document.createElement('canvas'); frame.className = element.className; frame.style.cssText = element.style.cssText;
      if (element.videoWidth) { frame.width = element.videoWidth; frame.height = element.videoHeight; paint(frame, element, frame.width, frame.height); frame.style.objectFit = getComputedStyle(element).objectFit; }
      twin.replaceWith(frame);
    } else if (element instanceof HTMLIFrameElement || element instanceof HTMLAudioElement) { const gone = document.createElement('span'); gone.className = element.className; gone.style.cssText = element.style.cssText; twin.replaceWith(gone); }
    // A picture the live screen shows is decoded already, so `sync` costs nothing then; were it dropped from the cache, it
    // keeps the leaving picture from flashing empty for a frame.
    else if (element instanceof HTMLImageElement) { (twin as HTMLImageElement).decoding = 'sync'; (twin as HTMLImageElement).loading = 'eager'; }
  });
  // Its texts keep the sizes they were fitted to on the live screen (presentation/fit-text.ts skips it); the marks stay,
  // as the look's rules for fitted texts go by them.
  copy.setAttribute('data-fit-frozen', '');
  copy.setAttribute('aria-hidden', 'true'); copy.setAttribute('inert', ''); copy.removeAttribute('role'); copy.removeAttribute('aria-label');
  return copy;
}
function paint(canvas: HTMLCanvasElement, source: HTMLCanvasElement | HTMLVideoElement, width: number, height: number) {
  try { if (width && height) canvas.getContext('2d')?.drawImage(source, 0, 0); } catch { /* a picture from elsewhere stays empty */ }
}
/** Once it stands on the page: what moved in the screen stands at its end, and scrolled parts where they were. */
export function settle(copy: HTMLElement) {
  for (const part of copy.querySelectorAll<HTMLElement>('[data-ns-scroll]')) { const [top, left] = part.dataset['nsScroll']!.split(',').map(Number); part.scrollTop = top!; part.scrollLeft = left!; }
  for (const animation of copy.getAnimations({ subtree: true })) { try { animation.finish(); } catch { animation.pause(); } }
}

/** Whether the pictures and letters of the screen that comes are there within `ms`. */
export async function ready(screen: HTMLElement, ms: number): Promise<boolean> {
  const pictures = [...screen.querySelectorAll('img')].filter(image => !image.complete && image.loading !== 'lazy');
  const waits: Promise<unknown>[] = pictures.map(image => new Promise(done => { image.addEventListener('load', done, { once: true }); image.addEventListener('error', done, { once: true }); }));
  // A drawing's pictures have no `complete`: the same address decoded once more is there when the drawing's is.
  const drawn = new Set([...screen.querySelectorAll<SVGImageElement>('svg image')].map(image => image.href.baseVal).filter(Boolean));
  for (const address of drawn) { const image = new Image(); image.src = address; waits.push(image.decode().catch(() => undefined)); }
  // A video that loads itself shows its first picture once it has one.
  for (const video of screen.querySelectorAll('video')) if ((video.autoplay || video.getAttribute('preload') === 'auto') && video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA && !video.error)
    waits.push(new Promise(done => { video.addEventListener('loadeddata', done, { once: true }); video.addEventListener('error', done, { once: true }); }));
  if (document.fonts.status === 'loading') waits.push(document.fonts.ready);
  if (!waits.length) return true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>(done => { timer = setTimeout(() => done(false), Math.max(0, ms)); });
  const there = await Promise.race([Promise.all(waits).then(() => true), late]); clearTimeout(timer);
  return there;
}
