import { BUILTIN_SOUNDS, COUNTDOWN_SOUND_SECONDS, EVENT_CUE_MAX_SECONDS, type EventCueSettings, type MusicMix, type MusicTimingSchema, type RevealSoundSchema } from '@party/contracts';
import { useSoundSets } from '../mixer/library-folders.js';
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { useTexts } from '../i18n/texts.js';
import { Dropdown } from '../ui/dropdown.js';
import { Icon } from '../presentation/icons.js';
import { uploadLibraryFile } from '../presentation/library-upload.js';
import { CueLibrary } from './cue-library.js';
import { CueTrim } from './cue-trim.js';
import { previewWheelClick, wheelDefaults, wheelLanded } from './wheel-clicks.js';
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
      <Dropdown value={timing.start} onChange={value => {
        const start = value as MusicTiming['start'];
        onChange({ start, end: start === 'reveal' ? 'next' : timing.end });
      }} options={(['scene', 'question', 'reveal'] as const).map(value => ({ value, label: t(value), sub: t(`${value}Hint`) }))} />
    </label>
    <label>{t('end')}
      <Dropdown value={timing.end} onChange={value => onChange({ ...timing, end: value as MusicTiming['end'] })}
        options={(timing.start === 'reveal' ? ['next'] as const : ['closed', 'reveal', 'next'] as const).map(value => ({ value, label: t(value), sub: t(`${value === 'reveal' ? 'revealEnd' : value}Hint`) }))} />
    </label>
  </>;
}


