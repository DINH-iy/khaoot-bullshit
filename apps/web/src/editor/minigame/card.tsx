import { useEffect, useState } from 'react';
import { isMinigameKey, MINIGAMES, parseMinigameSettings } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { geoCardLine } from '../../minigames/where-in-the-world/place-view.js';
import { GameSymbol } from '../../presentation/game-symbol.js';
import { MINIGAME_GROUPS } from '../controls/minigame-groups.js';
import { addStoredGraphs } from '../graph-library/stored-graphs.js';
import { updateStage, type Definition } from '../model.js';
import { chosenCard, MinigameSetUp } from './set-up.js';
import { takeNewMinigame } from './new-scene.js';
import { wallCard } from './wall-cards.js';

type Props = { definition: Definition; nodeKey: string; index: number; onChange: (next: Definition, group?: string) => void };

export function SetUpWindow({ definition, nodeKey, index, onChange, start, onClose }: Props & { start: 'wall' | 'set-up'; onClose: () => void }) {
  return <MinigameSetUp definition={definition} nodeKey={nodeKey} index={index} start={start} onClose={onClose}
    onApply={(next, graphs) => onChange(addStoredGraphs(updateStage(definition, nodeKey, index, () => next), graphs), `${nodeKey}:${index}:minigame-set-up`)} />;
}

/** In the Flow editor, whose panel has no game card: only the set-up window of a scene that was just added. */
export function NewMinigameSetUp(props: Props) {
  const [open, setOpen] = useState(false); const game = props.definition.nodes.find(node => node.key === props.nodeKey)?.stages[props.index]?.['game'];
  useEffect(() => { if (typeof game === 'string' && takeNewMinigame(game)) setOpen(true); }, []);
  return open ? <SetUpWindow {...props} start="set-up" onClose={() => setOpen(false)} /> : null;
}

/**
 * The game card on top of a minigame scene's Game tab: what it is and how long, *Change game…* (the wall) and *Set up*
 * (canvas page 67). A scene that was just added from the wall opens its set-up window at once.
 */
export function MinigameCard({ definition, nodeKey, index, onChange }: Props) {
  const t = useTexts('minigame-set-up'); const b = useTexts('editor-bar'); const fields = useTexts('editor-fields'); const [open, setOpen] = useState<'wall' | 'set-up'>();
  const stage = definition.nodes.find(node => node.key === nodeKey)?.stages[index]; const game = stage?.['game']; const known = typeof game === 'string' && isMinigameKey(game); const chosen = stage && chosenCard(stage); const card = chosen ? wallCard(chosen) : null;
  useEffect(() => { if (known && takeNewMinigame(game)) setOpen('set-up'); }, []);
  if (!stage) return null;
  return <div className="game-card">
    {known && card ? <><div className="game-card-head"><span className="game-card-symbol" aria-hidden="true"><GameSymbol game={game} /></span>
      <span className="game-card-names"><strong>{card.name}</strong><small>{[MINIGAME_GROUPS.find(group => group.games.includes(game))?.name, ...geoCardLine(game, parseMinigameSettings(game, stage['settings']), stage['durationMs'], b), ...(game === 'where-in-the-world' ? [] : [b('aboutSeconds', { seconds: MINIGAMES[game].defaultSeconds })])].filter(Boolean).join(' · ')}</small></span></div>
      <p>{card.hint}</p></> : <p>{fields('chooseIntro')}</p>}
    <div className="game-card-actions"><button type="button" className="ui-press" aria-haspopup="dialog" onClick={() => setOpen('wall')}>{b(known ? 'changeGame' : 'chooseGame')}</button>
      {known && <button type="button" className="ui-press" aria-haspopup="dialog" onClick={() => setOpen('set-up')}>{t('open')}</button>}</div>
    {open && <SetUpWindow definition={definition} nodeKey={nodeKey} index={index} onChange={onChange} start={open} onClose={() => setOpen(undefined)} />}
  </div>;
}
