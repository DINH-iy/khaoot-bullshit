import { createContext } from 'react';
import type { QuizBoardPlace } from '@party/contracts';

/** What the editor shows of a quiz board: the whole board, or one square's question or answer. */
export interface BoardSpot { place: QuizBoardPlace; answer: boolean; /** Its question takes the focus: clicked, or reached with Enter. */ focus?: boolean }
/** Kept by the Scene editor, read by its canvas and its panel. `type`: writes on the canvas. Without it (a small preview) nothing can be clicked. */
export interface BoardSpots { spot: BoardSpot | null; pick: (spot: BoardSpot | null) => void; type?: ((text: string) => void) | undefined; readOnly: boolean; /** Only shown, small: its square too. */ picture?: true; /** Plays this scene, as the canvas's own Try button does. */ tryIt?: (() => void) | undefined }
export const BoardSpotContext = createContext<BoardSpots | null>(null);