export function RoundSoundControls({ value, oldReveal, onChange, disabled, variant, inherit, wheelsOnly }: {
  value?: EventCueSettings | undefined; oldReveal?: RevealSound | undefined;
  onChange: (value: EventCueSettings) => void; disabled?: boolean;
  /** `mixer`: the mixer's Sounds tab (board Mixer_phoneSounds): a drawing and a short name on each row. */
  variant?: 'mixer'; wheelsOnly?: boolean;
  /** A scene's own sounds: "Same as the game" first, and the game's choice is what plays for it. */
  inherit?: boolean;
}) {
  const t = useTexts('audio-controls');
  const mx = useTexts('mixer');
  // The mixer's Sounds tab and the Music & sounds page (board MU_mixer, owner 15 Dec 2026): each moment is one line naming its
  // sound, with Change (the list) and ▶. A scene's own sounds say “Same as the game · …” where they follow the game.
  const gameCues = useContext(GameCuesContext); const compact = variant === 'mixer';
  const [changing, setChanging] = useState<keyof EventCueSettings>();
  const cueIcons = { open: 'party-popper', tick: 'timer', end: 'flag', reveal: 'eye', winner: 'trophy', scores: 'drum', finale: 'drum', wheelClick: 'ferris-wheel', wheelWin: 'trophy' } as const;
  const seq = useTexts('music-timeline');
  const s = useTexts('sounds');
  const media = useTexts('editor-media');
  const id = useId();
  const folders = useSoundSets();
  const [libraryCue, setLibraryCue] = useState<keyof EventCueSettings>();
  const filePicker = useRef<HTMLInputElement>(null);
  const pendingCue = useRef<keyof EventCueSettings>(undefined);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<'uploadCueFailed' | 'uploadCueUnsupported' | 'uploadCuePermission'>();
  const options = ['default', 'off', 'percussion', ...BUILTIN_SOUNDS] as const;
  const wheelFields = [['wheelClick', 'wheelClick'], ['wheelWin', 'wheelWin']] as const;
  const fields = wheelsOnly ? wheelFields : [['open', 'openSound'], ['tick', 'tick'], ['end', 'endSound'], ['reveal', 'revealSound'], ['scores', 'scoresSound'], ['finale', 'finaleSound'], ['winner', 'winner'], ...(!inherit ? wheelFields : [])] as const;
  function preview(cue: keyof EventCueSettings, choice: Choice) {
    if (cue === 'wheelClick') previewWheelClick(choice, folders);
    else if (cue === 'wheelWin') wheelLanded(choice, folders);
    else playEventCue(cue, choice, folders);
  }
  const uploads = new Map(Object.values(value ?? {}).flatMap(sound => typeof sound === 'object' && sound.kind === 'media' ? [[sound.id, sound] as const] : []));
  const folderNames = [...new Set([...Object.keys(folders), ...Object.values(value ?? {}).flatMap(sound => typeof sound === 'object' && sound.kind === 'folder' ? [sound.folder] : [])])]
    .sort((a, b) => a.localeCompare(b));
  const described = (cue: keyof EventCueSettings, choice: EventCueSettings[keyof EventCueSettings]) => choice === undefined || choice === 'default'
    ? t(cue === 'reveal' ? 'soft' : cue === 'open' || cue === 'scores' || cue === 'finale' ? 'off' : 'standard')
    : choice === 'off' ? t('off') : choice === 'percussion' ? t('percussion') : typeof choice === 'string' ? s(choice)
    : choice.kind === 'folder' ? t('folderChoice', { folder: choice.folder }) : `${choice.label}${choice.length ? ` · ${choice.length.toFixed(1)} s` : ''}`;
  const silentByDefault = (cue: keyof EventCueSettings) => cue === 'open' || cue === 'scores' || cue === 'finale';
  const own = fields.filter(([cue]) => value?.[cue] !== undefined && value[cue] !== 'default').length;
  /** A choice from the list or the menu: a value of the select (`library`, `upload`, `folder:…`, a sound or an upload's id). */
  const pick = (cue: keyof EventCueSettings, choice: string) => {
    setChanging(undefined);
    if (choice === 'library') { setLibraryCue(cue); return; }
    if (choice === 'upload') { pendingCue.current = cue; filePicker.current?.click(); return; }
    if (choice.startsWith('folder:')) { onChange({ ...value, [cue]: { kind: 'folder', folder: choice.slice(7) } }); return; }
    const next = options.find(option => option === choice) ?? uploads.get(choice);
    if (next) onChange({ ...value, [cue]: next });
  };
  return <div className={`round-sound-fields${compact ? ' is-compact' : ''}`} role="group" aria-labelledby={id}>
    {compact && inherit ? <div className="round-sound-head"><h3 id={id}>{t('sceneSounds')}</h3><span>{own ? t('ownCount', { count: own }) : t('allSame')}</span></div>
      : <h3 id={id}>{t(wheelsOnly ? 'wheelSounds' : 'roundSounds')}</h3>}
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
      const wheel = cue === 'wheelClick' || cue === 'wheelWin';
      const selected = wheel && (!value?.[cue] || value[cue] === 'default') ? wheelDefaults[cue] : value?.[cue] ?? (!inherit && cue === 'reveal' && oldReveal && oldReveal !== 'soft' ? oldReveal : 'default');
      const selectId = `${id}-${cue}`;
      const shown = typeof selected === 'object' ? selected.kind === 'folder' ? `folder:${selected.folder}` : selected.id : selected;
      const limit = cue === 'wheelClick' ? .1 : cue === 'tick' ? COUNTDOWN_SOUND_SECONDS : EVENT_CUE_MAX_SECONDS;
      return <div className="round-sound-field" key={cue}>
        <label htmlFor={compact ? undefined : selectId}>{variant === 'mixer' ? <><span className="round-sound-icon" aria-hidden="true"><Icon name={cueIcons[cue]} size={14} /></span>{mx(`cue.${cue}`)}</> : t(label)}</label>
        {compact && !uploading ? (() => {
          // What plays: the scene's own choice, or (Same as the game) the game's.
          const follows = inherit && shown === 'default'; const plays = follows ? gameCues?.[cue] ?? 'default' : selected;
          return <div className="round-sound-choice">
            <span className="round-sound-same" title={follows ? t('sameAsGameIs', { sound: described(cue, plays) }) : described(cue, plays)}>{follows ? t('sameAsGameIs', { sound: described(cue, plays) }) : described(cue, plays)}</span>
            <span className="round-sound-menu-anchor"><button type="button" className="round-sound-change" disabled={disabled} aria-haspopup="menu" aria-expanded={changing === cue}
              aria-label={`${t('change')} · ${mx(`cue.${cue}`)}`} onClick={() => setChanging(changing === cue ? undefined : cue)}>{t('change')}</button>
              {/* The real menu (owner, 15 Dec 2026), not the browser's list: each choice with its own ▶, then the library and an upload. */}
              {changing === cue && <SoundMenu shown={shown} close={() => setChanging(undefined)} choose={choice => pick(cue, choice)} listen={choice => preview(cue, choice)}
                groups={[
                  { items: [...(wheel ? [] : [{ value: 'default', label: inherit ? t('sameAsGame') : t(cue === 'reveal' ? 'soft' : silentByDefault(cue) ? 'off' : 'standard'), play: inherit ? gameCues?.[cue] ?? 'default' : 'default' } as const]),
                    { value: 'off', label: t('off') }, { value: 'percussion', label: t('percussion'), play: 'percussion' },
                    ...BUILTIN_SOUNDS.map(sound => ({ value: sound, label: s(sound), play: sound }))] },
                  ...(uploads.size ? [{ label: t('customCue'), items: [...uploads.values()].map(sound => ({ value: sound.id, label: sound.label, play: sound })) }] : []),
                  ...(folderNames.length ? [{ label: t('randomFromFolder'), items: folderNames.map(name => ({ value: `folder:${name}`, label: t('folderChoice', { folder: name }), play: { kind: 'folder' as const, folder: name } })) }] : []),
                ]} more={[{ value: 'library', label: seq('library'), icon: 'image' }, { value: 'upload', label: t('uploadCue'), icon: 'upload' }]} />}</span>
            <button type="button" className="round-sound-preview" disabled={disabled || plays === 'off' || (silentByDefault(cue) && plays === 'default')}
              aria-label={t('previewSound', { sound: t(label) })} title={t('previewSound', { sound: t(label) })}
              onClick={() => preview(cue, plays)}><Icon name="play" /></button>
          </div>; })() : <div className="round-sound-choice">
          <div className="round-sound-picker">
            {/* The app's own list (page 55, “in groups”): each sound with ▶ to listen first, the uploads and folders in their groups, the library and Upload a sound last. */}
            <Dropdown id={selectId} icon="volume-2" search={false} value={shown} disabled={disabled || uploading} onChange={choice => pick(cue, choice)}
              options={[
                ...(wheel ? [] : [{ value: 'default', label: inherit ? t('sameAsGame') : t(cue === 'reveal' ? 'soft' : silentByDefault(cue) ? 'off' : 'standard'), play: 'default' as Choice }]),
                { value: 'off', label: t('off') }, { value: 'percussion', label: t('percussion'), play: 'percussion' as Choice },
                ...BUILTIN_SOUNDS.map(sound => ({ value: sound, label: s(sound), play: sound as Choice })),
                ...[...uploads.values()].map(sound => ({ value: sound.id, label: sound.label, group: t('customCue'), play: sound as Choice })),
                ...folderNames.map(name => ({ value: `folder:${name}`, label: t('folderChoice', { folder: name }), group: t('randomFromFolder'), icon: 'folder' as const, play: { kind: 'folder' as const, folder: name } as Choice })),
                { value: 'library', label: seq('library'), icon: 'image' as const },
              ].map(({ play, ...option }) => play === undefined ? option : { ...option, action: { icon: 'play' as const, label: t('previewSound', { sound: option.label }), run: () => preview(cue, play) } })}
              footer={{ label: t('uploadCue'), icon: 'upload', run: () => pick(cue, 'upload') }} />
          </div>
          <button type="button" className="round-sound-preview" disabled={disabled || uploading || selected === 'off' || (cue === 'open' && selected === 'default')}
            aria-label={t('previewSound', { sound: t(label) })} title={t('previewSound', { sound: t(label) })}
            onClick={() => preview(cue, selected)}><Icon name="play" /></button>
        </div>}
        {typeof selected === 'object' && selected.kind === 'media' && <CueTrim key={selected.id} sound={selected} limit={limit}
          disabled={disabled} change={sound => onChange({ ...value, [cue]: sound })} />}
      </div>;
    })}
    {libraryCue && <CueLibrary title={media('pickSoundTitle')} close={() => setLibraryCue(undefined)} onPick={item => {
      onChange({ ...value, [libraryCue]: { kind: 'media', id: item.id, label: item.name.slice(0, 24).trim() } });
      setLibraryCue(undefined);
    }} />}
    {uploading && <p className="round-sound-hint" role="status">{t('uploadingCue')}</p>}
    {uploadError && <p className="round-sound-hint" role="alert">{t(uploadError)}</p>}
  </div>;
}
/** The game's moment sounds, for a scene's own (the mixer's Sounds tab): what “Same as the game” plays. */
export const GameCuesContext = createContext<EventCueSettings | undefined>(undefined);

