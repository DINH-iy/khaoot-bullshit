import type { CSSProperties } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import type { RoundTool } from './which-tool.js';
import { CriteriaTool, JudgeTool } from './judge-tool.js';
import { CardsTool } from './cards-tool.js';
import { AnswersTool } from './answers-tool.js';
import { ChecksTool } from './checks-tool.js';
import { ReadTool } from './read-tool.js';
import { togetherNow, TogetherTool } from '../../../minigames/draw-together/host.js';
import { DuelTool } from './duel-tool.js';
import { boardNow, QuizBoardHost } from '../../../quiz-board/host.js';
import { GeoHostNext } from '../../../minigames/where-in-the-world/host-next.js';
import { GeoHostPlaces } from '../../../minigames/where-in-the-world/host-places.js';
import { TerritoryHost } from '../../../territory/territory-host.js';
import './round-tools.css';

type Send = (type: string, extra?: Record<string, unknown>) => void;

/**
 * The Round tab (canvas page 40): the round's own tool, in the host room's right column (and on the host's phone in a
 * sheet under the screen). Before page 40 these panels sat under the screen and pushed the controls down. A round's
 * tool works while the room runs; paused, it waits.
 */
export function RoundTab({ state, tool, disabled, send, streetFails = [], phone = false, look, offset = 0 }: { state: RoomSnapshot; tool: RoundTool | null; disabled: boolean; send: Send; streetFails?: string[];
  /** The host's phone; the game's look (for its answer colours); the server's clock minus this device's. */ phone?: boolean; look?: CSSProperties | undefined; offset?: number }) {
  const t = useTexts('round-tools'); const stage = state.view.stage;
  if (!tool || !stage) return <p className="hr-empty">{t('nothing')}</p>;
  const props = { state, stage, disabled: disabled || state.view.status !== 'RUNNING', send };
  return <div className="rt" key={tool.key}>
    {tool.kind === 'read' && <ReadTool state={state} stage={stage} />}
    {tool.kind === 'together' && togetherNow(stage) && <TogetherTool {...props} view={togetherNow(stage)!} />}
    {tool.kind === 'board' && boardNow(stage) && <QuizBoardHost {...props} view={boardNow(stage)!} phone={phone} covered={!phone && !state.displayConnected} look={look} offset={offset} />}
    {tool.kind === 'judge' && <JudgeTool {...props} />}
    {tool.kind === 'criteria' && <CriteriaTool {...props} />}
    {tool.kind === 'cards' && <CardsTool {...props} />}
    {tool.kind === 'answers' && <AnswersTool {...props} />}
    {tool.kind === 'checks' && <ChecksTool {...props} />}
    {tool.kind === 'duel' && <DuelTool {...props} />}
    {tool.kind === 'place' && <GeoHostNext stage={stage} disabled={props.disabled} send={(type, body) => send(type, body)} />}
    {tool.kind === 'territory' && stage.territory && <TerritoryHost stage={stage} view={stage.territory} disabled={props.disabled} send={send} />}
    {tool.kind === 'places' && stage.minigame?.geoPlaces && <GeoHostPlaces stage={stage} places={stage.minigame.geoPlaces} disabled={props.disabled} streetFails={streetFails} players={stage.eligibleCount || state.players.length} send={(type, body) => send(type, body)} />}
  </div>;
}
