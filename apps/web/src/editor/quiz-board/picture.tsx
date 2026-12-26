import { useMemo, useRef } from 'react';
import type { QuizBoard, QuizBoardView, RoomSnapshot } from '@party/contracts';
import { useLanguage } from '../../i18n/language.js';
import { useTexts } from '../../i18n/texts.js';
import { buildLook, LookContext, themeClass, useThemeStyle } from '../../presentation/look.js';
import { QuizBoardScreen } from '../../quiz-board/screen.js';
import { useScreenUnits } from '../scene/screen-units.js';
import { sampleBoard } from './preview.js';
import './preview.css';

const WON = ['0:0', '1:0', '2:0', '4:0', '0:1', '1:1', '2:1']; const TOTALS = [900, 400, 700, -100];
/** The scene picker's picture of a quiz board: the room's own screen, some squares played. */
export function QuizBoardPicture() {
  const t = useTexts('quiz-board-editor'); const language = useLanguage(); const screen = useRef<HTMLDivElement>(null); useScreenUnits(screen); const look = buildLook(undefined, language); const style = useThemeStyle(look.theme);
  const shown = useMemo(() => { const board: QuizBoard = { rows: [100, 200, 300, 400, 500].map(right => ({ right })), categories: t('sampleNames').split(',').map(name => ({ name: name.trim(), squares: [] })) }; const sample = sampleBoard({ key: 'main', kind: 'quizboard', prompt: '' } as never, board, false, null, true, ''); const people = sample.state.players;
    const view: QuizBoardView = { ...sample.view, picker: people[2]!.id, squares: sample.view.squares.map(square => { const at = WON.indexOf(`${square.category}:${square.row}`); return at >= 0 ? { ...square, state: 'won' as const, seat: people[at % 4]!.id, playerId: people[at % 4]!.id } : square.category === 3 && square.row === 0 ? { ...square, state: 'nobody' as const } : square; }) };
    const standings = people.map((player, index) => ({ playerId: player.id, amountMilli: String(TOTALS[index]! * 1000) })); return { view, stage: { ...sample.stage, quizBoard: view }, state: { ...sample.state, view: { ...sample.state.view, standings } } as RoomSnapshot }; }, [t]);
  return <LookContext.Provider value={look}><div ref={screen} className={`qbe-picture qbe-screen room room-display q-screen res-on ${themeClass(look.theme)}`} style={style} inert><div className="room-grid"><div className="room-main"><div className="results-slot"><QuizBoardScreen state={shown.state} stage={shown.stage} view={shown.view} offset={0} /></div></div></div></div></LookContext.Provider>;
}
