import type { RoomSnapshot } from '@party/contracts';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { sceneMoments, type SceneMoment } from '../scene-step.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

const NAME: Record<SceneMoment, TextKeyOf<'scene-step'>> = { title: 'stepTitle', first: 'stepFirst', explain: 'stepExplain', question: 'stepQuestion', reveal: 'stepReveal',
  right: 'stepRight', points: 'stepPoints', scores: 'stepScores', leader: 'stepLeader', customBefore: 'stepCustom', customAfter: 'stepCustom' };
const BEFORE: SceneMoment[] = ['title', 'first', 'customBefore', 'explain'];

/** The name of a moment of a scene (Title card, Question, Leader…). */
export function momentName(t: (key: TextKeyOf<'scene-step'>) => string, moment: SceneMoment) { return t(NAME[moment]); }

/**
 * The host's view of a scene with steps (board ST_parts, host; page 37, note 1): every step of the scene in order, with
 * what is done, what is on screen and what is still to come. Shown while a step or How it works is on screen.
 */
export function HostStepList({ stage, compact = false }: { stage: Stage; compact?: boolean }) {
  const t = useTexts('scene-step');
  const at = sceneMoments(stage); if (!at) return null;
  const now = at.moments.indexOf(at.now);
  return <ol className={`hr-steps${compact ? ' is-compact' : ''}`} aria-label={t('stepsLabel')}>
    {at.moments.map((moment, index) => <li key={moment} className={index === now ? 'is-now' : index < now ? 'is-done' : ''} aria-current={index === now ? 'step' : undefined}>
      <span className="hr-step-dot">{index < now ? <Icon name="check" size={12} /> : index === now ? <Icon name="map-pin" size={12} /> : null}</span>
      <span className="hr-step-name">{momentName(t, moment)}</span>
      <span className="hr-step-tag">{index === now ? t('onScreen') : moment === 'question' || moment === 'reveal' ? '' : t(BEFORE.includes(moment) ? 'tagBefore' : 'tagAfter')}</span>
    </li>)}
  </ol>;
}

/** Whether the scene has steps before or after its question (the roadmap shows then). */
export function hasSceneSteps(stage: Stage): boolean { const at = sceneMoments(stage); return Boolean(at && at.moments.some(moment => !['question', 'reveal'].includes(moment))); }

/** Whether the host is on one of the scene's steps (or How it works when it is one): the list and Skip steps show then. */
export function onSceneStep(stage: Stage | null | undefined): boolean {
  if (!stage) return false;
  const at = sceneMoments(stage);
  return Boolean(at && !['question', 'reveal'].includes(at.now));
}

/** The line under the host's tools on a step: what Next shows, or how many have read How it works. */
export function stepHint(stage: Stage, t: (key: TextKeyOf<'scene-step'>, values?: Record<string, string | number>) => string): string | null {
  const at = sceneMoments(stage); if (!at || ['question', 'reveal'].includes(at.now)) return null;
  if (at.now === 'explain' && stage.explain) return t('hintExplain', { ready: stage.explain.readyIds.length, count: stage.eligibleCount });
  const next = at.moments[at.moments.indexOf(at.now) + 1];
  return t('hintNext', { step: next && next !== 'reveal' ? momentName(t, next) : t('nextScene') });
}
