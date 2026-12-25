import { useId, useState, type Ref } from 'react';
import { DrawIdeaSchema, ideaKey } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { say } from './words.js';
import './idea-list.css';

const MAX_IDEAS = 200;
/**
 * A list of drawing ideas to type or paste (page 54, boards 24 and 28): in *Your words* in the room and in the editor.
 * Says whether there are enough for two teams; ready-made ones fill up unless that is switched off.
 */
export function IdeaList({ title, ideas, fill, choices, fillHint, onIdeas, onFill, inputRef, big = false }: { title: string; ideas: readonly string[]; fill: boolean; choices: number; fillHint: string;
  onIdeas: (ideas: string[]) => void; onFill: (on: boolean) => void; inputRef?: Ref<HTMLInputElement>; big?: boolean }) {
  const id = useId(); const [typed, setTyped] = useState(''); const [skipped, setSkipped] = useState(false);
  const add = (text: string) => {
    const known = new Set(ideas.map(ideaKey)); const next = [...ideas]; let bad = false;
    // A pasted list: one idea per line (a number or a dash in front goes).
    for (const line of text.split(/[\r\n;\t]+/).map(part => part.replace(/^\s*(?:\d+[.)]|[-–•*])\s+/, '').trim()).filter(Boolean)) {
      const idea = DrawIdeaSchema.safeParse(line); if (!idea.success) { bad = true; continue; }
      if (!known.has(ideaKey(idea.data)) && next.length < MAX_IDEAS) { known.add(ideaKey(idea.data)); next.push(idea.data); }
    }
    if (next.length !== ideas.length) onIdeas(next); setSkipped(bad); setTyped(bad && !/[\r\n;\t]/.test(text) ? text : '');
  };
  const teams = Math.floor(ideas.length / choices); const enough = teams >= 2;
  return <div role="group" className={`idea-list${big ? ' is-big' : ''}`} aria-labelledby={id}>
    <div className="idea-list-head"><h3 id={id}>{title}</h3>{(ideas.length > 0 || !fill) && <span className={enough ? 'is-ok' : fill ? '' : 'is-short'} role="status">{enough && <Icon name="check" size={12} />}
      {enough ? say('ideas.enough', { count: ideas.length, teams }) : fill ? say('ideas.fills', { count: ideas.length }) : say('ideas.need', { count: ideas.length, need: choices * 2 })}</span>}</div>
    <div className="idea-list-rows">
      {ideas.length > 0 && <ol>{ideas.map((idea, index) => <li key={ideaKey(idea)}><span aria-hidden="true">{index + 1}</span><b title={idea}>{idea}</b>
        <button type="button" aria-label={say('ideas.remove', { idea })} title={say('ideas.remove', { idea })} onClick={() => onIdeas(ideas.filter((_, at) => at !== index))}><Icon name="x" size={14} /></button></li>)}</ol>}
      <input ref={inputRef} type="text" value={typed} placeholder={say('ideas.type')} aria-label={say('ideas.type')} autoComplete="off" maxLength={400} aria-invalid={skipped || undefined}
        onChange={event => { setTyped(event.target.value); setSkipped(false); }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); add(typed); } }}
        onPaste={event => { const text = event.clipboardData.getData('text'); if (/[\r\n;\t]/.test(text.trim())) { event.preventDefault(); add(typed ? `${typed}\n${text}` : text); } }} onBlur={() => { if (typed.trim()) add(typed); }} />
      {skipped && <p role="alert">{say('ideas.skipped')}</p>}
    </div>
    <SwitchRow label={say('ideas.fill')} hint={fillHint} on={fill} onChange={onFill} />
  </div>;
}
