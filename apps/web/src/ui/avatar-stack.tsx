import type { CSSProperties } from 'react';
import type { PlayerLook } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { useTexts } from '../i18n/texts.js';
import { UI_TEXTS } from './components.text.js';
import { FACE_COLOURS, initial, stackFaces } from './faces.js';
import './components.css';

/**
 * Faces in a row: the first `max` (default 5), then “+N”. A person with a look shows it; otherwise a letter in
 * the stack's colours, in order (board UiFaces: orange, green, blue, pink, purple…). `total` counts people beyond the list given (a room of 124 can pass five). No upper limit.
 */
export function AvatarStack({ people, total = people.length, max = 5, size = 28, label }: {
  people: readonly { name: string; look?: PlayerLook | null }[]; total?: number; max?: number; size?: number; label?: string;
}) {
  const t = useTexts(UI_TEXTS);
  const { shown, more } = stackFaces(people, max, total);
  const style = { '--face': `${size}px`, '--overlap': `${Math.round(size * .28)}px` } as CSSProperties;
  return <span className="ui-faces" style={style} role="img" aria-label={label ?? t('people', { count: total })}>
    <span className="ui-faces-row" aria-hidden="true">
      {shown.map((person, index) => <span key={`${person.name}-${index}`} className="ui-face" style={person.look ? undefined : { background: FACE_COLOURS[index % FACE_COLOURS.length] }}>
        {person.look ? <Avatar look={person.look} size={size} /> : initial(person.name)}</span>)}
      {more > 0 && <span className="ui-face more">+{more}</span>}
    </span>
    {label && <span className="ui-faces-label" aria-hidden="true">{label}</span>}
  </span>;
}
