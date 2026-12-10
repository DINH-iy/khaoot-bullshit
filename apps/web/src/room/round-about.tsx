import { type RoomSnapshot } from '@party/contracts';
import { Icon, type IconName } from '../presentation/icons.js';
import { useText } from '../presentation/look.js';
import { useTexts } from '../i18n/texts.js';
import { BottomSheet } from '../room-extras/bottom-sheet.js';
import './round-about.css';
import { roundDetails } from './room-chrome.js';
import { ROUND_ABOUT_TEXTS } from './round-about.text.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** The kind of round in a word and an icon (the sheet's tile). */
function kindOf(stage: Stage): { icon: IconName; word: keyof typeof ROUND_ABOUT_TEXTS.en } {
  const input = stage.input?.kind;
  if (stage.kind === 'vote') return { icon: 'vote', word: 'vote' };
  if (stage.kind === 'route') return { icon: 'flag', word: 'route' };
  if (stage.kind === 'duel') return { icon: 'swords', word: 'duel' };
  if (stage.kind === 'challenge') return { icon: 'trophy', word: 'challenge' };
  if (input === 'text') return { icon: 'pencil-line', word: 'writing' };
  if (input === 'drawing') return { icon: 'brush', word: 'drawing' };
  if (input === 'media') return { icon: 'image', word: 'picture' };
  if (input === 'order') return { icon: 'list-ordered', word: 'ordering' };
  if (input === 'number') return { icon: 'sliders-horizontal', word: 'number' };
  return { icon: 'circle-help', word: 'question' };
}
const clock = (ms: number) => { const seconds = Math.round(ms / 1000); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };

/**
 * About this round (board Rm_about): opened from the round's name in the phone's head line. What the round is,
 * what to do, its time, who plays and how, and this phone's connection (the room bar is hidden during a round).
 */
export function RoundAbout({ stage, title, players, connection, onClose }: {
  stage: Stage; title: string; players: number; connection: { ok: boolean; slow: boolean; ms: number | null }; onClose: () => void;
}) {
  const a = useTexts(ROUND_ABOUT_TEXTS); const t = useText();
  const kind = kindOf(stage); const details = roundDetails(stage, t);
  const count = stage.eligibleCount || players;
  const rows: [IconName, string, string, string?][] = [
    ['clock', a('time'), stage.timerMs ? clock(stage.timerMs) : a('noLimit')],
    ['users', a('playing'), `${count === 1 ? a('playerOne') : a('players', { count })}, ${stage.teams && !stage.teams.forming ? a('inTeams') : a('alone')}`],
    ['wifi', a('connection'), !connection.ok ? a('offline') : connection.ms === null ? a('measuring') : `${a(connection.slow ? 'slow' : 'good')} · ${connection.ms} ms`, !connection.ok ? 'bad' : connection.slow ? 'slow' : 'good'],
  ];
  return <BottomSheet title={a(kind.word)} onClose={onClose}
    leadingAction={<span className="about-tile" aria-hidden="true"><Icon name={kind.icon} size={22} /></span>}>
    <p className="about-sub">{stage.part ? `${a('roundOf', stage.part)} · ${title}` : title}</p>
    {details.length ? details.map(([, text]) => <p key={text} className="about-text">{text}</p>) : <p className="about-text">{a(`${kind.word}Hint` as keyof typeof ROUND_ABOUT_TEXTS.en)}</p>}
    <dl className="about-rows">{rows.map(([icon, label, value, tone]) => <div key={label}><dt><Icon name={icon} size={18} />{label}</dt><dd className={tone ? `is-${tone}` : undefined}>{value}</dd></div>)}</dl>
  </BottomSheet>;
}
