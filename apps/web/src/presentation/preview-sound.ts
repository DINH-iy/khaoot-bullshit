// The editor's Game preview shows a practice room's shared screen and phone as frames (editor/scene/game-preview.tsx).
// The preview starts silent and has a Sound button (owner, 14 Dec 2026), so a page in such a frame silences itself
// on request: `previewSound=off|on` in its address says how it starts, and the editor's messages switch it.
// Every sound the room makes goes through a media element (music, songs, clips, uploaded sounds), an AudioContext
// (synthesised cues and effects) or a YouTube frame, so those three are held; nothing else changes. Pages that are
// not opened by the preview never install it.

export const PREVIEW_SOUND_MESSAGE = 'party:preview-sound';

/** Installs the switch when this page is the Game preview's frame; call before anything makes a sound. */
export function installPreviewSound() {
  if (window.parent === window) return;
  const asked = new URLSearchParams(location.search).get('previewSound');
  if (asked !== 'on' && asked !== 'off') return;
  let muted = asked === 'off';
  // Elements this switch muted (so turning sound on never unmutes one the room muted itself), and the ones that played.
  const ours = new WeakSet<HTMLMediaElement>(); const played = new Set<HTMLMediaElement>();
  const contexts = new Set<AudioContext>();

  const hold = (element: HTMLMediaElement) => {
    if (muted && !element.muted) { element.muted = true; ours.add(element); }
    else if (!muted && ours.has(element)) { element.muted = false; ours.delete(element); }
  };
  const youTube = (frame: HTMLIFrameElement) => {
    if (frame.src.includes('youtube')) frame.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: muted ? 'mute' : 'unMute', args: [] }), '*');
  };
  const apply = () => {
    document.querySelectorAll('audio, video').forEach(element => hold(element as HTMLMediaElement));
    for (const element of played) { if (element.ended || (element.paused && !element.isConnected)) played.delete(element); else hold(element); }
    for (const context of contexts) void (muted ? context.suspend() : context.resume()).catch(() => {});
    document.querySelectorAll('iframe').forEach(youTube);
  };

  // A media element made outside the page (new Audio()) is held as it starts to play.
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { played.add(this); hold(this); return play.call(this); };
  // Audio contexts made from now on are known, start held while silent, and stay held when the room resumes them on a tap.
  const Original = window.AudioContext;
  if (Original) {
    window.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) { super(options); contexts.add(this); if (muted) void this.suspend().catch(() => {}); }
      override resume() { return muted ? Promise.resolve() : super.resume(); }
    };
  }
  // Elements and YouTube frames added later.
  new MutationObserver(records => {
    if (!muted) return;
    for (const record of records) for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue;
      for (const element of [node, ...node.querySelectorAll('audio, video, iframe')]) {
        if (element instanceof HTMLMediaElement) hold(element);
        else if (element instanceof HTMLIFrameElement) element.addEventListener('load', () => youTube(element), { once: true });
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    const data = event.data as { type?: unknown; on?: unknown } | null;
    if (data?.type !== PREVIEW_SOUND_MESSAGE || typeof data.on !== 'boolean') return;
    muted = !data.on; apply();
  });
}
