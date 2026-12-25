import type { RoomSnapshot } from '@party/contracts';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { gameName } from '../../presentation/game-names.js';
import { Icon } from '../../presentation/icons.js';
import { momentOf, sceneMoments, type SceneMoment } from '../scene-step.js';
import { p as playText, teamStepOf } from '../team-parts.js';
import { readingNow } from './round/reading.js';
import { teamsSetUp } from './primary-step.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

const NAME: Record<Exclude<SceneMoment, 'territory'>, TextKeyOf<'scene-step'>> = { title: 'stepTitle', first: 'stepFirst', explain: 'stepExplain', question: 'stepQuestion', reveal: 'stepReveal',
  right: 'stepRight', points: 'stepPoints', scores: 'stepScores', leader: 'stepLeader', customBefore: 'stepCustom', customAfter: 'stepCustom' };
const BEFORE: SceneMoment[] = ['title', 'first', 'customBefore', 'explain'];

/** The name of a moment of a scene (Title card, Question, Leader…). */
export function momentName(t: (key: TextKeyOf<'scene-step'>) => string, moment: SceneMoment) { return moment === 'territory' ? gameName('territory') : t(NAME[moment]); }

/** The scene's moments, with How it works on screen while a game's Ready moment runs (the maker did not make that one a step). */
function withReading(stage: Stage) {
  const at = sceneMoments(stage); if (!at || !stage.explain?.auto || !readingNow(stage)) return at;
  const known = at.moments.indexOf('explain'); const nowAt = known >= 0 ? known : at.moments.indexOf('question');
  return { moments: known >= 0 ? at.moments : at.moments.toSpliced(nowAt, 0, 'explain' as const), now: 'explain' as const, nowAt };
}

/**
 * The host's view of a scene with steps (board ST_parts, host; page 37, note 1): every step of the scene in order, with
 * what is done, what is on screen and what is still to come. Shown while a step or How it works is on screen.
 */
export function HostStepList({ stage, compact = false, roomy = false }: { stage: Stage; compact?: boolean; /** The taller line while the players read (board IntroHost). */ roomy?: boolean }) {
  const t = useTexts('scene-step');
  if (stage.kind === 'teams' && stage.teams) return <TeamStepList stage={stage} teams={stage.teams} compact={compact} />;
  const at = withReading(stage); if (!at) return null;
  const now = at.nowAt; const plays = stage.kind === 'minigame' || stage.kind === 'duel';
  return <ol className={`hr-steps${compact ? ' is-compact' : ''}${roomy ? ' is-roomy' : ''}`} aria-label={t('stepsLabel')}>
    {at.moments.map((moment, index) => <li key={`${moment}:${index}`} className={index === now ? 'is-now' : index < now ? 'is-done' : ''} aria-current={index === now ? 'step' : undefined}>
      <span className="hr-step-dot">{index < now ? <Icon name="check" size={12} /> : index === now ? <Icon name="map-pin" size={12} /> : null}</span>
      <span className="hr-step-name">{moment === 'question' && plays ? t('stepPlay') : momentName(t, moment)}</span>
      <span className="hr-step-tag">{index === now ? t('onScreen') : moment === 'question' || moment === 'reveal' ? '' : t(BEFORE.includes(moment) ? 'tagBefore' : 'tagAfter')}</span>
    </li>)}
  </ol>;
}

/**
 * Pick teams for the host (owner, 16 Dec 2026: the same roadmap as every scene with steps): its own steps before, then
 * Make teams › Set up › Final teams (Set up struck through when the scene has nothing to set up), then its steps after.
 */
function TeamStepList({ stage, teams, compact }: { stage: Stage; teams: NonNullable<Stage['teams']>; compact: boolean }) {
  const t = useTexts('scene-step');
  const before = (stage.sceneSteps?.before ?? []).filter(name => name !== 'explain').map(name => momentName(t, momentOf('before', name)));
  const after = (stage.sceneSteps?.after ?? []).map(name => momentName(t, momentOf('after', name)));
  const skipsSetUp = teams.forming && !teams.naming && !teamsSetUp(teams);
  const rows = [...before.map(name => ({ name, tag: t('tagBefore'), skipped: false })),
    ...(['teamsStep1', 'teamsStep2', 'teamsStep3'] as const).map((key, index) => ({ name: playText(key), tag: '', skipped: index === 1 && skipsSetUp })),
    ...after.map(name => ({ name, tag: t('tagAfter'), skipped: false }))];
  const step = stage.step;
  const now = step ? (step.side === 'before' ? (step.index ?? 0) : before.length + 3 + (step.index ?? 0)) : before.length + ['make', 'setup', 'final'].indexOf(teamStepOf(teams));
  return <ol className={`hr-steps${compact ? ' is-compact' : ''}`} aria-label={t('stepsLabel')}>
    {rows.map((row, index) => <li key={`${row.name}:${index}`} className={`${index === now ? 'is-now' : index < now ? 'is-done' : ''}${row.skipped ? ' is-skipped' : ''}`} aria-current={index === now ? 'step' : undefined}>
      <span className="hr-step-dot">{index < now ? <Icon name="check" size={12} /> : index === now ? <Icon name="map-pin" size={12} /> : null}</span>
      <span className="hr-step-name">{row.name}</span>
      <span className="hr-step-tag">{index === now ? t('onScreen') : row.tag}</span>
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
  const next = at.moments[at.nowAt + 1];
  return t('hintNext', { step: next && next !== 'reveal' ? momentName(t, next) : t('nextScene') });
}
