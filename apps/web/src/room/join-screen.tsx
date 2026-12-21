import { useEffect, useRef, useState } from 'react';
import { ROOM_CODE_LENGTH, type SiteLook } from '@party/contracts';
import { roomApi } from './api.js';
import { Icon } from '../presentation/icons.js';
import { CodeBoxes } from './code-boxes.js';
import { PickYourName } from './room-people.js';
import { PatchNotesButton } from '../patch-notes/patch-notes.js';
import { LanguagePicker } from '../i18n/language-picker.js';
import { hostMenuHref, useHostAccess } from '../owner/use-host-access.js';
import { standardText, useText } from '../presentation/look.js';
import { useLanguage } from '../i18n/language.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import type { Person } from '../people/use-me.js';
import { initial } from '../ui/faces.js';
const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);

const NAME_LENGTH = 40;
export type JoinProblems = { code?: string; name?: string };
/** The room behind a typed or scanned code, as the join screen shows it before joining. */
export type JoinRoomInfo = { title: string; players: number | undefined; started: boolean };

/** "Friday Night Chaos · 8 players in the lobby". */
function roomLine(room: JoinRoomInfo) {
  const count = room.players;
  if (count === undefined) return null;
  if (room.started) return r(count === 1 ? 'playingOne' : 'playingMany', { count });
  return count === 0 ? r('lobbyNone') : r(count === 1 ? 'lobbyOne' : 'lobbyMany', { count });
}

/**
 * Joining from a phone or a laptop (canvas page 06): the code in 3 + 3 boxes, then a name and one button.
 * Once the code belongs to an open room, its name and player count show under the code; a code from a QR link
 * only asks for a name. A wrong code or a taken name is said under its own field. The rest (a personal key,
 * taking over your seat, hosting, the arcade, patch notes) sits quietly below.
 * The screen wears the site's look, or the room's look once the code is known: layout only, never colours.
 * Before a room's look applies, the site's picture, logo and welcome line show (Admin → Join screen).
 */
