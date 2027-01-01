import type { ReactNode } from 'react';
import { GRAPH_LEVEL, GRAPH_SAMPLES, HangmanOwnViewSchema, MINIGAMES, type GraphData, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { translate, useTexts } from '../i18n/texts.js';
import { minigameResult } from '../minigames/shared/result-label.js';
import { chartInk } from '../minigames/draw-the-graph/graph-chart.js';
import { StoredDrawing } from '../drawing/drawing-view.js';
import { StillDrawing } from '../minigames/draw-together/paper.js';
import { bestVerdict } from '../minigames/draw-together/words.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;
/** What one player or team did, as the arcade's result page lists it: a line of text and, where it helps, a small picture. */
export interface ArcadeAnswer { text: string; picture?: ReactNode }
/** Who a line is about: a player played alone, or a team. */
export type AnswerOf = { playerId: string } | { teamId: string };

/**
 * What everyone did, for the arcade's result page, where a row needs more than arcadeAnswer's one line from the entry
 * (arcade-answers.ts): Hangman's letters, Undercover's roles, words and votes, the drawn graph, a team's drawing. Null:
 * the row keeps arcadeAnswer's. Only revealed data: the page shows after the reveal, and the server sends the letters,
 * words and votes only then.
 */
export function useArcadeDetails(state: RoomSnapshot, stage: Stage, answer: Answer): (who: AnswerOf) => ArcadeAnswer | null {
  const a = useTexts('arcade-answers');
  const game = answer.game; const settings = (stage.minigame?.settings ?? MINIGAMES[game].defaults) as MinigameSettings;
  const nameOf = (playerId: string) => state.players.find(player => player.id === playerId)?.displayName ?? '';
  const entryOf = (who: AnswerOf) => 'playerId' in who ? answer.entries.find(entry => entry.playerId === who.playerId) : answer.entries.find(entry => entry.playerId === null && entry.teamId === who.teamId);
  return who => {
    const entry = entryOf(who); const team = 'teamId' in who;
    switch (game) {
      case 'hangman': {
        // The letters (and whole words) the side tried, in the order it tried them; found with so many wrong, hanged, or not
        // finished when the round ended.
        const side = stage.minigame?.steps?.sides.find(candidate => 'playerId' in who ? candidate.playerId === who.playerId : candidate.teamId === who.teamId);
        const own = HangmanOwnViewSchema.safeParse(side?.own).data;
        if (!own || (!own.guessed.length && !own.words?.length)) return null;
        const tried = [...own.guessed.map(letter => letter.toUpperCase()), ...(own.words ?? []).map(word => `“${word}”`)].join(' ');
        const outcome = !entry ? a('unsolved') : entry.value === null ? translate('hangman', 'hanged') : a('solved', { count: entry.value });
        return { text: `${outcome} · ${a('letters', { letters: tried })}` };
      }
      case 'undercover': {
        // Role and word, whom they voted for in the last vote, and when they were voted out.
        if (!('playerId' in who) || !answer.undercover) return null;
        const reveal = answer.undercover; const role = reveal.roles.find(entry => entry.playerId === who.playerId)?.role; if (!role) return null;
        const word = role === 'white' ? null : reveal.words[role === 'civilian' ? 0 : 1];
        const vote = reveal.votes?.find(entry => entry.playerId === who.playerId);
        const out = stage.minigame?.undercover?.view.out.find(entry => entry.playerId === who.playerId);
        return { text: [`${translate('undercover', role)}${word ? ` · “${word}”` : ''}`, vote ? a('votedFor', { name: nameOf(vote.votedId) }) : '', out ? a('outIn', { round: out.round }) : ''].filter(Boolean).join(' · ') };
      }
      case 'draw-the-graph': {
        if (!entry || !answer.graph || !entry.graphLine) return null;
        return { text: entry.value == null ? '' : minigameResult(game, entry.value, settings), picture: <GraphThumb chart={answer.graph} line={entry.graphLine} hue={entry.graphHue ?? 210} label={a('graphOf', { name: 'playerId' in who ? nameOf(who.playerId) : '' })} /> };
      }
      case 'relay-drawing': {
        if (!team) return null;
        const relay = stage.minigame?.relay?.teams.find(side => side.teamId === who.teamId);
        const text = entry?.value == null ? '' : minigameResult(game, entry.value, settings);
        return { text, ...(relay?.parts.length ? { picture: <span className="ar-thumb"><StoredDrawing sessionId={state.view.sessionId} assetIds={relay.parts.map(part => part.assetId)} label={a('drawingOf', { name: relay.name })} /></span> } : {}) };
      }
      case 'draw-together': {
        // What the team drew and whether it was guessed; its own guess at the other team's drawing.
        if (!team) return null;
        const view = stage.minigame?.together; const drawn = view?.answers.find(entry => entry.teamId === who.teamId); if (!view) return null;
        const guess = view.answers.flatMap(other => other.teamId === who.teamId ? [] : other.guesses.filter(entry => entry.teamId === who.teamId && entry.text)).at(0);
        const verdict = (value: 'got' | 'close' | 'no') => translate('draw-together', value);
        const parts = [drawn ? `${a('drew', { idea: drawn.idea })} (${verdict(bestVerdict(drawn))})` : '', guess?.text ? `${a('guessed', { guess: guess.text })} (${verdict(guess.verdict)})` : ''].filter(Boolean);
        if (!parts.length) return null;
        return { text: parts.join(' · '), ...(drawn?.scenes.length ? { picture: <span className="ar-thumb"><StillDrawing sessionId={state.view.sessionId} scenes={drawn.scenes} label={a('drawingOf', { name: view.teams.find(entry => entry.teamId === who.teamId)?.name ?? '' })} /></span> } : {}) };
      }
      default: return null;
    }
  };
}

/** A drawn graph as a small picture: the shown half, the real second half (grey) and the player's own line in their colour. */
function GraphThumb({ chart, line, hue, label }: { chart: GraphData; line: readonly number[]; hue: number; label: string }) {
  const width = 64; const height = 40; const split = (chart.splitAt ?? .5) * width;
  const y = (level: number) => height - 3 - level / GRAPH_LEVEL * (height - 6);
  const shown = chart.visible.map((value, index) => `${index / (chart.visible.length - 1) * split},${y(value * 10)}`).join(' ');
  const anchor = `${split},${y(chart.visible.at(-1)! * 10)}`;
  const real = chart.hidden.map((value, index) => `${split + (index + 1) / chart.hidden.length * (width - split)},${y(value * 10)}`).join(' ');
  const drawn = line.map((level, index) => `${split + (index + 1) / GRAPH_SAMPLES * (width - split)},${y(level)}`).join(' ');
  return <svg className="ar-thumb ar-graph" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
    <polyline points={shown} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    <polyline points={`${anchor} ${real}`} fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    <polyline points={`${anchor} ${drawn}`} fill="none" stroke={chartInk(hue)} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
  </svg>;
}
