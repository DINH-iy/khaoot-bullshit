import { Component, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { NextSceneKey, NextSceneView, RoomSnapshot } from '@party/contracts';
import { reducedMotion } from './motion.js';
import { arrivingMs, mayWaitMs, playsMs, wholeMs } from './running.js';
import { copyScreen, ready, settle } from './copy.js';
import { Over, Under, type Player } from './decor.js';
import { facePlaces, middle } from './faces.js';
import { scenePicture } from './scene-pictures.js';
import { animate, tracksOf, type Track } from './tracks.js';

interface Props {
  view: NextSceneView | undefined; offset: number; players: RoomSnapshot['players'];
  /** The room's page; the shared screen is in it (on the display it is the page itself). */
  root: RefObject<HTMLElement | null>;
  /** `screen`: the display; `host`: the host's picture of it; `phone`: a player's phone, which only fades; null: nothing yet (a screen that just opened plays nothing). */
  on: 'screen' | 'host' | 'phone' | null; lookClass: string; lookStyle: CSSProperties | undefined;
}
interface Going { view: NextSceneView; old: HTMLElement | null; live: HTMLElement; parent: HTMLElement }
const PHONE_FADE_MS = 220;
const screenIn = ({ root, on }: Props) => on === 'screen' ? root.current : on === 'host' ? root.current?.querySelector<HTMLElement>('.hr-screen-scaler > .room') ?? null : null;

/**
 * Plays the animation to the next scene over a screen that was there for the scene before. The server says which one and
 * who is in it; React has already put the new scene under it, so when this ends (or is skipped) there is nothing left to do.
 */
export class NextSceneLayer extends Component<Props, { going: Going | null }> {
  override state: { going: Going | null } = { going: null };
  /** A new animation came in, for a screen that already showed the room. */
  private starts(before: Props) {
    const { view, offset, on } = this.props;
    return Boolean(view && on && before.on && view.at !== before.view?.at && arrivingMs(view, Date.now() + offset) > 0);
  }
  // The last moment the old scene is still on the page: this runs before React changes it.
  override getSnapshotBeforeUpdate(before: Props): HTMLElement | null {
    if (!this.starts(before) || this.props.on === 'phone') return null;
    const live = screenIn(before); return live ? copyScreen(live) : null;
  }
  override componentDidUpdate(before: Props, _state: unknown, old: HTMLElement | null) {
    const { view, on, root } = this.props;
    if (this.starts(before)) {
      if (on === 'phone') { root.current?.querySelector('.room-grid')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: PHONE_FADE_MS, easing: 'ease-out' }); return; }
      const live = screenIn(this.props); const parent = live?.parentElement;
      this.setState({ going: live && parent ? { view: view!, old, live, parent } : null });
    } else if (this.state.going && (!view || view.skipped || view.at !== this.state.going.view.at)) this.setState({ going: null });
  }
  override render() {
    const { going } = this.state; if (!going) return null;
    const players = going.view.playerIds.flatMap(id => this.props.players.find(player => player.id === id) ?? []);
    return <Playing key={going.view.at} {...going} players={players} offset={this.props.offset} lookClass={this.props.lookClass} lookStyle={this.props.lookStyle} onDone={() => this.setState({ going: null })} />;
  }
}

