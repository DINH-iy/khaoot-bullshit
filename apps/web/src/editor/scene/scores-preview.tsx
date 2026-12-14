import { defaultLook } from '@party/contracts';
import { Avatar } from '../../players/avatar.js';
import { translate } from '../../i18n/texts.js';

/** Three made-up players with points (the room's come from the game); on a phone the second is the player's own row. */
const SAMPLE = [
  { id: '5c0a1e00-0000-4000-8000-000000000001', name: 'playerOne', points: '30' },
  { id: '5c0a1e00-0000-4000-8000-000000000002', name: 'playerTwo', points: '20' },
  { id: '5c0a1e00-0000-4000-8000-000000000003', name: 'playerThree', points: '10' },
] as const;

/** The room's scoreboard rows (room/results.tsx Scoreboard, boards RTv_scores and RPhone_scores): place, avatar, name, points. */
export function SampleScoreRows({ phone = false }: { phone?: boolean }) {
  return <ol className="scoreboard sb" data-rows={SAMPLE.length} aria-hidden="true">{SAMPLE.map((row, index) => {
    const you = phone && index === 1;
    return <li key={row.id} data-top={index + 1} data-you={you || undefined}>
      <span className="sb-place">{index + 1}</span><Avatar look={defaultLook(row.id)} size={32} />
      <span className="score-name">{translate('editor-fields', row.name)}{you ? translate('play', 'you') : ''}</span>
      <span className="score-points">{row.points}</span></li>;
  })}</ol>;
}

/** The head line of a scoreboard on the shared screen, as the room draws it: the game in a chip, the number of players. */
export function ScoresScreenHead({ gameTitle }: { gameTitle: string }) {
  return <div className="canvas-question-head q-screen-head" aria-hidden="true">
    <p className="q-screen-chip">{gameTitle}</p><p className="s-count">{translate('room', 'playersN', { count: SAMPLE.length })}</p>
  </div>;
}

/** A scoreboard on a phone, as the room draws it: the game's name in the quiet line, the scene's title, the rows with your own marked. */
export function PhoneScores({ prompt, gameTitle }: { prompt: string; gameTitle: string }) {
  return <>
    <div className="q-head"><div className="q-head-line"><p className="q-head-label">{gameTitle}</p></div></div>
    <div className="room-grid"><div className="room-main"><div><section className="scoreboard-scene">
      <h2 className="scores-heading">{prompt}</h2>
      <SampleScoreRows phone />
    </section></div></div></div>
  </>;
}
