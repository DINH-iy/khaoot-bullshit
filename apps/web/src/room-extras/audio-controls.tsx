import type { MusicMix, MusicTimingSchema, RevealSoundSchema } from '@party/contracts';
import { defineTexts, useTexts } from '../i18n/texts.js';

type RevealSound = typeof RevealSoundSchema.options[number];
type MusicTiming = ReturnType<typeof MusicTimingSchema.parse>;

export const AUDIO_CONTROL_TEXTS = defineTexts('audio controls', {
  advanced: 'Advanced mix', background: 'Background playlist', sceneSong: 'Scene song',
  apply: 'Apply mix', reset: 'Reset mix', live: 'Changes apply to this scene in this room.',
  start: 'Start scene song', end: 'End scene song', scene: 'When the scene opens', question: 'When the question starts',
  closed: 'When answers close', reveal: 'When results are revealed', next: 'When the next scene opens',
  revealSound: 'Reveal sound', soft: 'Soft chime', percussion: 'Soft percussion', off: 'Silent',
  controls: 'Music controls', play: 'Play music', pause: 'Pause music', stopMusic: 'Stop music', previous: 'Previous track',
  nextTrack: 'Next track', seek: 'Seek to', seconds: 'Seconds', volume: 'Volume', restart: 'Restart track',
  playsHere: 'Music plays on this screen.', playsThere: 'Music plays on the connected shared screen.',
  noTrack: 'No active track', exactPosition: 'Exact position',
}, {
  nl: {
    advanced: 'Geavanceerde mix', background: 'Afspeellijst op de achtergrond', sceneSong: 'Scènenummer',
    apply: 'Mix toepassen', reset: 'Mix herstellen', live: 'Wijzigingen gelden voor deze scène in deze kamer.',
    start: 'Scènenummer starten', end: 'Scènenummer stoppen', scene: 'Wanneer de scène opent', question: 'Wanneer de vraag begint',
    closed: 'Wanneer antwoorden sluiten', reveal: 'Wanneer de uitslag verschijnt', next: 'Wanneer de volgende scène opent',
    revealSound: 'Geluid bij de uitslag', soft: 'Zachte klank', percussion: 'Zachte percussie', off: 'Stil',
    controls: 'Muziekbediening', play: 'Muziek afspelen', pause: 'Muziek pauzeren', stopMusic: 'Muziek stoppen', previous: 'Vorig nummer',
    nextTrack: 'Volgend nummer', seek: 'Spring naar', seconds: 'Seconden', volume: 'Volume', restart: 'Nummer opnieuw starten',
    playsHere: 'De muziek speelt op dit scherm.', playsThere: 'De muziek speelt op het aangesloten gedeelde scherm.',
    noTrack: 'Geen actief nummer', exactPosition: 'Exacte positie',
  },
  de: {
    advanced: 'Erweiterter Mix', background: 'Hintergrund-Playlist', sceneSong: 'Szenentitel',
    apply: 'Mix anwenden', reset: 'Mix zurücksetzen', live: 'Die Änderungen gelten für diese Szene in diesem Raum.',
    start: 'Szenentitel starten', end: 'Szenentitel stoppen', scene: 'Beim Öffnen der Szene', question: 'Beim Start der Frage',
    closed: 'Wenn Antworten geschlossen werden', reveal: 'Wenn das Ergebnis erscheint', next: 'Beim Öffnen der nächsten Szene',
    revealSound: 'Ton bei der Auflösung', soft: 'Sanfter Klang', percussion: 'Sanfte Percussion', off: 'Stumm',
    controls: 'Musiksteuerung', play: 'Musik abspielen', pause: 'Musik pausieren', stopMusic: 'Musik stoppen', previous: 'Vorheriger Titel',
    nextTrack: 'Nächster Titel', seek: 'Springe zu', seconds: 'Sekunden', volume: 'Lautstärke', restart: 'Titel neu starten',
    playsHere: 'Die Musik läuft auf diesem Bildschirm.', playsThere: 'Die Musik läuft auf dem verbundenen gemeinsamen Bildschirm.',
    noTrack: 'Kein aktiver Titel', exactPosition: 'Genaue Position',
  },
  ro: {
    advanced: 'Mix avansat', background: 'Lista de redare de fundal', sceneSong: 'Melodia scenei',
    apply: 'Aplică mixul', reset: 'Resetează mixul', live: 'Modificările se aplică acestei scene din cameră.',
    start: 'Pornește melodia scenei', end: 'Oprește melodia scenei', scene: 'La deschiderea scenei', question: 'La începutul întrebării',
    closed: 'La închiderea răspunsurilor', reveal: 'La afișarea rezultatului', next: 'La deschiderea scenei următoare',
    revealSound: 'Sunet la afișarea răspunsului', soft: 'Clopoțel discret', percussion: 'Percuție discretă', off: 'Silențios',
    controls: 'Comenzi pentru muzică', play: 'Pornește muzica', pause: 'Pauză muzică', stopMusic: 'Oprește muzica', previous: 'Piesa anterioară',
    nextTrack: 'Piesa următoare', seek: 'Sari la', seconds: 'Secunde', volume: 'Volum', restart: 'Repornește melodia',
    playsHere: 'Muzica se aude pe acest ecran.', playsThere: 'Muzica se aude pe ecranul comun conectat.',
    noTrack: 'Nicio piesă activă', exactPosition: 'Poziție exactă',
  },
});

