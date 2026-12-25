import { useSyncExternalStore, type CSSProperties } from 'react';
import { Icon, type IconName } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { toastLifetime, type ToastTone } from './toast.js';
import { ReadyRing } from '../getting-ready/ring.js';
import './components.css';

export interface ToastMessage {
  id: string; tone: ToastTone; text: string;
  /** A host action that can be taken back: shows Undo for 6 s with a countdown ring. */
  undo?: () => void;
  /** Another action, such as “Check again”. */
  action?: { label: string; run: () => void };
  /** A small ring in place of the icon, this full (Getting ready, page 56). */
  ring?: number;
  /** How long it stays (ms) instead of its tone's time: an Undo the server offers for less than 6 s (it was taken a moment ago). */
  stayMs?: number;
}
const lifetimeOf = (toast: ToastMessage) => toast.stayMs ?? toastLifetime(toast.tone, { undo: Boolean(toast.undo), action: Boolean(toast.action) });
const TONE_ICON: Record<ToastTone, IconName | null> = { info: 'info', ok: 'check', warn: 'triangle-alert', error: 'circle-x', busy: null };

type Shown = ToastMessage & { leaving?: boolean };
// One stack for the whole app (board StToastsDesktop): every screen adds to it, and it shows in one place.
let shown: Shown[] = []; const listeners = new Set<() => void>(); const timers = new Map<string, number>();
const publish = (next: Shown[]) => { shown = next; for (const listener of listeners) listener(); };
function dismissToast(id: string) {
  window.clearTimeout(timers.get(id)); timers.delete(id);
  if (!shown.some(toast => toast.id === id)) return;
  publish(shown.map(toast => toast.id === id ? { ...toast, leaving: true } : toast));
  window.setTimeout(() => publish(shown.filter(toast => toast.id !== id || !toast.leaving)), 200);
}
/** Adds a toast to the app's stack, or replaces the one with the same id; it leaves by itself after its time. */
export function showToast(toast: ToastMessage) {
  window.clearTimeout(timers.get(toast.id));
  publish([...shown.filter(entry => entry.id !== toast.id), toast]);
  const lifetime = lifetimeOf(toast);
  if (lifetime !== null) timers.set(toast.id, window.setTimeout(() => dismissToast(toast.id), lifetime));
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** The app's toasts for a screen: `show` adds one (or replaces one with the same id). */
export function useToasts() {
  const toasts = useSyncExternalStore(subscribe, () => shown);
  return { toasts, show: showToast, dismiss: dismissToast };
}

/** Where the toasts show (mounted once, in main.tsx): at most 3, newest on top; bottom right on a desktop, at the top on a phone. */
export function AppToasts() {
  const { toasts, dismiss } = useToasts();
  return <div className="ui-toast-stack">{toasts.slice(-3).map(toast => <Toast key={toast.id} toast={toast} dismiss={() => dismiss(toast.id)} />)}</div>;
}

/** One toast. Errors are announced at once (alert); everything else politely (status). */
export function Toast({ toast, dismiss }: { toast: ToastMessage & { leaving?: boolean }; dismiss: () => void }) {
  const t = useTexts('ui-components');
  const icon = toast.undo ? 'undo-2' : TONE_ICON[toast.tone];
  const lifetime = lifetimeOf(toast);
  return <div className={`ui-toast ${toast.tone}${toast.leaving ? ' leaving' : ''}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
    {toast.ring !== undefined ? <ReadyRing size={18} thickness={3} share={toast.ring} /> : toast.tone === 'busy' ? <Icon name="loader-circle" size={16} className="ui-spinner" /> : icon && <Icon name={icon} size={16} />}
    <span className="ui-toast-text">{toast.text}</span>
    {toast.undo && <button type="button" className="ui-press" onClick={() => { toast.undo!(); dismiss(); }}>{t('undo')}</button>}
    {toast.action && <button type="button" className="ui-press" onClick={() => toast.action!.run()}>{toast.action.label}</button>}
    {toast.undo && lifetime !== null
      ? <svg className="ui-toast-ring" viewBox="0 0 20 20" aria-hidden="true" style={{ '--toast-life': `${lifetime}ms` } as CSSProperties}>
          <circle cx="10" cy="10" r="8" /><circle className="gone" cx="10" cy="10" r="4" pathLength="100" /></svg>
      : lifetime === null && toast.tone !== 'busy' && !(toast.action && toast.tone === 'warn') && <button type="button" className="ui-press ui-toast-close" aria-label={t('dismiss')} onClick={dismiss}><Icon name="x" size={14} /></button>}
  </div>;
}
