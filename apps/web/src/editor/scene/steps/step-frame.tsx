import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTexts } from '../../../i18n/texts.js';
import type { IconName } from '../../../presentation/icons.js';
import { Icon } from '../../controls/icons.js';
import { SceneScreenFields } from '../fields/screen-fields.js';
import { screenLook } from '../scene-screens.js';
import type { Stage } from '../../model.js';
import '../settings/calm.css';

/**
 * The panel of a stop on the line under the scene, in the same calm shape as the scene's own (canvas page 73): its icon and
 * name, its settings, and a line that opens the look its side of the scene shares.
 */
export function StepFrame({ icon, name, stage, screen, edit, readOnly, extraLook, children, foot }: {
  icon: IconName; name: string; stage: Stage; /** Whose look it uses: the steps before share the intro's, the result and the steps after the results'. */ screen: 'intro' | 'results';
  edit: (update: (stage: Stage) => Stage, field: string) => void; readOnly: boolean; /** More that belongs to that look. */ extraLook?: ReactNode; children?: ReactNode; foot?: ReactNode;
}) {
  const t = useTexts('scene-steps'); const calm = useTexts('scene-calm'); const [looking, setLooking] = useState(false); const panel = useRef<HTMLDivElement>(null); const was = useRef(looking);
  useEffect(() => { if (was.current === looking) return; was.current = looking; panel.current?.querySelector<HTMLElement>(looking ? '.calm-back' : '[data-setting=look]')?.focus({ preventScroll: looking }); }, [looking]);
  const keys = (event: KeyboardEvent) => { if (event.key !== 'Escape' || event.defaultPrevented || !looking || (event.target as HTMLElement).closest('dialog, [role=dialog], [role=listbox]')) return; event.preventDefault(); event.stopPropagation(); setLooking(false); };
  const own = Boolean(screenLook(stage, screen)); const lookName = t(screen === 'intro' ? 'introLookRow' : 'resultsLookRow');
  return <div ref={panel} className="calm calm-panel step-panel" onKeyDown={keys} data-screen={looking ? 'setting' : 'scene'}>
    {looking ? <header className="calm-head is-page"><button type="button" className="calm-back ui-press" aria-label={calm('back')} title={calm('back')} onClick={() => setLooking(false)}><Icon name="chevron-left" size={18} /></button><h2 id="scene-props-heading">{lookName}</h2></header>
      : <header className="calm-head"><span className="calm-kind" aria-hidden="true"><Icon name={icon} size={19} /></span><h2 id="scene-props-heading">{name}</h2></header>}
    <div key={String(looking)} className="calm-screen">{looking ? <><p className="calm-note">{t(screen === 'intro' ? 'introLookHint' : 'resultsLookHint')}</p><SceneScreenFields stage={stage} screen={screen} readOnly={readOnly} edit={edit} />{extraLook}</>
      : <>{children}<div className="calm-list"><button type="button" className="calm-line ui-press" data-setting="look" onClick={() => setLooking(true)}><Icon name="palette" size={18} /><span className="calm-line-name">{lookName}</span><span className="calm-line-value">{t(own ? 'lookOwn' : 'lookScene')}</span><Icon name="chevron-right" size={15} /></button></div>
        {foot}</>}</div>
  </div>;
}

/** Add text and Add a picture: they land in the middle of the screen shown, to move on the canvas. */
export function OwnBoxes({ addText, addPicture, titled = true }: { addText?: (() => void) | undefined; addPicture?: (() => void) | undefined; titled?: boolean }) {
  const t = useTexts('scene-steps');
  return <div className="calm-field" role="group" aria-label={t('ownBoxes')}>{titled && <b className="calm-label" aria-hidden="true">{t('ownBoxes')}</b>}<div className="calm-picture-tools">
    <button type="button" className="ui-press" disabled={!addText} onClick={addText}><Icon name="type" size={16} />{t('addText')}</button>
    <button type="button" className="ui-press" disabled={!addPicture} onClick={addPicture}><Icon name="image" size={16} />{t('addPicture')}</button></div></div>;
}
