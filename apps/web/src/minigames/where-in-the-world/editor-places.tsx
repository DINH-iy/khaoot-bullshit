import { useEffect, useId, useRef, useState } from 'react';
import { countryName, geoAnswerName, geoRounds, GeoPlaceHitSchema, GeoPlaceSchema, MAX_GEO_PLACES, PACK_SOURCES, PlaceSummarySchema, GeoRoundSchema, GEO_PHOTOS_PER_PLAYER, GeoFindReplySchema, packSourceCredit, type GeoFound,
  type GeoPlayersPhotos, type GeoAnswer, type GeoPlaceHit, type GeoPoint, type GeoRound, type MinigameSettings, type PackArea, type PackDraw, type PackLevel, type PlacePackKey } from '@party/contracts';
import { z } from 'zod';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { Icon } from '../../presentation/icons.js';
import { roomApi } from '../../room/api.js';
import { Segmented } from '../../editor/controls/segmented.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { PHONE, useMatches } from '../../editor/shell/bar-model.js';
import { PlacesWorld } from './places-world.js';
import { PlacePicks, areaFor } from './place-picks.js';
import { countFor } from './pack-counts.js';
import { GameMap, type MapApi, type MapCamera } from '../../maps/game-map.js';
import './editor-places.css';

type Settings = MinigameSettings<'where-in-the-world'>;
type Tab = 'pack' | 'surprise' | 'hand' | 'photos';
/** A row of the list: the round to save, and what the editor knows about it (a photo's own place, a pack place's level). */
interface Row { key: string; round: GeoRound; level?: 1 | 2 | 3; lookup?: 'pending' | 'found' | 'none' | 'failed'; photo?: { at: GeoPoint | null; town: { at: GeoPoint; name: string } | null; file: string } }
const DrawReplySchema = z.object({ available: z.number(), places: z.array(z.object({ round: GeoRoundSchema, summary: PlaceSummarySchema })) });
const PhotoReplySchema = z.object({ media: z.object({ id: z.string().uuid() }), at: z.object({ lat: z.number(), lon: z.number() }).nullable(), country: z.string().nullable(),
  town: PlaceSummarySchema.nullable() });
const HitsSchema = z.array(GeoPlaceHitSchema);
let rowKeys = 0;
/** The Places window's map at the start: the whole world in its 600 px box. */
const WHOLE_WORLD: MapCamera = { center: { lat: 30, lon: 10 }, zoom: 0.25 };
const CITY_PACKS = new Set<PlacePackKey>(['world-cities', 'capitals', 'netherlands']);
const rowOf = (round: GeoRound, photo?: Row['photo']): Row => ({ key: `r${rowKeys++}`, round, ...(photo ? { photo } : {}) });

/** “Kyoto, Japan” → Kyoto and Japan (the row's two lines). */
function nameLines(answer: GeoAnswer, language: string, fallback: string) {
  const name = geoAnswerName(answer, language) ?? '';
  const cut = name.lastIndexOf(', ');
  return cut > 0 ? [name.slice(0, cut), name.slice(cut + 2)] : [name || fallback, ''];
}

/** The scene's places in short, on the Game tab and in the set-up window (board 02 and 06): a small map, how many, from where, Choose places. */
export function GeoPlacesCard({ settings, onSettings }: { settings: Settings; onSettings: (next: Settings, field: string) => void }) {
  const g = useTexts('where-in-the-world');
  const [open, setOpen] = useState(false);
  const rounds = settings.draw?.live || (settings.players && !settings.places?.length) ? [] : geoRounds(settings);
  const count = settings.draw?.live ? settings.draw.count : rounds.length;
  const from = settings.draw ? g(`plPack_${settings.draw.pack}` as never) : settings.players || rounds.some(round => round.from === 'photo') ? g('plTabPhotos') : g('plByHand');
  return <div className="places-card">
    <PlacesWorld className="places-card-map" width={78} box={[64, 48]} offset={[-7, -13]}>
      {place => rounds.map((round, index) => <i key={index} className="places-dot" style={place(round.answer.at)} />)}
    </PlacesWorld>
    <span className="places-card-text"><strong>{settings.players && !count ? g('plPlayersCard') : g(count === 1 ? 'plOnePlace' : 'plPlaces', { count })}</strong><small>{settings.draw?.live ? g('plLiveFrom', { pack: from }) : from}</small></span>
    <button type="button" className="ui-press" aria-haspopup="dialog" onClick={() => setOpen(true)}>{g('plChoose')}</button>
    {open && <PlacesDialog settings={settings} onCancel={() => setOpen(false)} onApply={next => { setOpen(false); onSettings(next, 'places'); }} />}
  </div>;
}

