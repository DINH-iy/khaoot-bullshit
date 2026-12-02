import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Icon } from '../presentation/icons.js';
import { translate } from '../i18n/texts.js';
import { initial } from '../ui/faces.js';
import { StepPage } from '../room/step-page.js';
import { KEY_SEAT_TEXTS } from './key-seat.text.js';
const k = (key: keyof typeof KEY_SEAT_TEXTS.en, values?: Record<string, string | number>) => translate(KEY_SEAT_TEXTS, key, values);

type Look = { style: CSSProperties; className: string };
const KEY_LENGTH = 12;
/** A typed key as it is shown: capitals in groups of four (K7QM-4XPT-9RWD); the server ignores dashes, spaces and case. */
const groupKey = (typed: string) => typed.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, KEY_LENGTH).replace(/(.{4})(?=.)/g, '$1-');

/** “Sign in with your key” (board KeySignIn / KeyWrong): the key in one big field, Sign in at the bottom. */
export function KeySignInPage({ onSignIn, onBack, style, className }: Look & { onSignIn: (key: string) => Promise<void>; onBack: () => void }) {
  const [key, setKey] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { field.current?.focus(); }, []);
  const complete = key.replace(/-/g, '').length === KEY_LENGTH;
  const submit = (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    if (!complete) { setError(k('keyShort')); field.current?.focus(); return; }
    setBusy(true); setError('');
    onSignIn(key).catch((cause: unknown) => { setError(k(cause instanceof Error && cause.message === 'RATE_LIMITED' ? 'keyTooMany' : 'keyWrong')); field.current?.focus(); }).finally(() => setBusy(false));
  };
  return <StepPage style={style} className={className} bar={k('signInBar')} onBack={onBack} title={k('signInTitle')} intro={k('signInIntro')}
    actions={<>
      <button type="submit" form="key-sign-in" className="primary entry-primary" aria-disabled={!complete || undefined} aria-busy={busy || undefined}>
        {busy && <Icon name="loader-circle" size={18} className="join-spinner" />}<span>{k(busy ? 'signingIn' : 'signIn')}</span></button>
      <button type="button" className="entry-ghost" onClick={onBack}>{k('noKey')}</button>
    </>}>
    <form id="key-sign-in" className="entry-field" noValidate onSubmit={submit}>
      <label htmlFor="key-sign-in-input" className="entry-label">{k('keyLabel')}</label>
      <span className={`entry-input key-input${error ? ' wrong' : ''}`}>
        <input id="key-sign-in-input" ref={field} value={key} onChange={event => { setKey(groupKey(event.target.value)); setError(''); }} maxLength={KEY_LENGTH + 2}
          autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="go" placeholder="XXXX-XXXX-XXXX"
          aria-invalid={error ? true : undefined} aria-describedby={`key-sign-in-hint${error ? ' key-sign-in-problem' : ''}`} />
      </span>
      {error && <p id="key-sign-in-problem" role="alert" className="join-problem plain">{error}</p>}
      <p id="key-sign-in-hint" className="entry-hint">{k('keyHint')}</p>
    </form>
  </StepPage>;
}

/** “This phone now plays as Dinny” (board KeyLinked), after a key or a personal link. */
export function KeyLinkedPage({ name, stats, onContinue, style, className }: Look & { name: string; stats: { chips?: number | undefined; games: number } | undefined; onContinue: () => void }) {
  const games = stats ? k(stats.games === 1 ? 'gamesOne' : 'gamesMany', { count: stats.games.toLocaleString() }) : '';
  const line = !stats ? '' : stats.chips !== undefined ? k('chipsAndGames', { chips: stats.chips.toLocaleString(), games }) : games;
  return <StepPage style={style} className={className} title={k('linkedTitle', { name })} intro={k('linkedIntro', { name })}
    actions={<button type="button" className="primary entry-primary" onClick={onContinue}>{k('joinGame')}</button>}>
    <div className="key-linked">
      <span className="key-linked-face" aria-hidden="true">{initial(name)}<span className="key-linked-check"><Icon name="check" size={18} /></span></span>
      {line && <p className="key-linked-stats">{line}</p>}
    </div>
  </StepPage>;
}

