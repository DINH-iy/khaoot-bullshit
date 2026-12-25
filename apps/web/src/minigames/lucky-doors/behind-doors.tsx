import { formatPoints } from '../../room/results.js';
import { useText } from '../../presentation/look.js';

/** What was behind each door, on a phone when no shared screen opens them. */
export function BehindDoors({ milli }: { milli: readonly string[] }) {
  const t = useText();
  return <section className="mg-behind"><h3>{t('minigame.behindDoors')}</h3><ol className="mg-doors revealed">{milli.map((points, index) =>
    <li key={index} className="mg-door">{t('minigame.door', { number: index + 1 })}<strong>{formatPoints(points)}</strong></li>)}</ol></section>;
}