function PlacesDialog({ settings, onCancel, onApply }: { settings: Settings; onCancel: () => void; onApply: (next: Settings) => void }) {
  const g = useTexts('where-in-the-world'); const language = useLanguage(); const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  const start = settings.draw?.live ? [] : geoRounds(settings);
  const [tab, setTab] = useState<Tab>(settings.surprise ? 'surprise' : settings.draw ? 'pack' : settings.players || start.some(round => round.from === 'photo') ? 'photos' : 'hand');
  // A scene of players' photos only keeps a stand-in answer, no places of its own.
  const [rows, setRows] = useState<Row[]>(() => settings.players && !settings.places?.length ? [] : start.map(round => rowOf(round)));
  const [pack, setPack] = useState<PlacePackKey>(settings.draw?.pack ?? 'world-cities');
  // Surprise me (page 43, board 05): a pack whose places each get a real photo, from the sources switched on.
  const packLike = tab === 'pack' || tab === 'surprise';
  const [sources, setSources] = useState({ mapillary: settings.surprise?.mapillary !== false, commons: settings.surprise?.commons !== false, google: settings.surprise?.google !== false });
  // Street view (page 45) or Surprise me: each place's street or photo is looked up here, never in the room.
  const lookup: 'street' | 'surprise' | null = tab === 'surprise' ? 'surprise' : settings.clue === 'street' && tab !== 'photos' ? 'street' : null;

  const [level, setLevel] = useState<PackLevel>(settings.draw?.level ?? 'medium');
  const [area, setArea] = useState<PackArea | undefined>(settings.draw?.area);
  const [liveChoice, setLive] = useState(settings.draw?.live === true);
  const finder = useFinder(lookup, sources, language);
  const [count, setCount] = useState(settings.draw?.count ?? Math.max(1, start.length || 8));
  const [selected, setSelected] = useState(0);
  const live = liveChoice && !lookup;
  const [busy, setBusy] = useState(false); const [problem, setProblem] = useState<string | null>(null);
  const [pinFor, setPinFor] = useState<string | null>(null);
  const [photoAnswer, setPhotoAnswer] = useState<'spot' | 'town'>('spot');
  // Players add their own photos in the lobby (page 42): how many each, and when the screens say whose it is.
  const [players, setPlayers] = useState<GeoPlayersPhotos | null>(settings.players ?? null);
  // What the author chose, against how it stood when they first touched the window: places drawn on opening and photos looked up are not their work.
  const picked = JSON.stringify([tab, pack, level, area, liveChoice, count, sources, players, rows.map(row => [row.round.answer, row.round.kept])]);
  const [touched, setTouched] = useState(false); const [before, setBefore] = useState(picked);
  if (!touched && before !== picked) setBefore(picked);

  /** Draws places for the rows not kept (and up to `wanted` rows), from the pack as chosen. */
  const draw = async (wanted: number, keep: Row[], choice = { pack, level, area }) => {
    setBusy(true); setProblem(null);
    try {
      const need = Math.max(0, wanted - keep.length);
      const reply = need === 0 ? null : DrawReplySchema.parse(await roomApi<unknown>('/api/host/geo/packs/draw', {
        pack: choice.pack, level: choice.level, ...(areaFor(choice.pack, choice.area) ? { area: areaFor(choice.pack, choice.area) } : {}), count: need, language,
        exclude: [...keep, ...rows].flatMap(row => row.round.packId ? [row.round.packId] : []) }));
      setRows([...keep, ...(reply?.places ?? []).map(place => ({ ...rowOf(place.round), level: place.summary.level }))].slice(0, wanted));
      // Too few in the pack itself is said under the fields already (place-picks.tsx); this is for places taken by the list.
      if (reply && reply.places.length < need && countFor(choice.pack, areaFor(choice.pack, choice.area), choice.level) >= wanted) setProblem(reply.available === 1 ? g('plFewerOne') : g('plFewer', { count: reply.available }));
    } catch { setProblem(g('plDrawFailed')); } finally { setBusy(false); }
  };
  const drawOthers = () => void draw(count, rows.filter(row => row.round.kept));
  /** Another place from the pack in this row's spot (the phone's dice, board 43/09). */
  const redrawOne = async (key: string) => {
    setBusy(true); setProblem(null);
    try {
      const reply = DrawReplySchema.parse(await roomApi<unknown>('/api/host/geo/packs/draw', { pack, level, ...(areaFor(pack, area) ? { area: areaFor(pack, area) } : {}), count: 1, language,
        exclude: rows.flatMap(row => row.round.packId ? [row.round.packId] : []) }));
      const place = reply.places[0];
      if (place) setRows(current => current.map(row => row.key === key ? { ...rowOf(place.round), level: place.summary.level } : row));
      else setProblem(reply.available === 1 ? g('plFewerOne') : g('plFewer', { count: reply.available }));
    } catch { setProblem(g('plDrawFailed')); } finally { setBusy(false); }
  };
  const choose = (change: Partial<{ pack: PlacePackKey; level: PackLevel; area: PackArea | undefined }>) => {
    const next = { pack, level, area, ...change };
    setPack(next.pack); setLevel(next.level); setArea(next.area);
    void draw(count, rows.filter(row => row.round.kept), next);
  };
  const changeCount = (next: number) => {
    const value = Math.max(1, Math.min(MAX_GEO_PLACES, next)); setCount(value);
    if (value < rows.length) setRows(rows.slice(0, value)); else if (packLike) void draw(value, rows);
  };
  // A live draw shows a few examples; the first time the pack tab opens with no places, it draws them.
  useEffect(() => { if (packLike && rows.length === 0) void draw(live ? Math.min(4, count) : count, []); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Each place without its street or photo yet is looked up; a pack place with none nearby is drawn again (board 43/05).
  const redraws = useRef(0);
  useEffect(() => {
    if (!lookup || !finder.keys.mapillary && !finder.keys.google && lookup === 'street') return;
    const wanted = rows.filter(row => !row.lookup && !hasFound(row, lookup));
    if (!wanted.length) return;
    const keys = new Set(wanted.map(row => row.key));
    setRows(current => current.map(row => keys.has(row.key) ? { ...row, lookup: 'pending' } : row));
    void finder.find(wanted.map(row => row.round.answer.at)).then(found => {
      const byKey = new Map(wanted.map((row, index) => [row.key, found[index] ?? null]));
      setRows(current => current.map(row => { if (!byKey.has(row.key)) return row; const hit = byKey.get(row.key);
        return hit === 'failed' ? { ...row, lookup: 'failed' } : hit ? { ...row, round: withFound(row.round, hit, lookup), lookup: 'found' } : { ...row, lookup: 'none' }; }));
      for (const row of wanted) if (byKey.get(row.key) === null && row.round.from === 'pack' && redraws.current < 40) { redraws.current++; void redrawOne(row.key); }
    }).catch(() => { setProblem(g('plFindFailed')); setRows(current => current.map(row => keys.has(row.key) ? { ...row, lookup: 'failed' } : row)); });
  }, [lookup, rows, finder.keys.mapillary, finder.keys.google]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (key: string, change: (row: Row) => Row) => setRows(current => current.map(row => row.key === key ? change(row) : row));
  const remove = (key: string) => { setRows(current => current.filter(row => row.key !== key)); setCount(value => Math.max(1, value - 1)); };
  const add = (round: GeoRound) => { if (rows.length >= MAX_GEO_PLACES) return; setRows(current => [...current, rowOf(round)]); setSelected(rows.length); setCount(rows.length + 1); };
  /** A place found by search: added, and the map flies there to fine-tune it. */
  const found = (round: GeoRound) => { add(round); if (!phone) flyTo(round.answer.at); };
  /** A moved pin forgets the street or photo found at its old spot, so it is looked up again where it now is. */
  const move = (index: number, at: GeoPoint) => setRows(current => current.map((row, position) => {
    if (position !== index) return row;
    const moved = { ...row.round, answer: { ...row.round.answer, at }, from: row.round.from === 'pack' ? 'hand' : row.round.from ?? 'hand' } as GeoRound;
    if (!lookup) return { ...row, round: moved };
    const { street, credit, picture, ...rest } = moved;
    const keep = !street && !credit && picture ? { picture } : {};
    const { lookup: _lookup, ...unlooked } = row;
    return { ...unlooked, round: { ...rest, ...keep } as GeoRound };
  }));

  const apply = async () => {
    const { places: _places, draw: _draw, players: _players, surprise: _surprise, spares: _spares, ...base } = settings;
    // Spare places for the host's Swap, found now (owner, 23 Dec 2026: no lookups during a game).
    const spares = lookup && packLike ? await finder.spares({ pack, level, area: areaFor(pack, area) }, rows.flatMap(row => row.round.packId ? [row.round.packId] : [])) : [];
    const rest = { ...base, ...(tab === 'surprise' ? { surprise: sources } : {}), ...(spares.length ? { spares } : {}) };
    if (tab === 'surprise' && rest.clue && rest.clue !== 'photo') delete rest.clue;
    if (packLike && live) {
      const drawn: PackDraw = { pack, level, ...(areaFor(pack, area) ? { area: areaFor(pack, area)! } : {}), count, live: true };
      onApply({ ...rest, answer: rows[0]?.round.answer ?? settings.answer, draw: drawn, clue: settings.clue ?? 'name' }); return;
    }
    const places = rows.map(row => { const { kept, ...round } = row.round; return kept ? { ...round, kept } : round; });
    const fromPlayers = tab === 'photos' && players ? { players } : {};
    if (!places.length && fromPlayers.players) { onApply({ ...rest, ...fromPlayers }); return; }
    if (!places.length) return;
    onApply({ ...rest, answer: places[0]!.answer, places, ...fromPlayers, ...(packLike ? { draw: { pack, level, ...(areaFor(pack, area) ? { area: areaFor(pack, area)! } : {}), count: places.length } } : {}) });
  };

  const tabs: { key: Tab; icon: 'package' | 'hand' | 'camera' | 'image'; label: string }[] = [
    { key: 'hand', icon: 'hand', label: g('plTabHand') }, { key: 'pack', icon: 'package', label: g('plTabPack') },
    { key: 'surprise', icon: 'camera', label: g('plTabSurprise') }, { key: 'photos', icon: 'image', label: g('plTabPhotos') }];
  const examples = packLike && live;
  // The game's own map (flat), so a pin can be put precisely down to the street.
  const mapApi = useRef<MapApi | null>(null);
  const flyTo = (at: GeoPoint, zoom = 12) => mapApi.current?.flyTo({ center: at, zoom: Math.max(zoom, mapApi.current.camera().zoom) });
  const indexOf = (key: string) => rows.findIndex(row => row.key === key);
  const pinning = rows.find(row => row.key === pinFor);
  const phone = useMatches(PHONE); const [options, setOptions] = useState(false);
  const gameName = useTexts('editor-catalog')('where-in-the-world');
  const canApply = !busy && !finder.busy && !(lookup && rows.some(row => row.lookup !== 'found' && !(lookup === 'street' && row.round.street) && !(lookup === 'surprise' && row.round.credit))) && (examples || rows.length > 0 || (tab === 'photos' && players !== null)) && !rows.some(row => row.photo && !row.photo.at);
  const credit = packLike && packSourceCredit(PACK_SOURCES[pack]) ? g('plCredit', { source: packSourceCredit(PACK_SOURCES[pack])! }) : null;
  const tabBar = <div className="places-tabs" role="tablist" aria-label={g('plFrom')}>{tabs.map(entry => <button key={entry.key} type="button" role="tab" aria-selected={tab === entry.key}
    className="ui-press" title={entry.label} onClick={() => setTab(entry.key)}><Icon name={entry.icon} size={14} /><span>{entry.label}</span></button>)}</div>;
  // Find photos from (board 43/05): Mapillary and Wikimedia Commons; Google Street View comes later (owner, 22 Dec 2026).
  const surpriseChoice = <div className="places-sources"><span className="places-sources-label">{g('plFindFrom')}</span>
    <SwitchRow label={g('plSrcMapillary')} hint={g('plSrcMapillaryHint')} on={sources.mapillary && finder.keys.mapillary} disabled={!finder.keys.mapillary} {...(!finder.keys.mapillary ? { locked: g('plNeedsKey') } : {})}
      onChange={on => { setSources(current => ({ ...current, mapillary: on })); setRows(current => current.map(row => row.lookup === 'none' ? { ...row, lookup: undefined } : row) as Row[]); }} surface={phone ? 'phone' : 'desktop'} />
    <SwitchRow label={g('plSrcCommons')} hint={g('plSrcCommonsHint')} on={sources.commons}
      onChange={on => { setSources(current => ({ ...current, commons: on })); setRows(current => current.map(row => row.lookup === 'none' ? { ...row, lookup: undefined } : row) as Row[]); }} surface={phone ? 'phone' : 'desktop'} />
    {/* Google Street View (owner, 24 Dec 2026): asked first when the owner's key is set. */}
    <SwitchRow label={g('plSrcGoogle')} hint={g('plSrcGoogleHint')} on={sources.google && finder.keys.google} disabled={!finder.keys.google} {...(!finder.keys.google ? { locked: g('plNeedsKey') } : {})}
      onChange={on => { setSources(current => ({ ...current, google: on })); setRows(current => current.map(row => row.lookup === 'none' ? { ...row, lookup: undefined } : row) as Row[]); }} surface={phone ? 'phone' : 'desktop'} />
  </div>;
  const packPicks = <>
    <PlacePicks pack={pack} level={level} area={area} want={count} onChoose={choose}
      drawButton={!phone && <button type="button" className="ui-press places-draw" disabled={busy || examples} onClick={drawOthers}><Icon name="shuffle" size={15} />{g('plDrawOthers')}</button>} />
    {lookup ? <p className="hint"><Icon name="info" size={14} /> {g(lookup === 'street' ? 'plStreetNow' : 'plSurpriseNow')}</p> : <Segmented label={g('plWhen')} value={live ? 'live' : 'now'} onChange={value => { setLive(value === 'live'); if (value === 'live') void draw(Math.min(4, count), []); else void draw(count, []); }}
      choices={[{ value: 'now', label: g('plNow') }, { value: 'live', label: g('plLive') }]} />}
    {tab === 'surprise' && surpriseChoice}
    {lookup && !finder.keys.mapillary && !finder.keys.google && <p className="hint warn" role="status">{g(lookup === 'street' ? 'plNoKeyStreet' : 'plNoKeySurprise')}</p>}
  </>;
  const photoChoice = <Segmented label={g('plPhotoAnswer')} value={photoAnswer} onChange={value => { setPhotoAnswer(value as 'spot' | 'town'); setRows(current => current.map(row => photoRound(row, value as 'spot' | 'town'))); }}
    choices={[{ value: 'spot', label: g('plPhotoSpot') }, { value: 'town', label: g('plPhotoTown') }]} />;
  const playersChoice = <div className="places-players">
    <SwitchRow label={g('plPlayersAdd')} hint={g('plPlayersHint')} on={players !== null} onChange={on => setPlayers(on ? {} : null)} surface={phone ? 'phone' : 'desktop'} />
    {players && <>
      <Segmented label={g('plPlayersOwner')} value={players.owner ?? 'after'} onChange={value => { const { owner: _owner, ...base } = players; setPlayers(value === 'after' ? base : { ...base, owner: value }); }}
        choices={[{ value: 'after', label: g('plOwnerAfter') }, { value: 'now', label: g('plOwnerNow') }, { value: 'never', label: g('plOwnerNever') }]} />
      <Segmented label={g('plPlayersMax')} value={String(players.max ?? GEO_PHOTOS_PER_PLAYER.standard)} onChange={value => setPlayers({ ...players, max: Number(value) })}
        choices={Array.from({ length: GEO_PHOTOS_PER_PLAYER.max }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))} />
    </>}
  </div>;
  /** “Photo: Mapillary · @kenji_t”, “No street nearby”, or Looking… (board 43/05). */
  const foundLine = (row: Row, kind: 'street' | 'surprise') => row.lookup === 'pending' ? g('plLooking') : row.lookup === 'failed' ? g('plLookupFailed')
    : row.lookup === 'none' ? g(kind === 'street' ? 'plNoStreet' : 'plNoPhoto')
    : kind === 'street' && row.round.street ? g('plStreetBy', { by: [row.round.street.credit.source === 'google' ? 'Google Street View' : 'Mapillary', row.round.street.credit.by].filter(Boolean).join(' · ') })
    : row.round.credit ? g(row.round.credit.source === 'commons' ? 'plLandmarkBy' : 'plPhotoBy', { by: [row.round.credit.source === 'commons' ? 'Wikimedia Commons' : row.round.credit.source === 'google' ? 'Google Street View' : 'Mapillary', row.round.credit.by].filter(Boolean).join(' · ') }) : null;
  const pinDialog = pinning && <PinDialog row={pinning} onCancel={() => setPinFor(null)} onPlace={answer => { update(pinning.key, row => ({ ...row, round: { ...row.round, answer }, photo: { ...row.photo!, at: answer.at } })); setPinFor(null); }} />;

  // On a phone (board 43/09): a page of its own. Back keeps the changes, as every phone editor page does; Change opens where the places come from.
  if (phone) {
    const source = packLike ? g('plFromPack', { pack: g(`plPack_${pack}` as never) }) : tab === 'photos' ? g('plTabPhotos') : g('plByHand');
    const shown = examples ? count : rows.length;
    const detail = packLike ? [typeof area === 'object' ? countryName(area.country, language as never) : area ? g(`plArea_${area}` as never) : g('plEverywhere'),
      g(`plLevel_${level}` as never), live ? g(count === 1 ? 'plLiveCountOne' : 'plLiveCount', { count }) : g(shown === 1 ? 'plOneRound' : 'plRounds', { count: shown })]
      : [g(shown === 1 ? 'plOneRound' : 'plRounds', { count: shown })];
    const close = () => { if (canApply) apply(); else onCancel(); };
    return <dialog ref={dialog} className="places-dialog is-phone" aria-labelledby={id} onCancel={event => { event.preventDefault(); close(); }}>
      <header><button type="button" className="places-back ui-press" aria-label={g('plBack')} title={g('plBack')} onClick={close}><Icon name="chevron-left" size={20} /></button>
        <span className="places-phone-title"><h2 id={id}>{gameName}</h2><small>{g('plTitle')}</small></span></header>
      <div className="places-phone-body">
        <div className="places-source">
          <span className="places-source-icon" aria-hidden="true">{packLike ? '🌍' : <Icon name={tab === 'photos' ? 'camera' : 'hand'} size={18} />}</span>
          <span className="places-source-text"><b>{source}</b><small>{detail.filter(Boolean).join(' · ')}</small></span>
          <button type="button" className="ui-press" aria-expanded={options} onClick={() => setOptions(value => !value)}>{g(options ? 'plDone' : 'plChange')}</button>
        </div>
        {options && <div className="places-options">{tabBar}{packLike ? packPicks : tab === 'photos' ? <>{photoChoice}{playersChoice}<PhotoDrop busy={busy} onFiles={files => void upload(files)} /></> : null}
          {tab !== 'photos' && !examples && <PlaceSearch disabled={rows.length >= MAX_GEO_PLACES} onPick={add} />}{credit && <small className="places-credit">{credit}</small>}</div>}
        {examples && <p className="places-live" role="note"><Icon name="dices" size={16} /><span><strong>{g('plLiveTitle')}</strong>{g('plLiveText')}</span></p>}
        {rows.length > 0 && <ol className="places-phone-rows">{rows.map(row => {
          const [name = '', country = ''] = nameLines(row.round.answer, language, g('plDropped'));
          const full = [name, country].filter(Boolean).join(', ');
          const kind = g(row.round.answer.kind === 'city' || (row.round.from === 'pack' && CITY_PACKS.has(pack)) ? 'kindCity' : row.round.answer.kind === 'country' || (row.round.from === 'pack' && pack === 'countries') ? 'kindCountry' : 'kindSpot');
          const rowLevel = row.level ? (['easy', 'medium', 'hard'] as const)[row.level - 1]! : row.round.from === 'pack' && level !== 'mixed' ? level : null;
          const sub = row.photo ? (row.photo.at ? g('plFoundIn', { place: full }) : g('plNoLocation')) : lookup && foundLine(row, lookup) ? foundLine(row, lookup)! : [kind, rowLevel ? g(`plLevel_${rowLevel}`) : null].filter(Boolean).join(' · ');
          return <li key={row.key}>
            {stillOf(row.round) ? <img className="places-phone-photo" src={stillOf(row.round)!} alt="" />
              : <PlacesWorld className="places-phone-map" width={540} box={[52, 34]} center={row.round.answer.at}>{place => <i className="places-dot" style={place(row.round.answer.at)} />}</PlacesWorld>}
            <span className="places-row-name"><b>{full}</b><small data-tone={row.photo && !row.photo.at ? 'warn' : undefined}>{sub}</small></span>
            {examples ? <span className="places-example">{g('plExample')}</span>
              : row.photo && !row.photo.at ? <button type="button" className="ui-press places-drop-pin" onClick={() => setPinFor(row.key)}><Icon name="map-pin" size={14} />{g('plDropPin')}</button>
              : row.round.from === 'pack' ? <button type="button" className="places-icon ui-press" disabled={busy} aria-label={g('plRedrawOne', { name: full })} title={g('plRedrawOne', { name: full })}
                onClick={() => void redrawOne(row.key)}><Icon name="dice" size={20} /></button>
              : <button type="button" className="places-icon places-trash ui-press" aria-label={g('plRemove', { name })} title={g('plRemove', { name })} onClick={() => remove(row.key)}><Icon name="trash-2" size={18} /></button>}
          </li>; })}</ol>}
        {problem && <p className="hint warn" role="status">{problem}</p>}
      </div>
      <footer>
        {packLike && <button type="button" className="places-phone-again ui-press" disabled={busy || examples} onClick={drawOthers}><Icon name="dice" size={18} />{g('plDrawAll')}</button>}
        <button type="button" className="places-phone-add ui-press" disabled={busy || rows.length >= MAX_GEO_PLACES}
          onClick={() => { if (packLike) changeCount(count + 1); else setOptions(true); }}><Icon name="plus" size={18} />{g('plAddRound')}</button>
      </footer>
      {pinDialog}
    </dialog>;
  }

  return <dialog ref={dialog} className="places-dialog" data-unsaved={(touched && picked !== before) || undefined} aria-labelledby={id} onCancel={event => { event.preventDefault(); onCancel(); }}
    onPointerDownCapture={() => setTouched(true)} onKeyDownCapture={() => setTouched(true)}>
    <header><Icon name="globe" size={18} /><h2 id={id}>{g('plTitle')}</h2>
      <button type="button" className="places-close" aria-label={g('plClose')} title={g('plClose')} onClick={onCancel}><Icon name="x" size={18} /></button></header>
    <div className="places-body">
      <div className="places-left">
        {tabBar}
        {tab === 'photos' ? <PhotoDrop busy={busy} onFiles={files => void upload(files)} />
          : <div className="places-map-wrap">
            <GameMap view="flat" className="places-map" label={g('plMapLabel')} pinSize={[26, 34]} initial={WHOLE_WORLD} names
              pins={rows.map((row, index) => ({ id: row.key, at: row.round.answer.at, color: index === selected ? '#ffc53d' : '#b9a8ff', label: String(index + 1), own: !examples }))}
              dragPin={examples ? null : true} onPinMove={(at, key) => { const index = indexOf(key); if (index >= 0) { move(index, at); setSelected(index); } }}
              onPinTap={key => { const index = indexOf(key); if (index >= 0) setSelected(index); }}
              onTap={!examples && rows.length < MAX_GEO_PLACES ? at => add({ answer: { kind: 'spot', at }, from: 'hand' }) : () => undefined}
              onReady={api => { mapApi.current = api; }} />
            {!examples && <span className="places-map-hint"><Icon name="pointer" size={14} />{g('plMapHintHand')}</span>}
            <ZoomButtons api={mapApi} />
          </div>}
        {packLike && packPicks}
        {tab === 'photos' && <>{photoChoice}{playersChoice}</>}
      </div>
      <div className="places-right">
        <div className="places-count"><span>{g(examples ? (count === 1 ? 'plLiveCountOne' : 'plLiveCount') : rows.length === 1 ? 'plInOrderOne' : 'plInOrder', { count: examples ? count : rows.length })}</span>
          {packLike && <span className="places-stepper">
            <button type="button" className="ui-press" aria-label={g('plLess')} disabled={count <= 1 || busy} onClick={() => changeCount(count - 1)}><Icon name="minus" size={14} /></button>
            <b>{count}</b>
            <button type="button" className="ui-press" aria-label={g('plMore')} disabled={count >= MAX_GEO_PLACES || busy} onClick={() => changeCount(count + 1)}><Icon name="plus" size={14} /></button></span>}</div>
        {tab !== 'photos' && !examples && <PlaceSearch disabled={rows.length >= MAX_GEO_PLACES} onPick={found} />}
        {examples && <p className="places-live" role="note"><Icon name="dices" size={16} /><span><strong>{g('plLiveTitle')}</strong>{g('plLiveText')}</span></p>}
        <ol className="places-rows">{rows.map((row, index) => {
          const [name = '', country = ''] = nameLines(row.round.answer, language, g('plDropped'));
          return <li key={row.key} data-selected={index === selected || undefined} onClick={() => { setSelected(index); flyTo(row.round.answer.at, 5); }}>
            <span className="places-row-number">{index + 1}</span>
            {stillOf(row.round) && <img className="places-row-photo" src={stillOf(row.round)!} alt="" />}
            <PlacesWorld className="places-row-map" width={432} box={[48, 32]} center={row.round.answer.at}>
              {place => <i className="places-dot" style={place(row.round.answer.at)} />}</PlacesWorld>
            <span className="places-row-name"><b>{name}</b>
              <small data-tone={(row.photo && !row.photo.at) || row.lookup === 'none' || row.lookup === 'failed' ? 'warn' : row.photo ? 'ok' : undefined}>
                {row.photo ? (row.photo.at ? g('plFoundIn', { place: [name, country].filter(Boolean).join(', ') }) : g('plNoLocation')) : lookup ? foundLine(row, lookup) ?? country : country}</small></span>
            {examples ? <span className="places-example">{g('plExample')}</span>
              : row.photo && !row.photo.at ? <button type="button" className="ui-press places-drop-pin" onClick={() => setPinFor(row.key)}><Icon name="map-pin" size={14} />{g('plDropPin')}</button>
              : packLike && <button type="button" className="places-icon" aria-pressed={row.round.kept === true} aria-label={g(row.round.kept ? 'plUnlock' : 'plLock', { name })} title={g(row.round.kept ? 'plKept' : 'plRedrawn')}
                onClick={event => { event.stopPropagation(); update(row.key, current => { const { kept, ...round } = current.round; return { ...current, round: kept ? round : { ...round, kept: true } }; }); }}>
                <Icon name={row.round.kept ? 'lock' : 'shuffle'} size={16} /></button>}
            {row.lookup === 'failed' && <button type="button" className="places-icon" aria-label={g('plTryAgain')} title={g('plTryAgain')}
              onClick={event => { event.stopPropagation(); setProblem(null); update(row.key, ({ lookup: _lookup, ...current }) => current); }}><Icon name="rotate-cw" size={16} /></button>}
            {!examples && <button type="button" className="places-icon places-trash" aria-label={g('plRemove', { name })} title={g('plRemove', { name })}
              onClick={event => { event.stopPropagation(); remove(row.key); }}><Icon name="trash-2" size={16} /></button>}
          </li>; })}</ol>
        {settings.clue === 'text' && !examples && rows[selected] && <label className="places-riddle">{g('plRiddleFor', { number: selected + 1 })}
          <textarea rows={2} maxLength={240} value={rows[selected]!.round.text ?? ''} placeholder={g('plRiddlePlaceholder')}
            onChange={event => { const text = event.currentTarget.value; update(rows[selected]!.key, row => { const { text: _text, ...round } = row.round; return { ...row, round: text.trim() ? { ...round, text } : round }; }); }} /></label>}
        {settings.count?.ask === 'own' && !examples && rows[selected] && (() => { const row = rows[selected]!; const number = row.round.number;
          const setNumber = (next: { question?: string | undefined; value?: number }) => update(row.key, current => { const { number: _number, ...round } = current.round;
            const merged = { value: next.value ?? current.round.number?.value ?? 0, ...('question' in next ? (next.question ? { question: next.question } : {}) : current.round.number?.question ? { question: current.round.number.question } : {}), ...(current.round.number?.source ? { source: current.round.number.source } : {}) };
            return { ...current, round: merged.question || merged.value ? { ...round, number: merged } : round }; });
          return <div className="places-own">
            <label>{g('plOwnQuestion', { number: selected + 1 })}<input type="text" maxLength={160} value={number?.question ?? ''} placeholder={g('askOwnFallback')}
              onChange={event => setNumber({ question: event.currentTarget.value.trim() ? event.currentTarget.value : undefined })} /></label>
            <label>{g('plOwnNumber')}<input type="number" inputMode="decimal" value={number?.value ?? ''} onChange={event => setNumber({ value: Number(event.currentTarget.value) || 0 })} /></label>
          </div>; })()}
        {problem && <p className="hint warn" role="status">{problem}</p>}
        {examples && <p className="hint"><Icon name="info" size={14} /> {g('plLiveHost')}</p>}
      </div>
    </div>
    <footer><span>{g(tab === 'photos' ? 'plFootPhotos' : tab === 'hand' ? 'plFootHand' : examples ? 'plFootLive' : 'plFootPack')}
      {credit && <small className="places-credit">{credit}</small>}</span>
      <button type="button" className="places-cancel ui-press" onClick={onCancel}>{g('plCancel')}</button>
      <button type="button" className="places-apply ui-press" data-popup-save disabled={!canApply} onClick={apply}>{g('plApply')}</button></footer>
    {pinDialog}
  </dialog>;

  async function upload(files: File[]) {
    setBusy(true); setProblem(null);
    try {
      for (const file of files.slice(0, MAX_GEO_PLACES - rows.length)) {
        const response = await fetch('/api/host/geo/photo', { method: 'POST', credentials: 'same-origin', headers: { 'x-party-request': '1', 'content-type': 'application/octet-stream' }, body: file });
        const reply = await response.json().catch(() => null) as { ok?: boolean; data?: unknown } | null;
        if (!reply?.ok) { setProblem(g('plPhotoFailed', { name: file.name })); continue; }
        const photo = PhotoReplySchema.parse(reply.data);
        const town = photo.town ? { at: { lat: photo.town.lat, lon: photo.town.lon }, name: `${photo.town.name}, ${photo.town.country}` } : null;
        const where = photo.country ? countryName(photo.country, language as never) : '';
        const answer: GeoAnswer = { kind: 'spot', at: photo.at ?? { lat: 0, lon: 0 }, ...(town || where ? { name: town?.name ?? where } : {}) };
        const row = rowOf({ answer, picture: { id: photo.media.id }, from: 'photo', ...(photo.country ? { country: photo.country } : {}) }, { at: photo.at, town, file: file.name });
        setRows(current => [...current, photoRound(row, photoAnswer)]);
      }
    } catch { setProblem(g('plDrawFailed')); } finally { setBusy(false); }
  }
}

const hasFound = (row: Row, lookup: 'street' | 'surprise') => lookup === 'street' ? Boolean(row.round.street) : Boolean(row.round.credit);
/**
 * A place with the street or photo found for it, its still as the place's picture. A Google find has no still in the
 * library (Google's terms): the place keeps its panorama as its street, for street view and Surprise me alike.
 */
function withFound(round: GeoRound, found: GeoFound, lookup: 'street' | 'surprise'): GeoRound {
  const { street: _street, credit: _credit, picture: _picture, ...rest } = round;
  if (found.street && 'google' in found.street) return { ...rest, street: { ...found.street, credit: found.credit }, ...(lookup === 'surprise' ? { credit: found.credit } : {}) };
  const picture = found.picture ? { picture: found.picture } : {};
  return lookup === 'street' && found.street ? { ...rest, ...picture, street: { ...found.street, credit: found.credit } } : { ...rest, ...picture, credit: found.credit };
}
/** The place's picture in the editor: its still in the library, or a Google street's first picture (from our server). */
export const stillOf = (round: GeoRound): string | null => round.picture ? `/api/media/${round.picture.id}`
  : round.street && 'google' in round.street ? `/api/host/geo/street-still?pano=${encodeURIComponent(round.street.google)}&heading=${round.street.heading}` : null;

/**
 * The editor's lookups for street view and Surprise me (owner, 23 Dec 2026: only here, never in a room): the server
 * asks Mapillary (with the owner's token) and Wikimedia Commons, keeps a still of each in the library, and says
 * whether there is a Mapillary token at all.
 */
function useFinder(lookup: 'street' | 'surprise' | null, sources: { mapillary: boolean; commons: boolean; google: boolean }, language: string) {
  // Which keys the owner has set (Admin › Street view); assumed set until the server says.
  const [busy, setBusy] = useState(false); const [keys, setKeys] = useState({ mapillary: true, google: true });
  useEffect(() => { if (lookup) void roomApi<{ mapillary: boolean; google?: boolean }>('/api/host/geo/sources').then(data => setKeys({ mapillary: data.mapillary, google: data.google === true })).catch(() => undefined); }, [lookup]);
  /** Each place's street or photo, null with none near it, or 'failed' when the lookup itself went wrong. */
  const find = async (ats: GeoPoint[]): Promise<(GeoFound | null | 'failed')[]> => {
    if (!lookup) return ats.map(() => null);
    const reply = GeoFindReplySchema.parse(await roomApi<unknown>('/api/host/geo/find', { kind: lookup, places: ats.map(at => ({ at })), ...sources }, 'POST', 90_000));
    setKeys({ mapillary: reply.mapillary, google: reply.google === true }); const failed = new Set(reply.failed ?? []);
    return reply.found.map((found, index) => failed.has(index) ? 'failed' : found);
  };
  /** Three spare places from the pack with their street or photo, for the host's Swap. */
  const spares = async (choice: { pack: PlacePackKey; level: PackLevel; area: PackArea | undefined }, exclude: string[]): Promise<GeoRound[]> => {
    if (!lookup) return [];
    setBusy(true);
    try {
      const drawn = DrawReplySchema.parse(await roomApi<unknown>('/api/host/geo/packs/draw', { pack: choice.pack, level: choice.level, ...(choice.area ? { area: choice.area } : {}), count: 5, language, exclude }));
      const found = await find(drawn.places.map(place => place.round.answer.at));
      return drawn.places.flatMap((place, index) => { const hit = found[index]; return hit && hit !== 'failed' ? [withFound(place.round, hit, lookup)] : []; }).slice(0, 3);
    } catch { return []; } finally { setBusy(false); }
  };
  return { busy, keys, find, spares };
}

/** A photo's answer: where it was taken, or the town nearest to that. */
function photoRound(row: Row, answer: 'spot' | 'town'): Row {
  if (!row.photo?.at) return row;
  const at = answer === 'town' && row.photo.town ? row.photo.town.at : row.photo.at;
  return { ...row, round: { ...row.round, answer: { ...row.round.answer, kind: 'spot', at } as GeoAnswer } };
}

function PhotoDrop({ busy, onFiles }: { busy: boolean; onFiles: (files: File[]) => void }) {
  const g = useTexts('where-in-the-world'); const input = useRef<HTMLInputElement>(null); const [over, setOver] = useState(false);
  return <div className="places-drop" data-over={over || undefined}
    onDragOver={event => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
    onDrop={event => { event.preventDefault(); setOver(false); onFiles([...event.dataTransfer.files].filter(file => file.type.startsWith('image/'))); }}>
    <span className="places-drop-icon" aria-hidden="true"><Icon name="upload" size={20} /></span>
    <span><strong>{g('plDropTitle')}</strong><small>{g('plDropText')}</small></span>
    <button type="button" className="ui-press" disabled={busy} onClick={() => input.current?.click()}>{g(busy ? 'plReading' : 'plChoosePhotos')}</button>
    <input ref={input} type="file" accept="image/jpeg,image/png" multiple hidden onChange={event => { onFiles([...event.currentTarget.files ?? []]); event.currentTarget.value = ''; }} />
  </div>;
}

/** “Add a place”: our own place search (never an outside geocoder), as in the old answer editor. */
export function PlaceSearch({ disabled, onPick, autoFocus, placeholder }: { disabled: boolean; onPick: (round: GeoRound) => void; autoFocus?: boolean; placeholder?: string | undefined }) {
  const g = useTexts('where-in-the-world'); const listId = useId();
  const [query, setQuery] = useState(''); const [hits, setHits] = useState<GeoPlaceHit[] | null>(null); const [failed, setFailed] = useState(false);
  useEffect(() => {
    const words = query.trim(); if (words.length < 2) { setHits(null); return; }
    let stale = false;
    const timer = setTimeout(() => void roomApi<unknown>(`/api/host/geo/places?q=${encodeURIComponent(words)}`)
      .then(data => { if (!stale) { setHits(HitsSchema.parse(data)); setFailed(false); } }).catch(() => { if (!stale) { setHits(null); setFailed(true); } }), 250);
    return () => { stale = true; clearTimeout(timer); };
  }, [query]);
  const pick = async (hit: GeoPlaceHit) => {
    try {
      const place = GeoPlaceSchema.parse(await roomApi<unknown>(`/api/host/geo/places/${encodeURIComponent(hit.id)}`));
      const name = [place.name, place.kind === 'country' ? '' : place.country].filter(Boolean).join(', ');
      onPick({ answer: place.kind === 'country' && place.outline ? { kind: 'country', at: place.at, name: place.name, outline: place.outline } : { kind: 'spot', at: place.at, name }, from: 'hand' });
      setQuery(''); setHits(null);
    } catch { setFailed(true); }
  };
  return <div className="places-search">
    <label><Icon name="search" size={16} /><span className="visually-hidden">{g('plAdd')}</span>
      <input type="search" value={query} disabled={disabled} placeholder={placeholder ?? g('plAdd')} autoComplete="off" role="combobox" autoFocus={autoFocus}
        aria-expanded={Boolean(hits?.length)} aria-controls={listId} onChange={event => setQuery(event.currentTarget.value)} /></label>
    {hits && hits.length > 0 && <ul id={listId} role="listbox" aria-label={g('plAdd')}>{hits.map(hit => <li key={hit.id} role="option" aria-selected={false}>
      <button type="button" onClick={() => void pick(hit)}><strong>{hit.name}</strong><span>{[hit.region, hit.country].filter(Boolean).join(', ')}</span></button></li>)}</ul>}
    {(hits?.length === 0 || failed) && <p className="hint" role="status">{g(failed ? 'edSearchFailed' : 'edNoPlaces')}</p>}
  </div>;
}

/** + / − and back to the whole world, over a map of the Places window or the photo's pin window. */
function ZoomButtons({ api }: { api: { current: MapApi | null } }) {
  const g = useTexts('where-in-the-world');
  return <div className="places-zoom">
    <button type="button" className="ui-press" aria-label={g('zoomIn')} title={g('zoomIn')} onClick={() => api.current?.zoomBy(1)}><Icon name="plus" size={16} /></button>
    <button type="button" className="ui-press" aria-label={g('zoomOut')} title={g('zoomOut')} onClick={() => api.current?.zoomBy(-1)}><Icon name="minus" size={16} /></button>
    <button type="button" className="ui-press" aria-label={g('home')} title={g('home')} onClick={() => api.current?.flyTo(WHOLE_WORLD, 900)}><Icon name="house" size={16} /></button>
  </div>;
}

/**
 * A photo without a location (page 43, board 07): the author searches or taps where it was taken, on the game's own map
 * (down to the streets), and can drag the pin to fine-tune it; only the author sees it.
 */
function PinDialog({ row, onCancel, onPlace }: { row: Row; onCancel: () => void; onPlace: (answer: GeoAnswer) => void }) {
  const g = useTexts('where-in-the-world'); const id = useId(); const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  const [answer, setAnswer] = useState<GeoAnswer | null>(null);
  const mapApi = useRef<MapApi | null>(null);
  const spot = (at: GeoPoint) => setAnswer({ kind: 'spot', at });
  return <dialog ref={dialog} className="places-pin-dialog" data-unsaved={answer !== null || undefined} aria-labelledby={id} onCancel={event => { event.preventDefault(); onCancel(); }}>
    <header>{stillOf(row.round) && <img src={stillOf(row.round)!} alt="" />}
      <span><h2 id={id}>{g('plPinTitle')}</h2><small>{g('plPinText')}</small></span></header>
    <div className="places-pin-map">
      <GameMap view="flat" className="places-map" label={g('plPinMapLabel')} pinSize={[30, 38]} initial={WHOLE_WORLD} names
        pins={answer ? [{ id: 'pin', at: answer.at, color: '#b9a8ff', label: '', own: true, ...(answer.name ? { name: answer.name } : {}) }] : []}
        dragPin onPinMove={spot} onPinTap={() => undefined} onTap={spot} onReady={api => { mapApi.current = api; }} />
      <PlaceSearch disabled={false} autoFocus onPick={round => {
        setAnswer(round.answer.kind === 'spot' ? round.answer : { kind: 'spot', at: round.answer.at, ...(round.answer.name ? { name: round.answer.name } : {}) });
        mapApi.current?.flyTo({ center: round.answer.at, zoom: 14 });
      }} />
      <ZoomButtons api={mapApi} />
    </div>
    <footer><button type="button" className="places-cancel ui-press" onClick={onCancel}>{g('plCancel')}</button>
      <button type="button" className="places-apply ui-press" data-popup-save disabled={!answer} onClick={() => answer && onPlace(answer)}>{g('plUsePlace')}</button></footer>
  </dialog>;
}
