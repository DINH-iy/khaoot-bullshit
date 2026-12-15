import { AFTER_STEPS, BEFORE_STEPS, type AfterStep, type BeforeStep } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import type { Definition, Stage } from '../../model.js';
import { ExplainFields } from './explain-fields.js';

/** The scenes people play (the server's PLAYED_KINDS): only these have steps before and after. */
export const PLAYED_KINDS = ['collect', 'challenge', 'vote', 'minigame', 'whowrote', 'aboutplayer', 'mostlikely', 'duel'];
/** The scenes that can explain themselves first (the server's EXPLAINING_KINDS). */
const EXPLAINING_KINDS = ['collect', 'challenge', 'vote', 'minigame', 'whowrote', 'aboutplayer', 'mostlikely'];

type Steps = Partial<Record<string, true>>;

/**
 * Before and after a scene (owner, 15 Dec 2026): two panels of switches, all off by default. Before the question: a title
 * card, the scoreboard, then How it works (the explanation). After the reveal, in this order: who got it right, the points
 * this scene gave, the scoreboard, the leader. They show in the intro's and the results' own look (Intro & results screens).
 */
export function StepsFields({ definition, stage, onChange }: { definition: Definition; stage: Stage; onChange: (next: Stage, field: string) => void }) {
  const t = useTexts('scene-steps');
  const set = (side: 'before' | 'after', step: string, on: boolean) => {
    const steps: Steps = { ...(stage[side] as Steps | undefined) };
    if (on) steps[step] = true; else delete steps[step];
    const next: Stage = { ...stage };
    if (Object.keys(steps).length) next[side] = steps; else delete next[side];
    onChange(next, `${side}-${step}`);
  };
  const before = (stage['before'] ?? {}) as Steps; const after = (stage['after'] ?? {}) as Steps;
  const beforeLabel: Record<BeforeStep, [string, string]> = { title: [t('title'), t('titleHint')], scores: [t('scoresFirst'), t('scoresFirstHint')] };
  const afterLabel: Record<AfterStep, [string, string]> = { right: [t('right'), t('rightHint')], points: [t('points'), t('pointsHint')], scores: [t('scores'), t('scoresHint')], leader: [t('leader'), t('leaderHint')] };
  const row = (side: 'before' | 'after', step: string, [label, hint]: [string, string], on: boolean) =>
    <label key={step} className="choice"><input type="checkbox" checked={on} onChange={event => set(side, step, event.target.checked)} />
      <span className="choice-words">{label}<small>{hint}</small></span></label>;
  return <>
    <section className="panel-group" aria-label={t('before')}>
      <h3 className="panel-group-head">{t('before')}</h3>
      {BEFORE_STEPS.map(step => row('before', step, beforeLabel[step], Boolean(before[step])))}
      {EXPLAINING_KINDS.includes(stage.kind) && <ExplainFields definition={definition} stage={stage} onChange={onChange} />}
    </section>
    <section className="panel-group" aria-label={t('after')}>
      <h3 className="panel-group-head">{t('after')}</h3>
      {AFTER_STEPS.map(step => row('after', step, afterLabel[step], Boolean(after[step])))}
      <p className="hint">{t('lookHint')}</p>
    </section>
  </>;
}
