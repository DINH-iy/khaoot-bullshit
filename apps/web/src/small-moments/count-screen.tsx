import type { CSSProperties } from 'react';
import type { MinigameKey, RoomSnapshot } from '@party/contracts';
import { People } from '../before-results/parts.js';
import { waitingPeople } from '../before-results/screen.js';
import { GAME_COVERS } from '../presentation/game-covers.js';
import { gameName } from '../presentation/game-names.js';
import { questionLabel, withRound } from '../room/question-stage.js';
import type { Stage } from '../results/model.js';
import { at } from '../results/parts.js';
import { countTint } from './layout.js';
import { sceneKind, whereInGame } from './model.js';
import { Moment } from './parts.js';
import { momentText as t } from './words.js';

/** 3, 2, 1 before a question and before a minigame (board c3, c2, c1, cg): the ring empties once a second, in the style's own answer colours. */
export function CountMoment({ state, stage, left }: { state: RoomSnapshot; stage: Stage; left: number }) {
  const second = Math.max(1, Math.ceil(left / 1000)); const game = stage.kind === 'minigame' ? stage.minigame?.game as MinigameKey | undefined : undefined;
  const name = game ? withRound(stage, stage.prompt.trim() || gameName(game)) : whereInGame(state, undefined)?.text ?? questionLabel(stage, state.view.title);
  // Nobody has answered yet: nobody is grey.
  const people = waitingPeople(state, stage).map(who => ({ ...who, out: false }));
  return <Moment icon={game ? GAME_COVERS[game].icon : sceneKind(stage).icon} name={name} words={name} className="is-count" role="timer" aria-label={t('startsIn', { seconds: second })}>
    <div key={second} className="sm-middle" aria-hidden="true" style={{ ...at(520, 110, 400, 400), color: `var(--a${countTint(second)})`, '--in': `${Math.min(0, left - second * 1000)}ms` } as CSSProperties}>
      <svg className="sm-ring" viewBox="0 0 400 400"><circle cx="200" cy="200" r="182" /><circle cx="200" cy="200" r="182" pathLength={100} /></svg>
      <b className="sm-count">{second}</b>
    </div>
    <People people={people} box={[64, 540, 1312, 224]} face={130} gap={76} name={26} />
  </Moment>;
}
