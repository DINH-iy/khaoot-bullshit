import { useEffect, useRef, useState } from 'react';
import { listenToMicrophone, microphoneAvailable } from './microphone-level.js';
import { useTexts } from '../i18n/texts.js';
import { PHONE_FEEDBACK_TEXTS } from './phone-feedback.text.js';
import { Icon } from '../presentation/icons.js';

const BARS = 18;

export function MicrophoneTest() {
  const t = useTexts(PHONE_FEEDBACK_TEXTS);
  const request = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<'idle' | 'asking' | 'listening' | 'error'>('idle');
  const [level, setLevel] = useState(0);

  const stop = () => { request.current?.abort(); request.current = null; };
  useEffect(() => {
    const hide = () => { if (document.hidden) { stop(); setStatus('idle'); } };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); stop(); };
  }, []);

  async function start() {
    const controller = new AbortController();
    request.current = controller;
    setStatus('asking');
    try {
      setLevel(0);
      await listenToMicrophone(controller.signal, rms => setLevel(Math.min(1, rms * 5)));
      if (!controller.signal.aborted) setStatus('listening');
    } catch {
      if (!controller.signal.aborted) { stop(); setStatus('error'); }
    }
  }

  // Listening starts as soon as the test opens (the player asked for it); the circle stops and starts it again.
  useEffect(() => { if (microphoneAvailable()) void start(); }, []);
  const [heard, setHeard] = useState(false);
  useEffect(() => { if (level > .2) setHeard(true); }, [level]);
  if (!microphoneAvailable()) return <p className="hint">{t('micFailed')}</p>;
  const active = status === 'asking' || status === 'listening';
  // 18 bars (canvas board DockMic): the first ten green, then four yellow, the rest red when loud.
  const lit = status === 'listening' ? Math.round(level * BARS) : 0;
  return <section className="mic-test" aria-label={t('microphone')}>
    <button type="button" className={`mic-test-button${active ? ' on' : ''}`} aria-pressed={active} aria-label={t(active ? 'micStop' : 'micStart')}
      onClick={() => { if (!active) void start(); else { stop(); setStatus('idle'); } }}><Icon name="mic" size={32} /></button>
    <strong className="mic-test-prompt">{t('micPrompt')}</strong>
    <div className="mic-test-bars" role="meter" aria-label={t('inputLevel')} aria-valuemin={0} aria-valuemax={1} aria-valuenow={Math.round(level * 100) / 100}>
      {Array.from({ length: BARS }, (_, index) => <span key={index} className={index < lit ? (index < 10 ? 'ok' : index < 14 ? 'warn' : 'loud') : ''} />)}</div>
    {status === 'error' ? <p role="status" className="mic-test-status bad">{t('micFailed')}</p>
      : heard && <p role="status" className="mic-test-status good">{t('micWorks')}</p>}
    <p className="mic-test-note">{t('micNote')}</p>
  </section>;
}
