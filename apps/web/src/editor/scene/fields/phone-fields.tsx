import { TEXT_DEFAULTS, type ScenePhone, type TextKey } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { Dropdown } from '../../../ui/dropdown.js';
import { ColorPicker } from '../../../ui/color-picker.js';
import { Icon } from '../../controls/icons.js';
import { isDrawScene, type Definition, type Stage } from '../../model.js';

/** The texts on a scene's phone buttons and notes that a scene can word its own way. */
export function phoneTextKeys(stage: Stage): TextKey[] {
  const input = (stage['input'] as { kind?: string } | undefined)?.kind;
  const keys: TextKey[] = stage.kind === 'vote' ? ['vote.submit', 'vote.saved']
    : stage.kind === 'challenge' ? ['wait.challenge']
    : stage.kind === 'collect' ? [isDrawScene(stage) || input === 'drawing' ? 'drawing.submit' : 'answer.submit', 'answer.saved']
    : [];
  return stage['explain'] ? [...keys, 'explain.ok'] : keys;
}

/** Scenes whose phones show a title the scene can replace. */
export const hasPhoneFields = (stage: Stage | undefined) => Boolean(stage && ['info', 'collect', 'challenge', 'vote'].includes(stage.kind));

/**
 * What this scene's phones show (owner, 14 Dec 2026): their own title in place of the question, a line of text under it,
 * whether a quiz or poll question shows on the phones, the size and colour of that title and text, and the scene's own
 * button texts (its look's texts, so the Look & feel texts list shows them too).
 */
export function PhoneFields({ definition, stage, edit, readOnly }: { definition: Definition; stage: Stage; readOnly: boolean;
  edit: (update: (stage: Stage) => Stage, field: string) => void }) {
  const p = useTexts('scene-phone');
  const phone = (stage['phone'] ?? {}) as ScenePhone;
  const set = (patch: Partial<ScenePhone>, field: string) => edit(current => {
    const next = { ...(current['phone'] as ScenePhone | undefined), ...patch } as Record<string, unknown>;
    for (const key of Object.keys(next)) if (next[key] === undefined || next[key] === '') delete next[key];
    const { phone: _phone, ...rest } = current;
    return Object.keys(next).length ? { ...rest, phone: next } : rest as Stage;
  }, `phone-${field}`);
  const choice = stage.kind === 'collect' && (stage['input'] as { kind?: string } | undefined)?.kind === 'choice';
  const gameTexts = ((definition['presentation'] as { texts?: Record<string, string> } | undefined)?.texts) ?? {};
  const ownTexts = ((stage['presentation'] as { texts?: Record<string, string> } | undefined)?.texts) ?? {};
  const setText = (key: TextKey, value: string) => edit(current => {
    const presentation = { ...(current['presentation'] as Record<string, unknown> | undefined) };
    const texts = { ...(presentation['texts'] as Record<string, string> | undefined) };
    if (value.trim()) texts[key] = value; else delete texts[key];
    if (Object.keys(texts).length) presentation['texts'] = texts; else delete presentation['texts'];
    const { presentation: _presentation, ...rest } = current;
    return Object.keys(presentation).length ? { ...rest, presentation } : rest as Stage;
  }, `phone-text-${key}`);
  const fallback = String((stage.kind === 'info' ? stage.title : stage.prompt) ?? '');
  const keys = phoneTextKeys(stage);
  return <div className="scene-phone-fields">
    <p className="hint">{p('hint')}</p>
    <label>{p('title')}<input value={phone.title ?? ''} maxLength={200} placeholder={fallback} disabled={readOnly} onChange={event => set({ title: event.currentTarget.value }, 'title')} /></label>
    <label>{p('text')}<textarea rows={2} value={phone.text ?? ''} maxLength={500} placeholder={p('textPlaceholder')} disabled={readOnly} onChange={event => set({ text: event.currentTarget.value }, 'text')} /></label>
    {choice && <label className="ed-inline">{p('question')}<Dropdown value={phone.question === undefined ? '' : phone.question ? 'show' : 'hide'} disabled={readOnly}
      onChange={value => set({ question: value === '' ? undefined : value === 'show' }, 'question')}
      options={[{ value: '', label: p(definition['phoneQuestion'] === true ? 'questionGameShown' : 'questionGameHidden'), sub: p('questionGameHint') },
        { value: 'show', label: p('questionShow'), sub: p('questionShowHint') }, { value: 'hide', label: p('questionHide'), sub: p('questionHideHint') }]} /></label>}
    {choice && phone.title && <p className="hint">{p('questionTitleHint')}</p>}
    <label className="scene-phone-size">{p('size')}<span><input type="range" min={50} max={250} step={5} value={phone.scale ?? 100} disabled={readOnly}
      onChange={event => { const value = Number(event.currentTarget.value); set({ scale: value === 100 ? undefined : value }, 'size'); }} /><output>{phone.scale ?? 100}%</output></span></label>
    <div className="scene-phone-color">
      <ColorPicker opaque label={p('color')} value={phone.color ?? '#ffffff'} onChange={color => set({ color }, 'color')}><span>{p(phone.color ? 'color' : 'colorLook')}</span></ColorPicker>
      {phone.color && !readOnly && <button type="button" className="icon-button ui-press" aria-label={p('colorReset')} title={p('colorReset')} onClick={() => set({ color: undefined }, 'color')}><Icon name="rotate-ccw" size={14} /></button>}
    </div>
    {keys.length > 0 && <fieldset className="scene-phone-buttons"><legend>{p('buttons')}</legend>
      {keys.map(key => <label key={key}>{p(`key_${key.replace('.', '_')}` as Parameters<typeof p>[0])}
        <input value={ownTexts[key] ?? ''} maxLength={120} placeholder={gameTexts[key] ?? TEXT_DEFAULTS[key]} disabled={readOnly} onChange={event => setText(key, event.currentTarget.value)} /></label>)}
    </fieldset>}
  </div>;
}
