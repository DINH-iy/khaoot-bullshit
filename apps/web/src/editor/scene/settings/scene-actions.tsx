import { useTexts } from '../../../i18n/texts.js';
import { Icon, type IconName } from '../../controls/icons.js';

export type SceneAction = 'steps' | 'start' | 'duplicate' | 'save' | 'replace' | 'delete';
const ACTIONS: readonly (readonly [SceneAction, IconName])[] = [['steps', 'footprints'], ['start', 'flag'], ['duplicate', 'copy'], ['save', 'save'], ['replace', 'refresh-cw'], ['delete', 'trash-2']];
/** The one row of icons at the end of More (board GS_board). Its name stands above an icon that is pointed at or reached with the keyboard; on a phone the names are always there. */
export function SceneActions({ run, disabled }: { run: Partial<Record<SceneAction, () => void>>; disabled?: Partial<Record<SceneAction, boolean>> | undefined }) {
  const t = useTexts('scene-calm');
  return <div className="calm-actions" role="group" aria-label={t('sceneActions')}>{ACTIONS.filter(([key]) => run[key]).map(([key, icon]) =>
    <button key={key} type="button" className={`calm-action ui-press${key === 'delete' ? ' is-danger' : ''}`} aria-label={t(`action_${key}`)} disabled={disabled?.[key]} onClick={run[key]}><Icon name={icon} size={20} /><span className="calm-action-name" aria-hidden="true">{t(`action_${key}`)}</span></button>)}</div>;
}