type Choice = EventCueSettings[keyof EventCueSettings];
/** The moment sound menu under Change: groups of choices, each with ▶ to listen first; Escape or a click outside closes it. */
function SoundMenu({ groups, more, shown, choose, listen, close }: {
  groups: { label?: string; items: { value: string; label: string; play?: Choice }[] }[]; more: { value: string; label: string; icon: 'image' | 'upload' }[];
  shown: string; choose: (value: string) => void; listen: (choice: Choice) => void; close: () => void;
}) {
  const t = useTexts('audio-controls');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[aria-checked="true"], [role="menuitemradio"]')?.focus();
    const outside = (event: PointerEvent) => { if (!box.current?.parentElement?.contains(event.target as Node)) close(); };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [close]);
  return <div ref={box} className="round-sound-menu" role="menu" onKeyDown={event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...(box.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]; const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  }}>
    {groups.map((group, index) => <div key={group.label ?? index} role="group" aria-label={group.label}>
      {group.label && <p className="round-sound-menu-head">{group.label}</p>}
      {group.items.map(item => <div key={item.value} className="round-sound-menu-row">
        <button type="button" role="menuitemradio" aria-checked={shown === item.value} onClick={() => choose(item.value)}>
          <span className="round-sound-menu-check" aria-hidden="true">{shown === item.value && <Icon name="check" size={14} />}</span><span className="round-sound-menu-name">{item.label}</span></button>
        {item.play !== undefined && <button type="button" className="round-sound-menu-play" tabIndex={-1} aria-label={t('previewSound', { sound: item.label })} title={t('previewSound', { sound: item.label })}
          onClick={() => listen(item.play!)}><Icon name="play" size={12} /></button>}
      </div>)}
    </div>)}
    <div className="round-sound-menu-more">{more.map(item => <button key={item.value} type="button" role="menuitem" onClick={() => choose(item.value)}>
      <Icon name={item.icon} size={14} />{item.label}</button>)}</div>
  </div>;
}
