import { BUILTIN_SOUNDS, COUNTDOWN_SOUND_SECONDS, EVENT_CUE_MAX_SECONDS, type EventCueSettings, type MusicMix, type MusicTimingSchema, type RevealSoundSchema } from '@party/contracts';
import { useSoundSets } from '../mixer/library-folders.js';
import { useId, useRef, useState } from 'react';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { uploadLibraryFile } from '../presentation/library-upload.js';
import { CueLibrary } from './cue-library.js';
import { CueTrim } from './cue-trim.js';
import { playEventCue } from './sounds.js';

type RevealSound = typeof RevealSoundSchema.options[number];
type MusicTiming = ReturnType<typeof MusicTimingSchema.parse>;

export function MixLevels({ mix, playlist, ownSong, onChange }: {
  mix: MusicMix; playlist: boolean; ownSong: boolean; onChange: (mix: MusicMix) => void;
}) {
  const t = useTexts('audio-controls');
  return <div className="audio-mix-levels">
    {(['background', 'scene'] as const).map(key => (key === 'background' ? playlist : ownSong) &&
      <label key={key}>
        <span>{t(key === 'background' ? 'background' : 'sceneSong')} <span aria-hidden="true">{mix[key]}%</span></span>
        <input type="range" min={0} max={100} value={mix[key]} aria-valuetext={`${mix[key]}%`} onChange={event => onChange({ ...mix, [key]: event.currentTarget.valueAsNumber })} />
      </label>)}
  </div>;
}

export function MusicTimingFields({ timing, onChange }: { timing: MusicTiming; onChange: (timing: MusicTiming) => void }) {
  const t = useTexts('audio-controls');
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


export function RoundSoundControls({ value, oldReveal, onChange, disabled, variant, inherit }: {
  value?: EventCueSettings | undefined; oldReveal?: RevealSound | undefined;
  onChange: (value: EventCueSettings) => void; disabled?: boolean;
  /** `mixer`: the mixer's Sounds tab (board Mixer_phoneSounds): a drawing and a short name on each row. */
  variant?: 'mixer';
  /** A scene's own sounds: "Same as the game" first, and the game's choice is what plays for it. */
  inherit?: boolean;
}) {
  const t = useTexts('audio-controls');
  const mx = useTexts('mixer');
  const cueIcons = { open: 'party-popper', tick: 'timer', end: 'flag', reveal: 'eye', winner: 'trophy', scores: 'drum', finale: 'drum' } as const;
  const seq = useTexts('music-timeline');
  const s = useTexts('sounds');
  const id = useId();
  const folders = useSoundSets();
  const [libraryCue, setLibraryCue] = useState<keyof EventCueSettings>();
  const filePicker = useRef<HTMLInputElement>(null);
  const pendingCue = useRef<keyof EventCueSettings>(undefined);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<'uploadCueFailed' | 'uploadCueUnsupported' | 'uploadCuePermission'>();
  const options = ['default', 'off', 'percussion', ...BUILTIN_SOUNDS] as const;
  const fields = [['open', 'openSound'], ['tick', 'tick'], ['end', 'endSound'], ['reveal', 'revealSound'], ['scores', 'scoresSound'], ['finale', 'finaleSound'], ['winner', 'winner']] as const;
  const uploads = new Map(Object.values(value ?? {}).flatMap(sound => typeof sound === 'object' && sound.kind === 'media' ? [[sound.id, sound] as const] : []));
  const folderNames = [...new Set([...Object.keys(folders), ...Object.values(value ?? {}).flatMap(sound => typeof sound === 'object' && sound.kind === 'folder' ? [sound.folder] : [])])]
    .sort((a, b) => a.localeCompare(b));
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
      const selected = value?.[cue] ?? (!inherit && cue === 'reveal' && oldReveal && oldReveal !== 'soft' ? oldReveal : 'default');
      const selectId = `${id}-${cue}`;
      const shown = typeof selected === 'object' ? selected.kind === 'folder' ? `folder:${selected.folder}` : selected.id : selected;
      const limit = cue === 'tick' ? COUNTDOWN_SOUND_SECONDS : EVENT_CUE_MAX_SECONDS;
      return <div className="round-sound-field" key={cue}>
        <label htmlFor={selectId}>{variant === 'mixer' ? <><span className="round-sound-icon" aria-hidden="true"><Icon name={cueIcons[cue]} size={14} /></span>{mx(`cue.${cue}`)}</> : t(label)}</label>
        <div className="round-sound-choice">
          <div className="round-sound-picker">
            <select id={selectId} value={shown} disabled={disabled || uploading} onChange={event => {
              const choice = event.currentTarget.value;
              if (choice === 'library') { setLibraryCue(cue); return; }
              if (choice === 'upload') {
                pendingCue.current = cue;
                filePicker.current?.click();
                return;
              }
              if (choice.startsWith('folder:')) { onChange({ ...value, [cue]: { kind: 'folder', folder: choice.slice(7) } }); return; }
              const next = options.find(option => option === choice) ?? uploads.get(choice);
              if (next) onChange({ ...value, [cue]: next });
            }}>
              <option value="default">{inherit ? t('sameAsGame') : t(cue === 'reveal' ? 'soft' : cue === 'open' || cue === 'scores' || cue === 'finale' ? 'off' : 'standard')}</option>
              <option value="off">{t('off')}</option>
              <option value="percussion">{t('percussion')}</option>
              {BUILTIN_SOUNDS.map(sound => <option value={sound} key={sound}>{s(sound)}</option>)}
              {uploads.size > 0 && <optgroup label={t('customCue')}>
                {[...uploads.values()].map(sound => <option value={sound.id} key={sound.id}>{sound.label}</option>)}
              </optgroup>}
              {folderNames.length > 0 && <optgroup label={t('randomFromFolder')}>
                {folderNames.map(name => <option value={`folder:${name}`} key={name}>{t('folderChoice', { folder: name })}</option>)}
              </optgroup>}
              <option value="library">{seq('library')}</option>
              <option value="upload">{t('uploadCue')}</option>
            </select>
            <Icon name="chevron-down" />
          </div>
          <button type="button" className="round-sound-preview" disabled={disabled || uploading || selected === 'off' || (cue === 'open' && selected === 'default')}
            aria-label={t('previewSound', { sound: t(label) })} title={t('previewSound', { sound: t(label) })}
            onClick={() => playEventCue(cue, selected, folders)}><Icon name="play" /></button>
        </div>
        {typeof selected === 'object' && selected.kind === 'media' && <CueTrim key={selected.id} sound={selected} limit={limit}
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
