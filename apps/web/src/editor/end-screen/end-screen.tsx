import { useState } from 'react';
import { useTexts } from '../../i18n/texts.js';
import { STAT_ICON } from '../../room-extras/show-extras.js';
import { PhoneDevicePicker } from '../../ui/phone-devices.js';
import { Icon } from '../controls/icons.js';
import type { Definition } from '../model.js';
import { awardName } from './awards.js';
import { endScreenEdits, type Change } from './edits.js';
import { EndScreenPanel } from './panel.js';
import { EndScreenPreview } from './preview.js';
import './end-screen.css';

/**
 * The end screen opened in the Scene editor like a scene (owner, 31 Dec 2026): what the room sees in the middle, with the
 * awards on the line under it to look at one by one, and all its settings on the right. It is not a scene of the game: it is always
 * last and cannot be removed.
 */
export function EndScreenEditor({ definition, onChange, readOnly, problems, onSounds }: { definition: Definition; onChange: Change; readOnly: boolean; problems: readonly string[]; onSounds: () => void }) {
  const e = useTexts('end-screen'); const fields = useTexts('editor-fields'); const labels = useTexts('scene-presentation');
  const [device, setDevice] = useState<'sharedScreen' | 'phone'>('sharedScreen'); const [chosen, setChosen] = useState(0);
  const edits = endScreenEdits(definition, onChange); const at = Math.max(0, Math.min(chosen, edits.awards.length - 1));
  return <>
    <section className="scene-stage end-stage" aria-label={fields('preview')}>
      <div className="scene-canvas-tools"><div className="segmented" role="group" aria-label={labels('devices')}>
        {(['sharedScreen', 'phone'] as const).map(entry => <button key={entry} type="button" aria-pressed={device === entry} onClick={() => setDevice(entry)}><Icon name={entry === 'phone' ? 'smartphone' : 'monitor'} size={15} />{fields(entry)}</button>)}</div>
        {device === 'phone' && <PhoneDevicePicker className="canvas-device-picker" label={fields('phoneModel')} />}</div>
      <EndScreenPreview definition={definition} edits={edits} at={at} device={device} readOnly={readOnly} />
      {device === 'sharedScreen' && edits.awards.length > 1 && <div className="end-awards" role="group" aria-label={e('awardShown')}>{edits.awards.map((award, index) =>
        <button key={index} type="button" className="ui-press" aria-pressed={index === at} onClick={() => setChosen(index)}><Icon name={STAT_ICON[award.rule] ?? 'trophy'} size={15} /><span>{awardName(award)}</span></button>)}</div>}
    </section>
    <aside className="scene-props" aria-labelledby="scene-props-heading"><EndScreenPanel definition={definition} edits={edits} readOnly={readOnly} problems={problems} onSounds={onSounds} /></aside>
  </>;
}
