export type ToastTone = 'info' | 'ok' | 'warn' | 'error' | 'busy';

/**
 * How long a toast stays (ms): 4 s, 6 s when it offers Undo; errors, warnings with an action (such as
 * “Check again”) and busy toasts stay until they are replaced or closed (null).
 */
export function toastLifetime(tone: ToastTone, { undo = false, action = false }: { undo?: boolean; action?: boolean } = {}): number | null {
  if (undo) return 6000;
  if (tone === 'busy' || tone === 'error' || (tone === 'warn' && action)) return null;
  return 4000;
}
