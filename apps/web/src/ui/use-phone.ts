import { useEffect, useState } from 'react';

/**
 * True on a phone-sized window (640 px or narrower): the boards' phone layouts, a dialog as a bottom sheet.
 * `maxWidth`: a screen with its own phone width (the host room turns into its phone layout at 760 px).
 */
export function usePhone(maxWidth = 640) {
  const query = `(max-width: ${maxWidth}px)`;
  const [phone, setPhone] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const list = matchMedia(query); const change = () => setPhone(list.matches);
    list.addEventListener('change', change); return () => list.removeEventListener('change', change);
  }, [query]);
  return phone;
}
