import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Icon, type IconName } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { UI_TEXTS } from './components.text.js';
import { toastLifetime, type ToastTone } from './toast.js';
import './components.css';

export interface ToastMessage {
  id: string; tone: ToastTone; text: string;
  /** A host action that can be taken back: shows Undo for 6 s with a countdown ring. */
  undo?: () => void;
  /** Another action, such as “Check again”. */
  action?: { label: string; run: () => void };
  /** How long it stays (ms) instead of its tone's time: an Undo the server offers for less than 6 s (it was taken a moment ago). */
  stayMs?: number;
}
const lifetimeOf = (toast: ToastMessage) => toast.stayMs ?? toastLifetime(toast.tone, { undo: Boolean(toast.undo), action: Boolean(toast.action) });
const TONE_ICON: Record<ToastTone, IconName | null> = { info: 'info', ok: 'check', warn: 'triangle-alert', error: 'circle-x', busy: null };

/** Toasts for one screen: `show` adds one (or replaces one with the same id), each leaves by itself after its time. */
export function useToasts() {
  const [toasts, setToasts] = useState<(ToastMessage & { leaving?: boolean })[]>([]);
  const timers = useRef(new Map<string, number>());
  const dismiss = useCallback((id: string) => {
    window.clearTimeout(timers.current.get(id)); timers.current.delete(id);
    setToasts(list => list.map(toast => toast.id === id ? { ...toast, leaving: true } : toast));
    window.setTimeout(() => setToasts(list => list.filter(toast => toast.id !== id || !toast.leaving)), 200);
  }, []);
  const show = useCallback((toast: ToastMessage) => {
    window.clearTimeout(timers.current.get(toast.id));
    setToasts(list => [...list.filter(entry => entry.id !== toast.id), toast]);
    const lifetime = lifetimeOf(toast);
    if (lifetime !== null) timers.current.set(toast.id, window.setTimeout(() => dismiss(toast.id), lifetime));
  }, [dismiss]);
  useEffect(() => () => { for (const timer of timers.current.values()) window.clearTimeout(timer); }, []);
  return { toasts, show, dismiss };
}

/** Where the toasts of a screen show: bottom centre, newest nearest the edge. */
export function ToastStack({ toasts, dismiss }: { toasts: (ToastMessage & { leaving?: boolean })[]; dismiss: (id: string) => void }) {
  return <div className="ui-toast-stack">{toasts.map(toast => <Toast key={toast.id} toast={toast} dismiss={() => dismiss(toast.id)} />)}</div>;
}

/** One toast. Errors are announced at once (alert); everything else politely (status). */
export function Toast({ toast, dismiss }: { toast: ToastMessage & { leaving?: boolean }; dismiss: () => void }) {
  const t = useTexts(UI_TEXTS);
  const icon = toast.undo ? 'undo-2' : TONE_ICON[toast.tone];
  const lifetime = lifetimeOf(toast);
  return <div className={`ui-toast ${toast.tone}${toast.leaving ? ' leaving' : ''}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
    {toast.tone === 'busy' ? <Icon name="loader-circle" size={16} className="ui-spinner" /> : icon && <Icon name={icon} size={16} />}
    <span className="ui-toast-text">{toast.text}</span>
    {toast.undo && <button type="button" className="ui-press" onClick={() => { toast.undo!(); dismiss(); }}>{t('undo')}</button>}
    {toast.action && <button type="button" className="ui-press" onClick={() => toast.action!.run()}>{toast.action.label}</button>}
    {toast.undo && lifetime !== null
      ? <svg className="ui-toast-ring" viewBox="0 0 20 20" aria-hidden="true" style={{ '--toast-life': `${lifetime}ms` } as CSSProperties}>
          <circle cx="10" cy="10" r="7" /><circle className="left" cx="10" cy="10" r="7" pathLength="100" /></svg>
      : lifetime === null && toast.tone !== 'busy' && <button type="button" className="ui-press ui-toast-close" aria-label={t('dismiss')} onClick={dismiss}><Icon name="x" size={14} /></button>}
  </div>;
}
