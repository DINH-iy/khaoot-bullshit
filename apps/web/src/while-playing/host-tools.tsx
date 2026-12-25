import type { RoomSnapshot } from '@party/contracts';
import { translate } from '../i18n/texts.js';
import type { Stage } from '../results/model.js';
import { undercoverOf } from './status.js';

/** What only the host can press in a round and has nowhere else on their screen: where the party goes, and the next speaker of Undercover. */
export function PlayHostTools({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: (type: string, extra?: Record<string, unknown>) => void }) {
  if (state.view.status !== 'RUNNING') return null; const table = undercoverOf(stage);
  if (stage.kind === 'route' && stage.route) return <>{stage.route.options.map(option => <button key={option.key} type="button" className="small-button" disabled={disabled} onClick={() => send('route.decide', { stageRunId: stage.id, optionKey: option.key })}>{option.label}</button>)}</>;
  if (table && stage.status === 'ACTIVE' && table.phase !== 'done') return <button type="button" className="small-button" disabled={disabled} onClick={() => send('undercover.act', { stageRunId: stage.id, action: 'next', round: table.round })}>{translate('undercover', 'hostNext')}</button>;
  return null;
}