export function JoinScreen({ roomCode, setRoomCode, name, setName, busy, error, onJoin, onReclaim, style, className, room, roomMissing, fromLink,
  fieldProblems, onFieldEdited, person, linked, onForget, onKey, returnFocus, signup, makeAccount, setMakeAccount, expected, onPicked, site }: {
  roomCode: string; setRoomCode: (value: string) => void; name: string; setName: (value: string) => void; busy: boolean; error: string; onJoin: () => void; onReclaim: () => void;
  style: React.CSSProperties; className: string;
  // The room the code belongs to (null while unknown), whether no open room has it, and whether it came from a QR link.
  room: JoinRoomInfo | null; roomMissing: boolean; fromLink: boolean;
  // Problems the server reported for a field (name taken, room gone); editing that field clears them.
  fieldProblems: JoinProblems; onFieldEdited: (field: keyof JoinProblems) => void;
  // A working personal link opens its own page (KeyLinkedPage); only a broken one is said here. `onKey` opens the personal-key page.
  person: Person | null | undefined; linked: { name: string | null } | null; onForget: () => void; onKey: () => void;
  // Back from the key or seat page: focus goes back to the link that opened it.
  returnFocus: 'key' | 'seat' | null;
  // People in the room: whether a guest may make an account here, and the people the host added (pick your name).
  signup: boolean; makeAccount: boolean; setMakeAccount: (value: boolean) => void; expected: { id: string; name: string }[]; onPicked: (name: string) => void;
  // The site's picture, logo and welcome line: only while no room's look applies.
  site?: SiteLook | undefined;
}) {
  const t = useText(); const language = useLanguage();
  const access = useHostAccess({ enabled: person !== undefined, identity: person ?? null, refreshOnFocus: true });
  const [signingInOwner, setSigningInOwner] = useState(false);
  const [ownerSignInFailed, setOwnerSignInFailed] = useState(false);
  // The name this phone asked the host for (PickYourName), while the host has not answered yet.
  const [asking, setAsking] = useState<string | null>(null);
  const hostHref = hostMenuHref(access?.role) ?? '/?host=1';
  const signInOwner = () => {
    setSigningInOwner(true);
    setOwnerSignInFailed(false);
    void roomApi('/api/host/claim-local', {}).then(() => location.assign('/?host=1')).catch(() => {
      setSigningInOwner(false);
      setOwnerSignInFailed(true);
    });
  };
  // Our own messages under the field, instead of the browser's small "fill in this field" bubble.
  const [checked, setChecked] = useState<JoinProblems>({});
  const codeComplete = roomCode.length === ROOM_CODE_LENGTH;
  const problems: JoinProblems = { ...fieldProblems, ...(codeComplete && roomMissing ? { code: t('join.notFound') } : {}), ...checked };
  // Join looks unavailable until there is a code of an open room and a name, but stays pressable: pressing it says what is missing.
  const ready = codeComplete && !roomMissing && Boolean(person || name.trim());
  const codeRef = useRef<HTMLInputElement>(null); const nameRef = useRef<HTMLInputElement>(null);
  const keyRef = useRef<HTMLButtonElement>(null); const seatRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { (returnFocus === 'key' ? keyRef : returnFocus === 'seat' ? seatRef : null)?.current?.focus(); }, [returnFocus]);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found = { ...(!codeComplete ? { code: t('join.codeMissing') } : {}), ...(!person && !name.trim() ? { name: t('join.nameMissing') } : {}) };
    setChecked(found);
    if (found.code || (codeComplete && roomMissing)) codeRef.current?.focus(); else if (found.name) nameRef.current?.focus(); else onJoin();
  };
  const scanned = fromLink && room;
  const line = room && codeComplete ? roomLine(room) : null; const started = Boolean(room?.started);
  // A game that wrote its own join heading keeps it, also from a QR code; otherwise the scanned room is named.
  const ownTitle = t('join.title') !== standardText('join.title', language);
  const heading = asking ? r('almostIn') : scanned && !ownTitle ? r('joiningRoom', { title: room.title }) : site?.welcome ?? t('join.title');
  const intro = asking ? r('askingIntro', { name: asking }) : scanned ? r('fromQr') : r('joinIntro');
  // The same three links: in the top bar on a laptop, at the bottom of a phone (only one of the two shows).
  const links = (place: 'top' | 'foot') => {
    const host = <a key="host" className={place === 'top' ? 'join-host-button' : 'join-link'} href={hostHref}>{r('hostGame')}</a>;
    const arcade = <a key="arcade" className="join-link" href="/?arcade">{r('arcade')}</a>;
    const news = <PatchNotesButton key="news" label={r('whatsNew')} className="join-news" />;
    return place === 'top' ? [news, arcade, host] : [host, arcade, news];
  };
  const backdrop = site?.backgroundId ? { ...style, ...siteBackground(site.backgroundId) } : style;
  return <main className={`room room-join join-page${asking ? ' join-asking' : ''}${backdrop !== style ? ' join-backdrop' : ''} ${className}`} style={backdrop}>
    <header className="join-top">
      <p className="join-brand"><span className="join-brand-mark" aria-hidden="true">p.</span>Party</p>
      <nav className="join-top-links" aria-label={r('moreOptions')}>{links('top')}</nav>
      {/* The phone's own language (the game's standard texts follow it; the author's own texts stay as written). */}
      <LanguagePicker label={translate('phone', 'language')} className="join-language" compact />
    </header>
    <section className="join-card" aria-labelledby="join-heading">
      {person && !asking && <div className="join-person">
        <span className="join-person-initial" aria-hidden="true">{initial(person.name)}</span>
        <span className="join-person-text"><strong>{r('playingAs', { name: person.name })}</strong><small>{r('comesAlong')}</small></span>
        <button type="button" className="join-text-button" onClick={onForget}>{r('notYou', { name: person.name })}</button>
      </div>}
      {!asking && <SiteLogo site={site} />}
      <div className="join-head">
        <h1 id="join-heading">{heading}</h1>
        <p className="join-intro">{intro}</p>
      </div>
      {error && <p role="alert" className="join-error">{error}</p>}
      {linked && !linked.name && <p role="status" className="join-error">{r('linkBroken')}</p>}
      <form className="join-form" noValidate onSubmit={submit}>
        {!asking && <div className="join-field">
          <CodeBoxes ref={codeRef} label={t('join.code')} value={roomCode} problem={problems.code} problemId="join-code-problem"
            onChange={code => { setRoomCode(code); setChecked(({ code: _code, ...rest }) => rest); onFieldEdited('code'); }} />
          {problems.code && <p id="join-code-problem" className="join-problem" role="alert"><Icon name="circle-alert" size={14} />{problems.code}</p>}
          {room && line && !problems.code && <p className="join-room-found" role="status"><span className={`join-room-dot${started ? ' started' : ''}`} aria-hidden="true" /><span><strong>{room.title}</strong> · {line}</span></p>}
        </div>}
        {!person && !asking && <div className="join-field">
          <label className="join-name" htmlFor="join-name-input">{t('join.name')}</label>
          <span className={`join-name-box${problems.name ? ' wrong' : ''}`}>
            <input id="join-name-input" ref={nameRef} autoComplete="nickname" enterKeyHint="go" placeholder={r('namePlaceholder')} value={name} maxLength={NAME_LENGTH} aria-invalid={problems.name ? true : undefined} aria-describedby={problems.name ? 'join-name-problem' : undefined}
              onChange={event => { setName(event.target.value); setChecked(({ name: _name, ...rest }) => rest); onFieldEdited('name'); }} />
            <span className="join-name-count" aria-label={r('nameLength', { count: name.length, max: NAME_LENGTH })}>{name.length}/{NAME_LENGTH}</span>
          </span>
          {problems.name && <p id="join-name-problem" className="join-problem plain" role="alert">{problems.name}</p>}
          {signup && <label className="choice make-account"><input type="checkbox" checked={makeAccount} onChange={event => setMakeAccount(event.target.checked)} />
            <span>{r('makeAccount')} <small>{r('makeAccountHint')}</small></span></label>}
        </div>}
        {person === null && codeComplete && <PickYourName roomCode={roomCode} people={expected} onSignedIn={onPicked} onAsking={setAsking} />}
        {!asking && <button className="primary join-submit" type="submit" aria-disabled={!ready || undefined} aria-busy={busy || undefined}>
          {busy && <Icon name="loader-circle" size={18} className="join-spinner" />}
          <span>{busy ? t('join.joining') : person ? r('joinAs', { name: person.name }) : t('join.button')}</span>
          {!busy && <span className="join-kbd" aria-hidden="true">↵</span>}
        </button>}
      </form>
      {!asking && <div className="join-extras">
        {person === null && <button type="button" ref={keyRef} className="key-sign-in-trigger" onClick={onKey}>{translate('room-extras', 'haveKey')}</button>}
        {/* Taking over a seat only makes sense once the code belongs to a room. */}
        {room && codeComplete && <button type="button" ref={seatRef} className="join-quiet" onClick={onReclaim} title={t('join.reclaim')}>{t('join.reclaimButton')}</button>}
        {access?.localSignIn && <button type="button" className="join-quiet join-owner" disabled={signingInOwner} onClick={signInOwner}>{translate('owner', 'ownerSignIn')}</button>}
      </div>}
      {ownerSignInFailed && <p role="alert" className="join-error">{translate('owner', 'ownerSignInFailed')}</p>}
    </section>
    {!asking && <nav className="join-foot" aria-label={r('moreOptions')}>{links('foot')}</nav>}
  </main>;
}

/**
 * The site's background picture, under a thin veil of the look's own background colour so its muted texts stay
 * readable on a bright picture (a light look gets a light veil).
 */
export const siteBackground = (id: string): React.CSSProperties => ({
  backgroundImage: `linear-gradient(color-mix(in srgb, var(--r-bg2) 35%, transparent), color-mix(in srgb, var(--r-bg2) 35%, transparent)), url(/api/media/${id})`,
  backgroundSize: 'cover', backgroundPosition: 'center' });

/** The site's logo above the heading (Admin → Join screen): its picture, or else its emoji; nothing when neither is set. */
export function SiteLogo({ site }: { site: SiteLook | undefined }) {
  if (site?.logoId) return <img className="join-logo" src={`/api/media/${site.logoId}`} alt="" />;
  return site?.logoEmoji ? <span className="join-logo emoji" aria-hidden="true">{site.logoEmoji}</span> : null;
}
