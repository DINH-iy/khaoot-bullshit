import { SEQUENCE_TEXTS } from '../presentation/track-sequence.text.js';
import { BUILTIN_SOUNDS, type EventCueSettings, type MusicMix, type MusicTimingSchema, type RevealSoundSchema } from '@party/contracts';
import { useId, useRef, useState } from 'react';
import { defineTexts, useTexts } from '../i18n/texts.js';
import { FaIcon } from '../presentation/icons.js';
import { uploadLibraryFile } from '../presentation/library-upload.js';
import { CueLibrary } from './cue-library.js';
import { CueTrim } from './cue-trim.js';
import { playEventCue } from './sounds.js';
import { SOUND_TEXTS } from './sounds.text.js';

type RevealSound = typeof RevealSoundSchema.options[number];
type MusicTiming = ReturnType<typeof MusicTimingSchema.parse>;

export const AUDIO_CONTROL_TEXTS = defineTexts('audio controls', {
  advanced: 'Advanced mix', background: 'Background playlist', sceneSong: 'Scene song',
  apply: 'Apply mix', reset: 'Reset mix', live: 'Changes apply to this scene in this room.',
  start: 'Start scene song', end: 'End scene song', scene: 'When the scene opens', question: 'When the question starts',
  closed: 'When answers close', reveal: 'When results are revealed', next: 'When the next scene opens',
  revealSound: 'Reveal sound', soft: 'Soft chime', percussion: 'Soft percussion', off: 'Silent',
  roundSounds: 'Round sounds', tick: 'Countdown sound', endSound: 'Round end sound', winner: 'Winner sound',
  standard: 'Standard', previewSound: 'Preview {sound}',
  uploadCue: 'Upload audio…', uploadingCue: 'Uploading sound…', customCue: 'Uploaded sound',
  uploadCueFailed: 'Could not upload the sound.', uploadCueUnsupported: 'Choose an MP3, M4A, Ogg, WAV or FLAC file.',
  uploadCuePermission: 'Uploading sounds requires permission to manage the media library.',
  controls: 'Music controls', play: 'Play music', pause: 'Pause music', stopMusic: 'Stop music', previous: 'Previous track',
  nextTrack: 'Next track', seek: 'Seek to', seconds: 'Seconds', volume: 'Volume', restart: 'Restart track',
  playsHere: 'Music plays on this screen.', playsThere: 'Music plays on the connected shared screen.',
  noTrack: 'No active track', exactPosition: 'Exact position',
  lobbyAutoplay: 'Autoplay lobby music', crossfade: 'Crossfade with the playlist',
  crossfadeHint: 'The playlist fades to the scene’s background level as the scene song fades in, then comes back as it fades out.',
}, {
  nl: {
    advanced: 'Geavanceerde mix', background: 'Afspeellijst op de achtergrond', sceneSong: 'Scènenummer',
    apply: 'Mix toepassen', reset: 'Mix herstellen', live: 'Wijzigingen gelden voor deze scène in deze kamer.',
    start: 'Scènenummer starten', end: 'Scènenummer stoppen', scene: 'Wanneer de scène opent', question: 'Wanneer de vraag begint',
    closed: 'Wanneer antwoorden sluiten', reveal: 'Wanneer de uitslag verschijnt', next: 'Wanneer de volgende scène opent',
    revealSound: 'Geluid bij de uitslag', soft: 'Zachte klank', percussion: 'Zachte percussie', off: 'Stil',
    roundSounds: 'Rondegeluiden', tick: 'Aftelgeluid', endSound: 'Geluid als de ronde afloopt', winner: 'Winnaarsgeluid',
    standard: 'Standaard', previewSound: 'Luister naar {sound}',
    uploadCue: 'Audio uploaden…', uploadingCue: 'Geluid uploaden…', customCue: 'Geüpload geluid',
    uploadCueFailed: 'Het geluid kon niet worden geüpload.', uploadCueUnsupported: 'Kies een MP3-, M4A-, Ogg-, WAV- of FLAC-bestand.',
    uploadCuePermission: 'Je moet de mediabibliotheek kunnen beheren om geluid te uploaden.',
    controls: 'Muziekbediening', play: 'Muziek afspelen', pause: 'Muziek pauzeren', stopMusic: 'Muziek stoppen', previous: 'Vorig nummer',
    nextTrack: 'Volgend nummer', seek: 'Spring naar', seconds: 'Seconden', volume: 'Volume', restart: 'Nummer opnieuw starten',
    playsHere: 'De muziek speelt op dit scherm.', playsThere: 'De muziek speelt op het aangesloten gedeelde scherm.',
    noTrack: 'Geen actief nummer', exactPosition: 'Exacte positie',
    lobbyAutoplay: 'Lobby-muziek automatisch afspelen', crossfade: 'Overvloeien met de afspeellijst',
    crossfadeHint: 'De afspeellijst gaat naar het achtergrondvolume van de scène tijdens het infaden en komt terug tijdens het uitfaden.',
  },
  de: {
    advanced: 'Erweiterter Mix', background: 'Hintergrund-Playlist', sceneSong: 'Szenentitel',
    apply: 'Mix anwenden', reset: 'Mix zurücksetzen', live: 'Die Änderungen gelten für diese Szene in diesem Raum.',
    start: 'Szenentitel starten', end: 'Szenentitel stoppen', scene: 'Beim Öffnen der Szene', question: 'Beim Start der Frage',
    closed: 'Wenn Antworten geschlossen werden', reveal: 'Wenn das Ergebnis erscheint', next: 'Beim Öffnen der nächsten Szene',
    revealSound: 'Ton bei der Auflösung', soft: 'Sanfter Klang', percussion: 'Sanfte Percussion', off: 'Stumm',
    roundSounds: 'Rundentöne', tick: 'Countdown-Ton', endSound: 'Ton am Rundenende', winner: 'Siegerton',
    standard: 'Standard', previewSound: '{sound} anhören',
    uploadCue: 'Audio hochladen…', uploadingCue: 'Ton wird hochgeladen…', customCue: 'Hochgeladener Ton',
    uploadCueFailed: 'Der Ton konnte nicht hochgeladen werden.', uploadCueUnsupported: 'Wähle eine MP3-, M4A-, Ogg-, WAV- oder FLAC-Datei.',
    uploadCuePermission: 'Zum Hochladen von Tönen sind Rechte für die Medienbibliothek nötig.',
    controls: 'Musiksteuerung', play: 'Musik abspielen', pause: 'Musik pausieren', stopMusic: 'Musik stoppen', previous: 'Vorheriger Titel',
    nextTrack: 'Nächster Titel', seek: 'Springe zu', seconds: 'Sekunden', volume: 'Lautstärke', restart: 'Titel neu starten',
    playsHere: 'Die Musik läuft auf diesem Bildschirm.', playsThere: 'Die Musik läuft auf dem verbundenen gemeinsamen Bildschirm.',
    noTrack: 'Kein aktiver Titel', exactPosition: 'Genaue Position',
    lobbyAutoplay: 'Lobby-Musik automatisch abspielen', crossfade: 'Mit der Playlist überblenden',
    crossfadeHint: 'Beim Einblenden geht die Playlist auf die Hintergrundlautstärke der Szene zurück. Beim Ausblenden wird sie wieder lauter.',
  },
  ro: {
    advanced: 'Mix avansat', background: 'Lista de redare de fundal', sceneSong: 'Melodia scenei',
    apply: 'Aplică mixul', reset: 'Resetează mixul', live: 'Modificările se aplică acestei scene din cameră.',
    start: 'Pornește melodia scenei', end: 'Oprește melodia scenei', scene: 'La deschiderea scenei', question: 'La începutul întrebării',
    closed: 'La închiderea răspunsurilor', reveal: 'La afișarea rezultatului', next: 'La deschiderea scenei următoare',
    revealSound: 'Sunet la afișarea răspunsului', soft: 'Clopoțel discret', percussion: 'Percuție discretă', off: 'Silențios',
    roundSounds: 'Sunetele rundelor', tick: 'Sunet de numărătoare inversă', endSound: 'Sunet la finalul rundei', winner: 'Sunet pentru câștigător',
    standard: 'Standard', previewSound: 'Ascultă {sound}',
    uploadCue: 'Încarcă audio…', uploadingCue: 'Se încarcă sunetul…', customCue: 'Sunet încărcat',
    uploadCueFailed: 'Sunetul nu a putut fi încărcat.', uploadCueUnsupported: 'Alege un fișier MP3, M4A, Ogg, WAV sau FLAC.',
    uploadCuePermission: 'Pentru a încărca sunete, ai nevoie de permisiunea de a gestiona biblioteca media.',
    controls: 'Comenzi pentru muzică', play: 'Pornește muzica', pause: 'Pauză muzică', stopMusic: 'Oprește muzica', previous: 'Piesa anterioară',
    nextTrack: 'Piesa următoare', seek: 'Sari la', seconds: 'Secunde', volume: 'Volum', restart: 'Repornește melodia',
    playsHere: 'Muzica se aude pe acest ecran.', playsThere: 'Muzica se aude pe ecranul comun conectat.',
    noTrack: 'Nicio piesă activă', exactPosition: 'Poziție exactă',
    lobbyAutoplay: 'Redă automat muzica din lobby', crossfade: 'Tranziție cu lista de redare',
    crossfadeHint: 'Lista de redare coboară la volumul de fundal al scenei când intră melodia, apoi revine când aceasta se estompează.',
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

export function RoundSoundControls({ value, oldReveal, onChange, disabled }: {
  value?: EventCueSettings | undefined; oldReveal?: RevealSound | undefined;
  onChange: (value: EventCueSettings) => void; disabled?: boolean;
}) {
  const t = useTexts(AUDIO_CONTROL_TEXTS);
  const seq = useTexts(SEQUENCE_TEXTS);
  const s = useTexts(SOUND_TEXTS);
  const id = useId();
  const [libraryCue, setLibraryCue] = useState<keyof EventCueSettings>();
  const filePicker = useRef<HTMLInputElement>(null);
  const pendingCue = useRef<keyof EventCueSettings>(undefined);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<'uploadCueFailed' | 'uploadCueUnsupported' | 'uploadCuePermission'>();
  const options = ['default', 'off', 'percussion', ...BUILTIN_SOUNDS] as const;
  const fields = [['tick', 'tick'], ['end', 'endSound'], ['reveal', 'revealSound'], ['winner', 'winner']] as const;
  const uploads = new Map(Object.values(value ?? {}).flatMap(sound => typeof sound === 'object' ? [[sound.id, sound] as const] : []));
  return <div className="round-sound-fields" role="group" aria-labelledby={id}>
    <h3 id={id}>{t('roundSounds')}</h3>
    <input ref={filePicker} type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.flac" hidden onChange={event => {
      const file = event.currentTarget.files?.[0];
      const cue = pendingCue.current;
      event.currentTarget.value = '';
      pendingCue.current = undefined;
      if (!cue || !file) return;
      setUploadError(undefined);
      setUploading(true);
      void uploadLibraryFile(file, 'audio').then(item => onChange({ ...value, [cue]: {
        kind: 'media', id: item.id, label: item.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 24).trim() || t('customCue'),
      } })).catch((error: unknown) => {
        const code = error instanceof Error ? error.message : '';
        setUploadError(code === 'FORBIDDEN' || code === 'UNAUTHORIZED' ? 'uploadCuePermission'
          : code === 'UNSUPPORTED_MEDIA' ? 'uploadCueUnsupported' : 'uploadCueFailed');
      }).finally(() => setUploading(false));
    }} />
    {fields.map(([cue, label]) => {
      const selected = value?.[cue] ?? (cue === 'reveal' && oldReveal && oldReveal !== 'soft' ? oldReveal : 'default');
      const selectId = `${id}-${cue}`;
      return <div className="round-sound-field" key={cue}>
        <label htmlFor={selectId}>{t(label)}</label>
        <div className="round-sound-choice">
          <div className="round-sound-picker">
            <select id={selectId} value={typeof selected === 'object' ? selected.id : selected} disabled={disabled || uploading} onChange={event => {
              const choice = event.currentTarget.value;
              if (choice === 'library') { setLibraryCue(cue); return; }
              if (choice === 'upload') {
                pendingCue.current = cue;
                filePicker.current?.click();
                return;
              }
              const next = options.find(option => option === choice) ?? uploads.get(choice);
              if (next) onChange({ ...value, [cue]: next });
            }}>
              <option value="default">{t(cue === 'reveal' ? 'soft' : 'standard')}</option>
              <option value="off">{t('off')}</option>
              <option value="percussion">{t('percussion')}</option>
              {BUILTIN_SOUNDS.map(sound => <option value={sound} key={sound}>{s(sound)}</option>)}
              {uploads.size > 0 && <optgroup label={t('customCue')}>
                {[...uploads.values()].map(sound => <option value={sound.id} key={sound.id}>{sound.label}</option>)}
              </optgroup>}
              <option value="library">{seq('library')}</option>
              <option value="upload">{t('uploadCue')}</option>
            </select>
            <FaIcon name="chevron-down" />
          </div>
          <button type="button" className="round-sound-preview" disabled={disabled || uploading || selected === 'off'}
            aria-label={t('previewSound', { sound: t(label) })} title={t('previewSound', { sound: t(label) })}
            onClick={() => playEventCue(cue, selected)}><FaIcon name="play" /></button>
        </div>
        {typeof selected === 'object' && <CueTrim key={selected.id} sound={selected} limit={cue === 'tick' ? 1 : 6}
          disabled={disabled} change={sound => onChange({ ...value, [cue]: sound })} />}
      </div>;
    })}
    {libraryCue && <CueLibrary close={() => setLibraryCue(undefined)} onPick={item => {
      onChange({ ...value, [libraryCue]: { kind: 'media', id: item.id, label: item.name.slice(0, 24).trim() } });
      setLibraryCue(undefined);
    }} />}
    {uploading && <p className="round-sound-hint" role="status">{t('uploadingCue')}</p>}
    {uploadError && <p className="round-sound-hint" role="alert">{t(uploadError)}</p>}
  </div>;
}
