import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CLAP_END_MS, clapBeatAt, clapBeats, type ClapBeats, type MinigameSettings } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { listenToMicrophone, microphoneAvailable } from '../../room-extras/microphone-level.js';
import { useText } from '../../presentation/look.js';
import { useServerNow } from '../shared/clock.js';
import type { Result } from '../shared/countdown.js';
import { Icon } from '../../presentation/icons.js';
import './clap-beat.css';

export function ClapCue({ elapsed, beats }: { elapsed: number; beats: ClapBeats }) {
  const t = useTexts('clap-beat');
  const game = useText();
  if (elapsed >= CLAP_END_MS) return <p role="status" className="clap-cue wait">{game('timer.up')}</p>;
  const active = clapBeatAt(elapsed, beats) >= 0;
  return <p className={`clap-cue ${active ? 'go' : 'wait'}`} role="status">{t(active ? 'hit' : 'ready')}</p>;
}

export function ClapBeat({ settings, startsAt, offset, disabled, onResult }: { settings: MinigameSettings<'clap-beat'>; startsAt: string; offset: number; disabled: boolean; onResult: (result: Result) => void }) {
  const t = useTexts('clap-beat');
  const tGame = useText();
  const start = Date.parse(startsAt);
  const beats = useMemo(() => clapBeats(settings.pace, start), [settings.pace, start]);
  const elapsed = useServerNow(offset, true) - start;
  const over = elapsed >= CLAP_END_MS;
  const hits = useRef(new Set<number>());
  const [count, setCount] = useState(0);
  const [mic, setMic] = useState<'off' | 'asking' | 'on' | 'failed'>('off');
  const request = useRef<AbortController | null>(null);
  const sent = useRef(false);
  const latest = useRef({ disabled, start, offset, beats });
  latest.current = { disabled, start, offset, beats };
  const punch = () => {
    const current = latest.current;
    if (current.disabled || sent.current || document.hidden) return;
    const beat = clapBeatAt(Date.now() + current.offset - current.start, current.beats);
    if (beat < 0 || hits.current.has(beat)) return;
    hits.current.add(beat); setCount(hits.current.size);
  };
  const stop = () => { request.current?.abort(); request.current = null; };
  useEffect(() => {
    const hide = () => { if (document.hidden) { stop(); setMic('off'); } };
    document.addEventListener('visibilitychange', hide);
    return () => { stop(); document.removeEventListener('visibilitychange', hide); };
  }, []);
  useEffect(() => {
    if (!over) return;
    stop();
    if (!sent.current && !disabled) { sent.current = true; onResult({ value: hits.current.size, beats: [...hits.current].sort((a, b) => a - b) }); }
  }, [over, disabled, onResult]);

  const enable = () => {
    const controller = new AbortController();
    request.current = controller;
    setMic('asking');
    let noise = 0.008;
    let loud = false;
    let samples = 0;
    void listenToMicrophone(controller.signal, rms => {
      const threshold = Math.max(0.025, noise * 3.5);
      if (samples++ < 12) { noise += (rms - noise) * 0.2; return; }
      if (!loud && rms > threshold) { loud = true; punch(); }
      else if (loud && rms < threshold * 0.55) loud = false;
      if (!loud) noise += (rms - noise) * 0.035;
    }).then(() => { if (!controller.signal.aborted) setMic('on'); })
      .catch(() => { if (!controller.signal.aborted) { stop(); setMic('failed'); } });
  };
  const micHelp = useId();
  const active = !over && clapBeatAt(elapsed, beats) >= 0;
  const cue = over ? tGame('timer.up') : t(active ? 'hit' : 'ready');
  const using = mic === 'on' || mic === 'asking';
  const beat = over ? -1 : clapBeatAt(elapsed, beats);
  // Board Mg_clap: a dot per beat (hit, now, to come), the count, the pad with the hand and CLAP, the microphone as a bar under it.
  return <div className="mg-field clap-beat">
    {elapsed < 0 && <p role="timer">{tGame('timer.left', { time: Math.ceil(-elapsed / 1000) })}</p>}
    <ol className="clap-dots" aria-hidden="true">{beats.at.map((at, index) => <li key={index}
      className={hits.current.has(index) ? 'is-hit' : index === beat ? 'is-now' : elapsed > at ? 'is-missed' : ''}>{hits.current.has(index) && <Icon name="check" size={14} />}</li>)}</ol>
    <p className="mg-field-note clap-count">{t('progress', { hits: count, total: beats.at.length })}</p>
    <button type="button" className={`mg-pad clap-pad${active ? ' go' : ''}`} aria-label={t('tap')} disabled={disabled || elapsed < 0 || over} onClick={punch}>
      <Icon name="hand-metal" size={52} />
      <small aria-hidden="true">{cue}</small>
      <strong aria-hidden="true">{t('word')}</strong>
    </button>
    <span role="status" className="visually-hidden">{cue}</span>
    {!over && microphoneAvailable() && <>
      <button type="button" className={`clap-mic${mic === 'on' ? ' is-on' : ''}`} aria-describedby={micHelp} aria-label={t(using ? 'disable' : 'enable')}
        onClick={() => { if (using) { stop(); setMic('off'); } else enable(); }}>{mic === 'on' ? <><span className="clap-mic-dot" aria-hidden="true" />{t('micOn')}</> : t(using ? 'disable' : 'enable')}</button>
      <p id={micHelp} className={mic === 'failed' || mic === 'asking' ? 'hint' : 'visually-hidden'}>
        {mic === 'failed' ? t('failed') : mic === 'asking' ? t('requesting') : t('privacy')}
      </p>
    </>}
  </div>;
}
