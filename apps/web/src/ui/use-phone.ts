import { useEffect, useState } from 'react';

/** True on a phone-sized window (640 px or narrower): the boards' phone layouts, a dialog as a bottom sheet. */
export function usePhone() {
  const query = '(max-width: 640px)';
  const [phone, setPhone] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const list = matchMedia(query); const change = () => setPhone(list.matches);
    list.addEventListener('change', change); return () => list.removeEventListener('change', change);
  }, []);
  return phone;
}
