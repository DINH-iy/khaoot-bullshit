import type { GeoPlaceView, RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { Icon } from '../../presentation/icons.js';
import { PlacesWorld } from './places-world.js';
import './host-places.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Places = NonNullable<NonNullable<Stage['minigame']>['geoPlaces']>;

/**
 * The host's Places (page 48, board 13; only the host gets it): the place being played with its answer, which only
 * the host sees, Swap this place and Skip it, then the places to come with Swap and Remove. Skip gives nobody points;
 * Swap of the place being played starts it again with another place from the pack.
 */
export function GeoHostPlaces({ stage, places, disabled, send, streetFails = [], players = 0 }: {
  stage: Stage; places: Places; disabled: boolean; send: (type: string, body: Record<string, unknown>) => void; streetFails?: string[]; players?: number;
}) {
  const g = useTexts('where-in-the-world'); const language = useLanguage();
  const name = (place: GeoPlaceView) => place.names?.[language as 'en'] ?? place.name;
  const act = (action: 'swap' | 'skip' | 'remove' | 'still', index: number) => send('stage.geoPlaces', { stageRunId: stage.id, action, index });
  const count = stage.minigame?.geoPlace?.count ?? places.coming.length + 1;
  const current = places.current;
  return <section className="geo-host-places" aria-label={g('hpTitle')}>
    <p className="geo-host-places-head"><strong>{g('hpTitle')}</strong><span>{g('hpOf', { n: current.index + 1, count })}</span></p>
    {/* Street view not loading for some phones (page 48, board 14): they have its still photo; one tap gives it to everyone. */}
    {places.street && streetFails.length > 0 ? <div className="geo-host-places-now is-warn" role="status">
      <p className="geo-host-places-warn"><Icon name="image" size={16} /><span><strong>{g('hpStreetFails', { count: streetFails.length, total: Math.max(players, streetFails.length) })}</strong><small>{g('hpStreetFailsText')}</small></span></p>
      <div className="geo-host-places-place"><Thumb place={current} />
        <span className="geo-host-places-name"><strong>{name(current)}</strong><small><Icon name="eye" size={13} />{g('onlyYou')}</small></span></div>
      <div className="geo-host-places-actions">
        <button type="button" className="hr-button" disabled={disabled} onClick={() => act('still', current.index)}><Icon name="image" size={15} />{g('hpStill')}</button>
        {current.swap && <button type="button" className="hr-button" disabled={disabled} onClick={() => act('swap', current.index)}><Icon name="shuffle" size={15} />{g('hpSwap')}</button>}
      </div>
    </div> : <div className="geo-host-places-now">
      <div className="geo-host-places-place">
        <Thumb place={current} />
        <span className="geo-host-places-name"><strong>{name(current)}</strong><small><Icon name="eye" size={13} />{g('onlyYou')}</small></span>
      </div>
      <div className="geo-host-places-actions">
        {current.swap && <button type="button" className="hr-button" disabled={disabled} onClick={() => act('swap', current.index)}><Icon name="shuffle" size={15} />{g('hpSwap')}</button>}
        {places.skippable && <button type="button" className="hr-button" disabled={disabled} onClick={() => act('skip', current.index)}><Icon name="chevron-right" size={15} />{g('hpSkip')}</button>}
      </div>
    </div>}
    {places.coming.length > 0 && <>
      <p className="geo-host-places-label">{g('hpComing')}</p>
      <ol className="geo-host-places-list">{places.coming.map(place => { const [title, sub] = splitName(name(place));
        return <li key={place.index}>
          <span className="geo-host-places-number">{place.index + 1}</span>
          <Thumb place={place} />
          <span className="geo-host-places-name"><strong>{title}</strong>{sub && <small>{sub}</small>}</span>
          {place.swap && <button type="button" className="geo-host-places-icon" disabled={disabled} aria-label={g('hpSwapOne', { name: title })} title={g('hpSwapOne', { name: title })} onClick={() => act('swap', place.index)}><Icon name="shuffle" size={16} /></button>}
          {place.remove && <button type="button" className="geo-host-places-icon is-danger" disabled={disabled} aria-label={g('hpRemoveOne', { name: title })} title={g('hpRemoveOne', { name: title })} onClick={() => act('remove', place.index)}><Icon name="trash-2" size={16} /></button>}
        </li>; })}</ol>
    </>}
    {places.live && <p className="geo-host-places-note">{g('hpLive')}</p>}
    <p className="geo-host-places-note">{g('hpNote')}</p>
  </section>;
}

/** A place's small map with its spot in the middle. */
function Thumb({ place }: { place: GeoPlaceView }) {
  return <PlacesWorld className="geo-host-places-thumb" width={900} box={[44, 34]} center={place.at}>
    {at => <i className="geo-host-places-dot" style={at(place.at)} />}</PlacesWorld>;
}

/** “Cape Town, South Africa” as the name and the country under it. */
function splitName(name: string): [string, string | null] {
  const at = name.lastIndexOf(', ');
  return at > 0 ? [name.slice(0, at), name.slice(at + 2)] : [name, null];
}
