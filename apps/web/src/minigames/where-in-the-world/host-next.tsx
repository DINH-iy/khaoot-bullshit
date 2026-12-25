import type { ReactNode } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { geoAnswerName } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { Icon } from '../../presentation/icons.js';
import { PlacesWorld } from './places-world.js';
import './host-next.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * The host's Next place (page 43, board 10; only the host gets it): the place a live draw has ready, on a small map,
 * where it came from, Draw another, Start, and the places this room has had (they won't come again tonight).
 */
export function GeoHostNext({ stage, disabled, send, start }: {
  stage: Stage; disabled: boolean; send: (type: string, body: Record<string, unknown>) => void; start?: { label: ReactNode; run: () => void } | undefined;
}) {
  const g = useTexts('where-in-the-world'); const language = useLanguage();
  const next = stage.minigame?.geoNext; if (!next) return null;
  const which = next.index === stage.minigame?.geoPlace?.index ? 'current' : 'next';
  const name = geoAnswerName(next.answer, language) ?? '';
  const used = next.used.map(names => names[language as 'en'] ?? names.en);
  return <section className="geo-host-next" aria-label={g('nextPlaceTitle', { n: next.index + 1, count: next.count })}>
    <p className="geo-host-next-head"><span className="geo-host-next-chip">{g('nextPlaceChip')}</span>{g('onlyYou')}</p>
    <p className="geo-host-next-title">{g('nextPlaceTitle', { n: next.index + 1, count: next.count })}</p>
    <div className="geo-host-next-card">
      <PlacesWorld className="geo-host-next-map" width={1400} box={[380, 150]} center={next.answer.at}>
        {place => <i className="geo-host-next-dot" style={place(next.answer.at)} />}</PlacesWorld>
      <span className="geo-host-next-name"><strong>{name}</strong>
        <small>{[g(next.kind === 'city' ? 'kindCity' : next.kind === 'country' ? 'kindCountry' : next.kind === 'area' ? 'kindArea' : 'kindSpot'), g('drawnFrom', { pack: g(`plPack_${next.pack}` as never) }), g(`plLevel_${next.level}` as never)].join(' · ')}</small></span>
    </div>
    <div className="geo-host-next-actions">
      <button type="button" className="hr-button" disabled={disabled} onClick={() => send('stage.geoRedraw', { stageRunId: stage.id, which })}><Icon name="dices" size={16} />{g('drawAnother')}</button>
      {start && <button type="button" className="hr-button hr-ink" disabled={disabled} onClick={start.run}><Icon name="play" size={15} />{start.label}</button>}
    </div>
    {used.length > 0 && <p className="geo-host-next-used">{g('usedHere', { names: used.join(', ') })}</p>}
  </section>;
}
