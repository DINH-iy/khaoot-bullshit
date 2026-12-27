import type { DrawPhase, RoomSnapshot } from '@party/contracts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { dotLine } from '../../src/minigames/count-the-dots/dot-result.js';
import { TogetherPhone } from '../../src/minigames/draw-together/phone.js';
import { createTogetherLines } from '../../src/minigames/draw-together/live-lines.js';
import { sampleTogether, type SampleOptions } from '../../src/minigames/draw-together/sample-view.js';
import { RelayVote } from '../../src/minigames/relay-drawing/vote.js';
import type { Stage } from '../../src/results/model.js';
import { sample } from '../../src/results/samples/minigames.js';
import { playsOnBoard } from '../../src/while-playing/eligible.js';
import { fieldPlaces, voteSheets, type Place } from '../../src/while-playing/layout.js';
import { PlayScreen } from '../../src/while-playing/screen.js';

// The shows of teams on canvas page 74: Pass the pencil's vote, Draw together and one bus for everybody.
const ticks = (html: string) => html.split('class="be-tick"').length - 1;
const draw = (state: RoomSnapshot, stage: Stage) => renderToStaticMarkup(createElement(PlayScreen, { state, stage, offset: 0, remaining: 14_000 }));
const overlap = (a: Place, b: Place) => a.x < b.x + b.width - .01 && b.x < a.x + a.width - .01 && a.y < b.y + b.height - .01 && b.y < a.y + a.height - .01;
const inside = (places: Place[], label: string) => places.forEach((place, index) => { expect(place.x, label).toBeGreaterThanOrEqual(63.9); expect(place.x + place.width, label).toBeLessThanOrEqual(1376.1); expect(place.y + place.height, label).toBeLessThanOrEqual(766);
  expect(place.width, label).toBeGreaterThan(40); expect(place.height, label).toBeGreaterThan(30); places.slice(index + 1).forEach(other => expect(overlap(place, other), label).toBe(false)); });

describe('places', () => {
  it('has a sheet with its team for every drawing of a vote, on the screen and apart', () => { for (let count = 1; count <= 16; count++) { const { sheets, under } = voteSheets(count); expect(sheets).toHaveLength(count); inside(sheets.map(place => ({ ...place, height: place.height + under })), String(count)); }
    expect(voteSheets(2).sheets.map(({ x, y, width, height }) => [x, y, width, height])).toEqual([[64, 220, 644, 430], [732, 220, 644, 430]]); expect(voteSheets(4).sheets[0]).toMatchObject({ y: 250, width: 310, height: 330 }); });
  it('has a field for every side of one bus', () => { for (let count = 1; count <= 30; count++) { const places = fieldPlaces(count, 484, 738, count <= 8 ? 4 : count <= 12 ? 6 : 8, 14); expect(places).toHaveLength(count); inside(places, String(count)); } });
});

describe('Pass the pencil, the vote', () => {
  const voting = () => { const { state } = sample('relay', 6, { teams: 3 }); const stage = { ...state.view.stage!, status: 'ACTIVE', revealed: false, reveal: null, timerMs: 60_000 } as Stage; const ids = state.players.map(player => player.id);
    stage.minigame = { ...stage.minigame!, startsAt: new Date(Date.now() - 90_000).toISOString(), relay: { ...stage.minigame!.relay!, turns: 2, voteAt: new Date(Date.now() - 1000).toISOString() } }; return { state, stage, ids }; };
  it('shows every drawing with its team, and only who voted', () => {
    const { state, stage, ids } = voting(); const html = draw(state, { ...stage, answeredIds: ids.slice(0, 2), submittedCount: 2 } as Stage); for (const team of stage.minigame!.relay!.teams) expect(html).toContain(team.name);
    expect(html.split('play-sheet').length - 1).toBe(3); expect(ticks(html)).toBe(2); expect(playsOnBoard({ ...stage, textBoxes: [{}] } as unknown as Stage, 0)).toBe(true);
  });
  it('offers a phone the other teams, and nothing to send before a tap', () => {
    const { state, stage } = voting(); const [own, ...others] = stage.minigame!.relay!.teams;
    const html = renderToStaticMarkup(createElement(RelayVote, { state: { ...state, role: 'player', view: { ...state.view, ownSubmission: null } } as RoomSnapshot, stage, teams: others, disabled: false, onVote: () => undefined })); expect(html.split('role="radio"').length - 1).toBe(2); expect(html).not.toContain(own!.name); expect(html).toMatch(/type="submit"[^>]*disabled/);
  });
});

describe('Draw together', () => {
  const room = (options: SampleOptions) => { const made = sampleTogether(options); return { ...made, state: made.state as RoomSnapshot, stage: made.stage as Stage }; };
  it('never has an idea on the shared screen before the answer', () => {
    const ideas = room({ phase: 'pick' }).view.own!.ideas; const answer = room({ phase: 'answer', as: 'screen' }); const secret = [...ideas, ...answer.view.answers.map(entry => entry.idea)]; expect(secret.length).toBeGreaterThan(3);
    for (const phase of ['pick', 'guess', 'judge'] as DrawPhase[]) { const { state, stage } = room({ phase, as: 'screen' }); const html = draw(state, stage); for (const idea of secret) expect(html, phase).not.toContain(idea); }
    expect(draw(answer.state, answer.stage)).toContain(answer.view.answers[0]!.idea);
  });
  it('draws every step, for teams of one, four and fifteen', () => { for (const players of [[1, 1], [15, 15], [4, 4]] as const) for (const phase of ['pick', 'draw', 'guess', 'judge', 'answer'] as DrawPhase[]) { const { state, stage } = room({ phase, as: 'screen', players: [...players] }); expect(() => draw(state, stage), phase).not.toThrow(); } });
  const phone = (options: SampleOptions) => { const { state, stage, view } = room(options); return renderToStaticMarkup(createElement(TogetherPhone, { state, stage, view, offset: 0, remaining: 40_000, disabled: false, act: () => undefined, live: { lines: createTogetherLines(), send: () => undefined, sync: async () => null, connected: true } })); };
  it('gives only who decides the idea and the three answers', () => {
    const judge = (as: 'jets' | 'sharks') => phone({ phase: 'judge', as, settings: { decides: 'drawers' }, change: view => ({ ...view, phaseMs: 20_000 }) }); expect(judge('jets')).toContain('Is that right?'); expect(judge('jets').split('role="radio"').length - 1).toBe(3); expect(judge('sharks')).not.toContain('role="radio"');
  });
});

describe('Count the Dots on a phone', () => {
  it('puts both numbers where they are, and their labels apart', () => {
    for (const [count, guess] of [[87, 80], [87, 87], [87, 88], [87, 0], [20, 5000], [1, 0], [500, 499]] as const) { const line = dotLine(count, guess); expect(Math.sign(line.guess - line.count)).toBe(Math.sign(guess - count)); for (const at of Object.values(line)) { expect(at).toBeGreaterThanOrEqual(0); expect(at).toBeLessThanOrEqual(100); }
      if (guess !== count) expect(Math.abs(line.countLabel - line.guessLabel), `${count} ${guess}`).toBeGreaterThan(11); }
  });
});