export function MixLevels({ mix, playlist, ownSong, onChange }: {
  mix: MusicMix; playlist: boolean; ownSong: boolean; onChange: (mix: MusicMix) => void;
}) {
  const t = useTexts(AUDIO_CONTROL_TEXTS);
  return <div className="audio-mix-levels">
    {(['background', 'scene'] as const).map(key => (key === 'background' ? playlist : ownSong) &&
      <label key={key}>
        <span>{t(key === 'background' ? 'background' : 'sceneSong')} <span aria-hidden="true">{mix[key]}%</span></span>
        <input type="range" min={0} max={100} value={mix[key]} aria-valuetext={`${mix[key]}%`} onChange={event => onChange({ ...mix, [key]: event.currentTarget.valueAsNumber })} />
      </label>)}
  </div>;
}

export function MusicTimingFields({ timing, onChange }: { timing: MusicTiming; onChange: (timing: MusicTiming) => void }) {
  const t = useTexts(AUDIO_CONTROL_TEXTS);
  return <>
    <label>{t('start')}
      <select value={timing.start} onChange={event => {
        const start = event.currentTarget.value as MusicTiming['start'];
        onChange({ start, end: start === 'reveal' ? 'next' : timing.end });
      }}>
        {(['scene', 'question', 'reveal'] as const).map(value => <option key={value} value={value}>{t(value)}</option>)}
      </select>
    </label>
    <label>{t('end')}
      <select value={timing.end} onChange={event => onChange({ ...timing, end: event.currentTarget.value as MusicTiming['end'] })}>
        {(timing.start === 'reveal' ? ['next'] as const : ['closed', 'reveal', 'next'] as const).map(value => <option key={value} value={value}>{t(value)}</option>)}
      </select>
    </label>
  </>;
}

export function RevealSoundControl({ value, onChange, disabled }: { value: RevealSound; onChange: (value: RevealSound) => void; disabled?: boolean }) {
  const t = useTexts(AUDIO_CONTROL_TEXTS);
  return <label>{t('revealSound')}
    <select value={value} disabled={disabled} onChange={event => onChange(event.currentTarget.value as RevealSound)}>
      {(['soft', 'percussion', 'off'] as const).map(sound => <option key={sound} value={sound}>{t(sound)}</option>)}
    </select>
  </label>;
}
