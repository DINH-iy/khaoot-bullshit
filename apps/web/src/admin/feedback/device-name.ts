/**
 * A browser's user agent in a few words for a feedback report (board Adm_feedback: “iPhone · Safari 17”).
 * Phones say what they are; computers say their browser. Unknown parts are left out, never guessed.
 */
export function deviceName(userAgent: string): { device: string | null; browser: string | null } {
  const ua = userAgent;
  const device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Macintosh|Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : null;
  const version = (pattern: RegExp) => ua.match(pattern)?.[1] ?? null;
  const named = (name: string, number: string | null) => number ? `${name} ${number}` : name;
  // The order matters: Edge and Opera say Chrome too, Chrome says Safari too.
  const browser = /Edg\//.test(ua) ? named('Edge', version(/Edg\/(\d+)/)) : /OPR\//.test(ua) ? named('Opera', version(/OPR\/(\d+)/))
    : /Firefox\/|FxiOS\//.test(ua) ? named('Firefox', version(/(?:Firefox|FxiOS)\/(\d+)/)) : /Chrome\/|CriOS\//.test(ua) ? named('Chrome', version(/(?:Chrome|CriOS)\/(\d+)/))
    : /Safari\//.test(ua) ? named('Safari', version(/Version\/(\d+)/)) : null;
  return { device, browser };
}

/** The list's short word: the phone, or the browser on a computer (board: “iPhone 13”, “Android”, “Chrome”). */
export function shortDevice(userAgent: string): string | null {
  const { device, browser } = deviceName(userAgent);
  return device && ['iPhone', 'iPad', 'Android'].includes(device) ? device : browser?.replace(/ \d+$/, '') ?? device;
}
