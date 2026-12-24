import { useEffect, useState } from 'react';
import { Icon } from '../presentation/icons.js';
import { chooseLanguage, LANGUAGES, useLanguage, type Language } from '../i18n/language.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { biggerText, rumble, rumbleAvailable, rumbleOn, screenEffect, setPhoneFeedback } from './phone-feedback.js';
import { PhoneFeedbackPanel } from './phone-feedback-panel.js';
import { setSound, soundOn, unlockSound } from './celebrate.js';
import { SheetRow, SheetRows, SheetSwitch } from './sheet-parts.js';

const x = (key: TextKeyOf<'room-extras'>) => translate('room-extras', key);
const m = (key: TextKeyOf<'phone-menu'>) => translate('phone-menu', key);

/** Bigger text for this phone, kept on the page while the room is open (This phone › Bigger text). */
export function useBiggerText() {
  const [big, setBig] = useState(biggerText);
  useEffect(() => { document.documentElement.classList.toggle('phone-big-text', big); return () => document.documentElement.classList.remove('phone-big-text'); }, [big]);
  return [big, (next: boolean) => { setBig(next); setPhoneFeedback('text', next ? 'big' : 'normal'); }] as const;
}

/**
 * This phone (board 51/16): sound, confetti and animations, vibrate and bigger text as switches; the language as four
 * buttons; the microphone test and feedback one row each. In the lobby, the kind of effect where the game lets players choose.
 */
export function ThisPhonePage({ lobby, effectsChoice, big, onBig, onSound, onMic, onFeedback }: {
  lobby: boolean; effectsChoice: boolean; big: boolean; onBig: (big: boolean) => void; onSound: (on: boolean) => void; onMic: () => void; onFeedback: () => void;
}) {
  const language = useLanguage();
  const [sound, setSoundState] = useState(soundOn);
  const [effects, setEffects] = useState(() => screenEffect() !== 'plain');
  const [vibration, setVibration] = useState(rumbleOn);
  return <>
    <SheetRows>
      <SheetSwitch icon={<Icon name={sound ? 'volume-2' : 'volume-x'} size={21} />} label={x('sound')} hint={x('soundHint')} on={sound}
        onChange={next => { unlockSound(); setSound(next); setSoundState(next); onSound(next); }} />
      <SheetSwitch icon={<Icon name="sparkles" size={21} />} label={x('effectsHint')} on={effects}
        onChange={next => { setEffects(next); const chosen = screenEffect(); setPhoneFeedback('screen', next ? (chosen === 'plain' ? 'confetti' : chosen) : 'plain'); }} />
      {rumbleAvailable() && <SheetSwitch icon={<Icon name="vibrate" size={21} />} label={x('vibrate')} hint={x('vibrateHint')} on={vibration}
        onChange={next => { setVibration(next); setPhoneFeedback('rumble', next ? 'on' : 'off'); if (next) rumble(80); else navigator.vibrate(0); }} />}
      <SheetSwitch icon={<Icon name="type" size={21} />} label={x('biggerText')} hint={x('biggerTextHint')} on={big} onChange={onBig} />
    </SheetRows>
    {/* The phone's language: the game's standard texts follow it; what the game's maker wrote stays as written. */}
    <h3 className="sheet-label" id="phone-language">{translate('phone', 'language')}</h3>
    <div className="sheet-languages" role="group" aria-labelledby="phone-language" aria-describedby="phone-language-note">
      {(Object.keys(LANGUAGES) as Language[]).map(code => <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => chooseLanguage(code)}>{LANGUAGES[code]}</button>)}
    </div>
    <p id="phone-language-note" className="visually-hidden">{x('languageNote')}</p>
    <SheetRows className="sheet-rows-apart">
      <SheetRow icon={<Icon name="mic" size={21} />} label={x('testMic')} onClick={onMic} />
      <SheetRow icon={<Icon name="flag" size={21} />} label={m('feedbackRow')} onClick={onFeedback} />
    </SheetRows>
    {lobby && effectsChoice && <section className="phone-settings-effects"><h3 className="sheet-label">{x('effectStyle')}</h3>
      <PhoneFeedbackPanel canCustomize microphone={false} vibration={false} /></section>}
  </>;
}
