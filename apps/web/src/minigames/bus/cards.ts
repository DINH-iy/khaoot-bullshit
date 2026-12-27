import { busRainbowOpen, type MinigameSettings, type PlayingCard } from '@party/contracts';
import { translate, type TextKeyOf } from '../../i18n/texts.js';

// How a playing card is written, on phones and on the shared screen.

/** Suits as playing-card symbols (text presentation, never emoji). */
export const SUIT = { hearts: '♥︎', diamonds: '♦︎', clubs: '♣︎', spades: '♠︎' } as const;
const RANK: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const RANK_NAME = { 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace' } as const;
const b = (key: TextKeyOf<'bus-controls'>, values?: Record<string, string | number>) => translate('bus-controls', key, values);
export const rankText = (rank: number) => RANK[rank] ?? String(rank);
/** The card in words, for a screen reader. */
export const cardName = (card: PlayingCard | undefined) => {
  if (!card) return b('down');
  const rank = RANK_NAME[card.rank as keyof typeof RANK_NAME];
  return b('card', { rank: rank ? b(rank) : card.rank, suit: b(card.suit) });
};
/** The short question of a card, from 0; after the fourth the bus has arrived. */
export function roundQuestion(step: number, cards: PlayingCard[], settings: MinigameSettings<'bus'>): string {
  if (step > 3) return b('busDone');
  return b(step === 3 ? busRainbowOpen(cards, settings) ? 'roundFourRainbow' : 'roundFour' : (['roundOne', 'roundTwo', 'roundThree'] as const)[step] ?? 'roundOne');
}
