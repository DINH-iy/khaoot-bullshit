import { useState } from 'react';
import { BUILTIN_SOUNDS, DEFAULT_SOUNDBOARD, MAX_OWN_REACTIONS, MAX_SOUNDS, OwnReactionSchema, sceneMediaUrl, type OwnReaction, type Sound } from '@party/contracts';
import { Section } from '../controls/section.js';
import { Icon } from '../controls/icons.js';
import type { Definition } from '../model.js';
import { useTexts } from '../../i18n/texts.js';
import { MediaLibraryDialog } from '../scene/fields/media-field.js';
import { OwnReactionView } from '../../room-extras/reactions.js';
import { playSound } from '../../room-extras/sounds.js';
import { SOUND_TEXTS } from '../../room-extras/sounds.text.js';
import { PARTY_FIELDS_TEXTS } from './party-fields.text.js';
import { AudioPlayerButton } from '../../presentation/audio-player.js';

/**
 * Game settings → Reactions & sounds: the game's own reactions (`ownReactions`) and its soundboard (`soundboard`;
 * left out, the standard four built-in sounds). Both are stored only when set.
 */
export function PartyFields({ definition, onChange }: { definition: Definition; onChange: (next: Definition, group?: string) => void }) {
  const t = useTexts(PARTY_FIELDS_TEXTS); const s = useTexts(SOUND_TEXTS);
  const reactions = (definition['ownReactions'] as OwnReaction[] | undefined) ?? [];
  const sounds = (definition['soundboard'] as Sound[] | undefined) ?? DEFAULT_SOUNDBOARD;
  const [text, setText] = useState(''); const [picking, setPicking] = useState<'picture' | 'sound' | null>(null); const [adding, setAdding] = useState(false);
  const store = (key: 'ownReactions' | 'soundboard', value: unknown[] | undefined) => { const copy = { ...definition }; if (value) copy[key] = value; else delete copy[key]; onChange(copy, key); };
  const setReactions = (next: OwnReaction[]) => store('ownReactions', next.length ? next : undefined);
  const setSounds = (next: Sound[]) => store('soundboard', JSON.stringify(next) === JSON.stringify(DEFAULT_SOUNDBOARD) ? undefined : next);
  // Text without letters (😀, 🎉🔥) is an emoji; with letters a short text, shown as a sticker.
  const addText = () => { const value = text.trim(); const reaction = OwnReactionSchema.safeParse({ kind: /\p{L}/u.test(value) ? 'text' : 'emoji', text: value });
    if (reaction.success && reactions.length < MAX_OWN_REACTIONS) { setReactions([...reactions, reaction.data]); setText(''); } };
  const nameOf = (sound: Sound) => sound.kind === 'builtin' ? s(sound.name) : sound.label;
  const unused = BUILTIN_SOUNDS.filter(name => !sounds.some(sound => sound.kind === 'builtin' && sound.name === name));
  return <Section title={t('title')} memory="Reactions & sounds" summary={t('summary', { reactions: reactions.length, sounds: sounds.length })}>
    {/* Board DlgParty: the game's reactions as chips in one box with the field to add one and a button for a picture. */}
    <p className="party-head">{t('reactions')}</p>
    <div className="party-chipbox">
      {reactions.map((reaction, index) => { const name = reaction.kind === 'picture' ? t('picture', { number: index + 1 }) : reaction.text;
        return <span key={index} className="party-chip"><span className={`party-reaction own-${reaction.kind}`}><OwnReactionView reaction={reaction} /></span>
          <button type="button" className="party-chip-remove" aria-label={t('remove', { name })} title={t('remove', { name })} onClick={() => setReactions(reactions.filter((_, at) => at !== index))}><Icon name="x" size={12} /></button></span>; })}
      {reactions.length < MAX_OWN_REACTIONS && <>
        <input value={text} maxLength={16} aria-label={t('newReaction')} placeholder={t('enterToAdd')} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addText(); } }} />
        <button type="button" className="party-picture" onClick={() => setPicking('picture')}>{t('pictureShort')}</button></>}
    </div>
    <p className="hint">{reactions.length >= MAX_OWN_REACTIONS ? t('full', { count: MAX_OWN_REACTIONS }) : t('reactionsFoot')}</p>

    {/* The soundboard: a row per sound with its icon, where it comes from and how long, listen and remove; Add a sound under it. */}
    <p className="party-head">{t('sounds')}</p>
    <ol className="sound-rows">{sounds.map((sound, index) => <li key={`${index}-${nameOf(sound)}`}>
      <span className={`sound-icon ${sound.kind}`} aria-hidden="true"><Icon name={sound.kind === 'media' ? 'music' : 'volume-2'} size={16} /></span>
      <span className="sound-text"><strong>{nameOf(sound)}</strong><small>{t(sound.kind === 'media' ? 'fromLibrary' : 'builtIn')}</small></span>
      {sound.kind === 'media' ? <AudioPlayerButton url={sceneMediaUrl(sound.id)} trackName={nameOf(sound)} />
        : <button type="button" className="sound-play" aria-label={t('listen', { name: nameOf(sound) })} onClick={() => playSound(sound)}><Icon name="play" size={13} /></button>}
      <button type="button" className="sound-remove" aria-label={t('remove', { name: nameOf(sound) })} title={t('remove', { name: nameOf(sound) })} onClick={() => setSounds(sounds.filter((_, at) => at !== index))}><Icon name="trash-2" size={14} /></button>
    </li>)}
      {sounds.length < MAX_SOUNDS && <li className="sound-add-row"><button type="button" className="sound-add" aria-expanded={adding} onClick={() => setAdding(!adding)}><Icon name="plus" size={14} />{t('addSound')}</button></li>}
    </ol>
    {/* Board DlgSoundAdd: the built-in sounds not on the board yet, to listen to and add, and one from the library. */}
    {adding && sounds.length < MAX_SOUNDS && <ul className="sound-choices" aria-label={t('addSound')}>
      {unused.map(name => <li key={name}><span className="sound-icon builtin" aria-hidden="true"><Icon name="volume-2" size={16} /></span><span className="sound-text"><strong>{s(name)}</strong><small>{t('builtIn')}</small></span>
        <button type="button" className="sound-play" aria-label={t('listen', { name: s(name) })} onClick={() => playSound({ kind: 'builtin', name } as Sound)}><Icon name="play" size={13} /></button>
        <button type="button" className="small-button" onClick={() => { setSounds([...sounds, { kind: 'builtin', name } as Sound]); setAdding(false); }}>{t('add')}</button></li>)}
      <li><button type="button" className="small-button with-icon" onClick={() => { setPicking('sound'); setAdding(false); }}><Icon name="music" size={14} />{t('fromLibraryPick')}</button></li>
    </ul>}
    <p className="hint">{t('soundsFoot')}</p>
    {definition['soundboard'] !== undefined && <button type="button" className="small-button party-standard" onClick={() => setSounds(DEFAULT_SOUNDBOARD)}>{t('standard')}</button>}
    {picking && <MediaLibraryDialog current={undefined} only={picking === 'picture' ? 'image' : 'audio'} title={picking === 'picture' ? t('addPicture') : t('addSong')}
      onPick={item => { if (picking === 'picture') setReactions([...reactions, { kind: 'picture', id: item.id }]); else setSounds([...sounds, { kind: 'media', id: item.id, label: item.name.slice(0, 24).trim() || 'Sound' }]); setPicking(null); }}
      onClose={() => setPicking(null)} />}
  </Section>;
}
