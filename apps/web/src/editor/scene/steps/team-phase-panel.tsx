import { Icon } from '../../controls/icons.js';
import { useTexts } from '../../../i18n/texts.js';
import type { Definition, Node, Stage } from '../../model.js';
import { PickTeamsFields } from '../inspector.js';
import { hasSetUp, type TeamRules } from '../teams-preview.js';

/**
 * The panel while the canvas shows Set up or Final teams, the second and third steps of a Pick teams scene (the scene bar's
 * Make teams › Set up › Final teams; owner, 16 Dec 2026): that step's own settings. Make teams is the scene's own panel.
 */
export function TeamPhasePanel({ definition, node, stage, phase, sceneName, edit, readOnly }: {
  definition: Definition; node: Node; stage: Stage; phase: 'setup' | 'final'; sceneName: string; edit: (next: Stage, field: string) => void; readOnly: boolean;
}) {
  const t = useTexts('scene-steps');
  const rules = { ...(stage['form'] as object), captains: stage['captains'] === true } as TeamRules;
  return <div className="step-panel team-phase-panel">
    <div className="inspector-head props-head"><h2 id="scene-props-heading" className="panel-chip"><Icon name={phase === 'setup' ? 'sliders-horizontal' : 'users'} size={13} />{t('teamsChip')}</h2></div>
    <div className="props-names"><p className="props-name">{t(phase === 'setup' ? 'setUp' : 'finalTeams')} · {sceneName}</p>
      <p className="props-where">{t(phase === 'setup' ? 'setUpAbout' : 'finalAbout')}</p></div>
    {phase === 'setup' && !hasSetUp(rules) && <p className="hint team-phase-none"><Icon name="info" size={13} />{t('setUpNone')}</p>}
    <fieldset className="step-panel-fields" disabled={readOnly}><PickTeamsFields definition={definition} node={node} stage={stage} part={phase} onChange={edit} /></fieldset>
  </div>;
}