function Playing({ view, old, live, parent, players, offset, lookClass, lookStyle, onDone }: Going & { players: readonly Player[]; offset: number; lookClass: string; lookStyle: CSSProperties | undefined; onDone: () => void }) {
  const reduced = useMemo(reducedMotion, []); const [name, setName] = useState<NextSceneKey>(reduced ? 'soft' : view.key);
  const under = useRef<HTMLDivElement>(null); const over = useRef<HTMLDivElement>(null); const done = useRef(onDone); done.current = onDone;
  // Whom the close-up closes on stands first in the row.
  const row = useMemo(() => name !== 'closeup' || !view.focusId ? players : [...players].sort((a, b) => Number(b.id === view.focusId) - Number(a.id === view.focusId)), [name, players, view.focusId]);
  const from = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const left = old ?? plainScreen(lookClass, lookStyle); from.current = left;
    const before = { position: live.style.position, zIndex: live.style.zIndex, radius: live.style.borderRadius, shadow: live.style.boxShadow };
    Object.assign(left.style, { position: 'absolute', inset: '0', margin: '0', zIndex: '1' });
    parent.insertBefore(left, live); settle(left); live.style.position = 'relative'; live.style.zIndex = '2';
    // While the two screens move, the background's own motion holds still and glass tiles do not blur what moves under them.
    left.classList.add('ns-moving'); live.classList.add('ns-moving');
    return () => { left.remove(); live.classList.remove('ns-moving'); live.style.willChange = ''; live.style.position = before.position; live.style.zIndex = before.zIndex; live.style.borderRadius = before.radius; live.style.boxShadow = before.shadow; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    const left = from.current; if (!left) return;
    let gone = false; let timer: ReturnType<typeof setTimeout> | undefined;
    const u = parent.clientWidth / 1440; for (const layer of [under.current, over.current]) if (layer) layer.style.transform = `scale(${u})`;
    dress(name, left, live, u);
    const find = (part: string): Iterable<Element> => part === 'old' ? [left] : part === 'new' ? [live] : over.current?.querySelectorAll(`[data-ns="${part}"]`) ?? [];
    const time = () => arrivingMs(view, Date.now() + offset); const whole = wholeMs(view.ms, reduced || name !== view.key);
    const tracks = tracksOf(name, { flip: view.flip, focus: middle(facePlaces(row.length)[0]) });
    // The two screens are made ready to move before they do (only what this animation moves on them).
    for (const [part, screen] of [['old', left], ['new', live]] as const) screen.style.willChange = movedOn(tracks, part);
    let running = animate(name, tracks, find, whole, { paused: true });
    // Pictures and letters first; not there in time: Soft, which needs the least of them.
    void ready(live, mayWaitMs(whole, time())).then(there => {
      if (gone) return;
      if (!there && name !== 'soft') { setName('soft'); return; }
      // Never over the scene's own time: a screen that heard of it late plays it faster, or not at all.
      const ms = playsMs(whole, time()); if (ms === null) { done.current(); return; }
      for (const animation of running) { animation.updatePlaybackRate(whole / ms); animation.play(); }
      timer = setTimeout(() => done.current(), ms);
    });
    return () => { gone = true; clearTimeout(timer); for (const animation of running) animation.cancel(); running = []; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);
  const picture = scenePicture(view.fit, view.game); const layer = (ref: RefObject<HTMLDivElement | null>, zIndex: number, content: React.ReactNode) =>
    <div ref={ref} className={`ns-layer${reduced ? ' is-still' : ''}`} style={{ ...lookStyle, zIndex }} aria-hidden="true">{content}</div>;
  return createPortal(<>{layer(under, 0, <Under name={name} color={view.color} />)}{layer(over, 4, <Over name={name} players={row} color={view.color} flip={view.flip} picture={picture} number={view.number} />)}</>, parent);
}

/** What an animation moves on a part, for its `will-change`: its transform and opacity (empty: nothing). */
function movedOn(tracks: readonly Track[], part: string) {
  const moved = new Set<string>();
  for (const track of tracks) if (track.part === part) for (const frame of track.frames) for (const property of ['transform', 'translate', 'opacity']) if (property in frame) moved.add(property);
  return [...moved].join(', ');
}
/** The edges a screen has only while it moves: a page's shadow, a picture on a film strip, a card. */
export function dress(name: NextSceneKey, old: HTMLElement, next: HTMLElement, u: number) {
  old.style.zIndex = name === 'page' ? '3' : '1'; old.style.transformOrigin = name === 'page' ? '0 50%' : '50% 50%';
  const round = `calc(min(34px, var(--r-radius, 24px) * 1.4) * ${u})`; const ring = `0 0 0 ${6 * u}px color-mix(in srgb, var(--r-text) 30%, transparent)`;
  for (const screen of [old, next]) { screen.style.borderRadius = name === 'film' ? round : ''; screen.style.boxShadow = name === 'film' ? ring : ''; }
  if (name === 'page') old.style.boxShadow = `${30 * u}px 0 ${60 * u}px rgb(0 0 0 / .4)`;
  if (name === 'slam') next.style.boxShadow = `0 0 ${90 * u}px rgb(0 0 0 / .55)`;
}
function plainScreen(lookClass: string, lookStyle: CSSProperties | undefined): HTMLElement {
  const screen = document.createElement('div'); screen.className = `room room-display ${lookClass}`; screen.setAttribute('aria-hidden', 'true');
  for (const [key, value] of Object.entries(lookStyle ?? {})) if (key.startsWith('--')) screen.style.setProperty(key, String(value));
  return screen;
}