/** The personal code as a picture (PNG), for phones where a screenshot is awkward. */
function saveKeyPicture(name: string, code: string, label: string) {
  const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 675;
  const g = canvas.getContext('2d'); if (!g) return;
  // The card's own colours: the look's accent, darkening towards the corner, and its ink.
  const page = document.querySelector('.entry-page'); const css = page ? getComputedStyle(page) : null;
  const accent = css?.getPropertyValue('--r-accent').trim() || '#6d4fe0'; const ink = css?.getPropertyValue('--r-accent-ink').trim() || '#ffffff';
  g.fillStyle = accent; g.fillRect(0, 0, 1200, 675);
  const shade = g.createLinearGradient(0, 0, 1200, 675); shade.addColorStop(0, 'rgb(0 0 0 / 0)'); shade.addColorStop(1, 'rgb(0 0 0 / .45)');
  g.fillStyle = shade; g.fillRect(0, 0, 1200, 675);
  g.fillStyle = ink; g.font = '700 48px system-ui, sans-serif'; g.fillText(name, 80, 150);
  g.globalAlpha = .75; g.font = '500 32px system-ui, sans-serif'; g.fillText(label, 80, 200); g.globalAlpha = 1;
  g.font = '800 104px ui-monospace, Menlo, monospace'; g.fillText(code, 80, 420);
  canvas.toBlob(blob => {
    if (!blob) return;
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `${label} ${name}.png`.replace(/[^\p{L}\p{N} ._-]/gu, '');
    link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }, 'image/png');
}

/** A new personal code, shown once (board KeyWelcome): the code on a card, Copy and Save as picture, what it is for. */
export function NewKeyPage({ name, personalKey, busy, error, onContinue, style, className }: Look & { name: string; personalKey: string; busy: boolean; error: string; onContinue: () => void }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  useEffect(() => { if (!copied) return; const timer = setTimeout(() => setCopied(null), 1500); return () => clearTimeout(timer); }, [copied]);
  const copy = () => { void navigator.clipboard.writeText(personalKey).then(() => setCopied('yes'), () => setCopied('no')); };
  return <StepPage style={style} className={className} title={k('welcome', { name })} intro={k('welcomeIntro', { name })}
    actions={<button type="button" className="primary entry-primary" aria-busy={busy || undefined} onClick={() => { if (!busy) onContinue(); }}>
      {busy && <Icon name="loader-circle" size={18} className="join-spinner" />}<span>{k('savedIt')}</span></button>}>
    <div className="key-card">
      <span className="key-card-who"><span className="key-card-face" aria-hidden="true">{initial(name)}</span><span><strong>{name}</strong><small>{k('personalCode')}</small></span></span>
      <code className="key-card-code" aria-label={k('personalCodeIs', { code: personalKey })}>{personalKey}</code>
      <span className="key-card-actions">
        <button type="button" onClick={copy} aria-live="polite">{copied === 'yes' ? <><Icon name="check" size={16} />{k('copied')}</> : copied === 'no' ? k('couldNotCopy') : k('copyCode')}</button>
        <button type="button" onClick={() => saveKeyPicture(name, personalKey, k('personalCode'))}>{k('savePicture')}</button>
      </span>
    </div>
    <p className="key-warning"><Icon name="triangle-alert" size={16} />{k('shownOnce')}</p>
    <ul className="key-perks">
      <li><Icon name="palette" size={16} />{k('lookComes')}</li>
      <li><Icon name="coins" size={16} />{k('chipsKept')}</li>
      <li><Icon name="smartphone" size={16} />{k('anyPhone')}</li>
    </ul>
    {error && <p role="alert" className="join-error">{error}</p>}
  </StepPage>;
}
