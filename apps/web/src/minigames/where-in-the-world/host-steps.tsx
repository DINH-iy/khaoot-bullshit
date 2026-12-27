import { TAP_PLAYS, type GeoPlay, type GeoRevealAction, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const STEPS = [['1', 'stepPins'], ['2', 'stepAnswer'], ['3', 'stepClosest']] as const;

/** The map games where countries are tapped or something is drawn: their result comes at once. */
export const isTapPlay = (stage: Stage) => TAP_PLAYS.includes((stage.minigame?.settings as { play?: GeoPlay } | undefined)?.play ?? 'pin');
/** Whether the results play in three steps the host picks (the tap games show theirs at once). */
export const hasGeoSteps = (stage: Stage) => Boolean(stage.revealed && stage.geoReveal && stage.minigame?.game === 'where-in-the-world' && !stage.step && !isTapPlay(stage));
/** The step the host's big button shows next, or null when all three are done (Replay plays them all). */
export const nextGeoStep = (stage: Stage): '2' | '3' | null => !hasGeoSteps(stage) || stage.geoReveal!.through || stage.geoReveal!.step === 3 ? null : stage.geoReveal!.step === 1 ? '2' : '3';

/** The reveal's steps between the host's own controls (owner, 25 Dec 2026), and how to turn the map. */
export function GeoHostSteps({ stage, disabled, onAction }: { stage: Stage; disabled: boolean; onAction: (action: GeoRevealAction) => void }) {
  const g = useTexts('where-in-the-world'); const reveal = stage.geoReveal!; const now = reveal.through ? null : String(reveal.step);
  return <div className="hr-geo-steps" role="group" aria-label={g('revealSteps')}>
    {STEPS.map(([step, text]) => <button key={step} type="button" className="hr-button" aria-pressed={now === step} disabled={disabled} onClick={() => onAction(step)}><b aria-hidden="true">{step}</b>{g(text)}</button>)}
    <button type="button" className="hr-button" aria-pressed={now === null} disabled={disabled} onClick={() => onAction('replay')}><Icon name="rotate-ccw" size={15} />{g('replay')}</button>
    <span className="hr-geo-turn"><Icon name="hand" size={15} />{g('hostTurn')}</span>
  </div>;
}
