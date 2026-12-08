import type { CSSProperties } from 'react';
import type { EditorPeer } from '@party/contracts';
import type { LiveState } from './use-live.js';
import { useTexts } from '../../i18n/texts.js';
import { SETTINGS_TEXTS } from '../shell/settings.text.js';
import { SHELL_TEXTS } from '../shell/shell.text.js';
import './presence.css';

// One colour per person, each dark enough for white text.
const COLORS = ['#c2255c', '#1864ab', '#237032', '#862e9c', '#b03a0a', '#0b7285', '#5f3dc4', '#7a5a00'];
export const peerColor = (color: number) => COLORS[color % COLORS.length]!;
const tint = (color: number) => ({ '--peer': peerColor(color) }) as CSSProperties;
const VIEWS = { flow: 'viewFlow', scene: 'viewScene', look: 'viewLook' } as const satisfies Record<EditorPeer['view'], keyof typeof SHELL_TEXTS.en>;
export const peersOn = (peers: EditorPeer[], key: string) => peers.filter(peer => peer.selected.includes(key));

/**
 * In the editor's bar (board EditorDesktop): everyone editing now as overlapping initials, the others first and you
 * last. `PeerNames` says the same in words; `PeerPanel` is what the stack opens.
 */
export function PeerDots({ live, max = 3 }: { live: LiveState; max?: number }) {
  const others = live.peers.slice(0, max - 1); const more = live.peers.length - others.length;
  return <span className="peer-stack" aria-hidden="true">
      {/* The letters are drawn by CSS (data-initial): decoration, never part of the button's name. */}
      {others.map(peer => <span key={peer.id} className="peer-dot" style={tint(peer.color)} data-initial={peer.name.slice(0, 1).toUpperCase()} />)}
      {more > 0 && <span className="peer-dot peer-dot-more" data-initial={`+${more}`} />}
      <span className="peer-dot" style={live.color === null ? undefined : tint(live.color)} data-initial={(live.name || '?').slice(0, 1).toUpperCase()} />
    </span>;
}
/** The same people in words, for screen readers (next to the stack, never inside its button). */
export function PeerNames({ live }: { live: LiveState }) {
  const t = useTexts(SETTINGS_TEXTS);
  return live.peers.length > 0 ? <ul className="visually-hidden" aria-label={t('alsoEditing')}>{live.peers.map(peer => <li key={peer.id}>{peer.name}</li>)}</ul> : null;
}
/** The name others see you by, and everyone else editing now with the editor they are in. */
export function PeerPanel({ live }: { live: LiveState }) {
  const t = useTexts(SETTINGS_TEXTS); const v = useTexts(SHELL_TEXTS);
  return <div className="peer-panel" style={live.color === null ? undefined : tint(live.color)}>
    <label>{t('yourName')}<input value={live.name} maxLength={40} onChange={event => live.setName(event.target.value)} aria-label={t('yourNameLabel')} /></label>
    {live.peers.length > 0 && <ul className="peer-panel-list" aria-label={t('everyoneEditing')}>{live.peers.map(peer =>
      <li key={peer.id} style={tint(peer.color)}><span className="peer-dot" aria-hidden="true">{peer.name.slice(0, 1).toUpperCase()}</span><span>{peer.name}</span><small>{v(VIEWS[peer.view])}</small></li>)}</ul>}
  </div>;
}

/** On a scene card or row: the people who have that scene selected. */
export function PeerTags({ peers, className = 'peer-tags' }: { peers: EditorPeer[]; className?: string }) {
  if (!peers.length) return null;
  return <span className={className}>{peers.map(peer => <span key={peer.id} className="peer-tag" style={tint(peer.color)}>{peer.name}</span>)}<span className="visually-hidden"> {peers.length === 1 ? 'is' : 'are'} working here</span></span>;
}
/** The outline around a card someone else has selected. */
export const peerOutline = (peers: EditorPeer[]): CSSProperties => peers.length ? tint(peers[0]!.color) : {};

/** Other people's pointers on the Flow canvas, in canvas units; `zoom` keeps them the same size at any zoom. */
export function PeerCursors({ live, zoom }: { live: LiveState; zoom: number }) {
  return <>{live.peers.map(peer => {
    const at = live.cursors[peer.id]; if (!at || peer.view !== 'flow') return null;
    return <div key={peer.id} className="peer-cursor" aria-hidden="true" style={{ ...tint(peer.color), left: at.x, top: at.y, transform: `scale(${1 / zoom})` }}>
      <svg width="18" height="20" viewBox="0 0 18 20"><path d="M1 1 L1 16 L5.5 12 L8.5 19 L11.5 17.7 L8.5 11 L15 11 Z" /></svg><span>{peer.name}</span></div>;
  })}</>;
}
