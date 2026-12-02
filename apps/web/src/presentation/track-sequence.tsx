import { useTexts } from '../i18n/texts.js';
import { SEQUENCE_TEXTS } from './track-sequence.text.js';
import { useLayoutEffect, useRef, useState } from 'react';
import { sceneMediaUrl, type GameMusic, type LibraryItem } from '@party/contracts';
import { AudioWaveform } from '../room/audio-waveform.js';
import type { audioClipRange } from '../room/audio-clip.js';
import { sequenceLayout } from '../room/sequence-layout.js';
import { SequenceTransport } from '../room/sequence-transport.js';
import { FaIcon } from './icons.js';
import { CueLibrary } from '../room-extras/cue-library.js';
import { fadeEnvelope } from './audio-player.js';
import { VolumePoints } from './volume-points.js';
import './track-sequence.css';

type Track = GameMusic['tracks'][number];
const stamp = (n: number) => `${Math.floor(n / 60)}:${(n % 60).toFixed(1).padStart(4, '0')}`;

/** Playlist entries are also the edit list. Splits reference the same media file. */
export function TrackSequence({ tracks, name, save }: {
  tracks: Track[]; name: (id: string) => string; save: (next: Track[]) => void;
}) {
  const t = useTexts(SEQUENCE_TEXTS);
  const [adding, setAdding] = useState(false);
  const libraryDrag = useRef<LibraryItem | null>(null);
  const [dropTime, setDropTime] = useState<number>();
  const [durations, setDurations] = useState<Record<string, number>>({});
  const [selected, select] = useState(0);
  const [cursor, seek] = useState(0);
  const [playing, play] = useState(false);
  const [error, setError] = useState('');
  const ids = [...new Set(tracks.map(track => track.id))];

  const gapDrag = useRef<{ x: number; gap: number; scale: number } | null>(null);
  const [dragGap, setDragGap] = useState<number>();
  const [editing, setEditing] = useState(false);
  const [placement, setPlacement] = useState<{ index: number; at: number; lane: number }>();
  const gesture = useRef<{ x: number; y: number; start: number; scale: number; height: number; top: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const layout = sequenceLayout(tracks.map((track, i) => i === selected && dragGap !== undefined ? (track.timelineStart === undefined ? { ...track, gapBefore: dragGap } : { ...track, timelineStart: dragGap }) : track), durations);
  const { total } = layout;
  const offsets = layout.entries.map(entry => entry.at);
  const ranges = layout.entries.map(entry => entry.range);
  const lengths = layout.entries.map(entry => entry.length);
  const minGap = (i: number) => tracks[i]?.timelineStart !== undefined ? 0 : -Math.min(120, lengths[i-1] ?? 0, lengths[i] ?? 0);
  const setGap = (i: number, seconds: number) => {
    if (tracks[i]?.timelineStart !== undefined) {
      const timelineStart = Math.max(0, Math.min(86400, Math.round(seconds * 100) / 100));
      selectAt(i, timelineStart); save(tracks.map((track, n) => n === i ? { ...track, timelineStart } : track)); return;
    }
    const gapBefore = Math.min(3600, Math.max(minGap(i), Math.round(seconds * 10) / 10));
    selectAt(i, (i ? offsets[i-1]! + lengths[i-1]! : 0) + gapBefore);
    save(tracks.map((track, n) => n === i ? { ...track, gapBefore } : track));
  };
  const [zoom, setZoom] = useState(1);
  const scroll = useRef<HTMLDivElement>(null);
  const timelineWidth = Math.max(600, Math.min(48000, total * 12)) * zoom;
  useLayoutEffect(() => {
    const region = scroll.current;
    if (region && total) region.scrollLeft = region.scrollWidth * cursor / total - region.clientWidth / 2;
  }, [zoom]);
  const idealStep = total / Math.max(2, timelineWidth / 85);
  const magnitude = 10 ** Math.floor(Math.log10(idealStep || 1));
  const step = ([1, 2, 5, 10].find(n => n * magnitude >= idealStep) ?? 10) * magnitude;
  const ticks = Array.from({ length: total ? Math.ceil(total / step) : 0 }, (_, i) => i * step);
  const index = Math.min(selected, tracks.length - 1);
  const current = tracks[index];
  const range = ranges[index];
  const next = tracks[index + 1];
  const cut = range ? range.start + cursor - offsets[index]! : 0;
  const joinable = current && next && Math.abs(offsets[index]! + lengths[index]! - offsets[index+1]!) < .001 && current.id === next.id && Math.abs(range!.end - ranges[index + 1]!.start) < .001;
  const selectAt = (i: number, time: number) => { play(false); select(i); seek(time); };
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= tracks.length) return;
    const list = [...tracks];
    list.splice(to, 0, ...list.splice(from, 1));
    selectAt(to, sequenceLayout(list, durations).entries[to]!.at);
    save(list);
  };
  const lanes: number[] = [];
  for (const [i, at] of offsets.entries()) {
    let lane = tracks[i]!.lane ?? 0;
    while (lanes.some((used, j) => used === lane && at < offsets[j]! + lengths[j]! - .0001 && at + lengths[i]! > offsets[j]! + .0001)) lane++;
    lanes.push(lane);
  }
  const laneCount = Math.max(0, ...lanes) + 1;
  const addSong = (item: LibraryItem, at: number, lane: number) => {
    if (tracks.length >= 30) return;
    const timelineStart = Math.min(86400, Math.max(0, Math.round(at * 100) / 100));
    save([...tracks, { id: item.id, kind: 'audio', timelineStart, lane: Math.min(lane, 29) }]);
    selectAt(tracks.length, timelineStart); setAdding(false); setDropTime(undefined); libraryDrag.current = null;
  };
  const timeAt = (element: HTMLElement, x: number) => {
    const rect = element.getBoundingClientRect();
    return Math.max(0, Math.min(1, (x - rect.left) / rect.width)) * (total || 30);
  };
  return <section className="track-sequence" aria-label={t('sequence')}>
    {ids.map(id => <audio hidden key={id} preload="metadata" src={sceneMediaUrl(id)} onError={() => setError(t('loadFailed'))} onLoadedMetadata={e => {
      const duration = e.currentTarget.duration;
      if (Number.isFinite(duration)) setDurations(all => ({ ...all, [id]: duration }));
    }} />)}
    {playing && <SequenceTransport tracks={tracks} paused={false} from={cursor} level={() => 1}
      onTime={time => seek(time)} onEnd={() => { play(false); seek(total); }} onBlocked={blocked => {
        if (blocked) { play(false); setError(t('failed')); }
      }} />}
    <div className="sequence-surface"><div className="sequence-topbar">
      <div className="sequence-legend">{ids.map((id, i) => <span key={id} data-tone={i % 4}><b aria-hidden="true" />{name(id)}</span>)}</div>
    <label className="sequence-zoom">{t('zoom')} <select value={zoom} onChange={event => setZoom(Number(event.target.value))}>
      {[1, 2, 4, 8].map(scale => <option key={scale} value={scale}>{scale}×</option>)}
    </select></label></div>
    <div className="sequence-scroll" ref={scroll}><div className="sequence-content" style={{width: `max(${zoom * 100}%, ${timelineWidth}px)`}}>
      <div className="sequence-ruler" aria-hidden="true">{ticks.map(tick => <span key={tick} style={{left: tick / total * 100 + "%"}}>{stamp(tick)}</span>)}</div>
      <div className="sequence-strip" onDragOver={event => {
        if (libraryDrag.current) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDropTime(timeAt(event.currentTarget, event.clientX)); }
      }} onDrop={event => {
        if (!libraryDrag.current) return;
        event.preventDefault();
        const rect = event.currentTarget.getBoundingClientRect();
        const rows = laneCount + Number(adding);
        const lane = Math.max(0, Math.min(rows-1, Math.floor((event.clientY-rect.top) / rect.height * rows)));
        addSong(libraryDrag.current, timeAt(event.currentTarget, event.clientX), lane);
      }} style={{ height: ((Math.max(laneCount + Number(adding), (placement?.lane ?? -1) + 1)) * 4.25) + "rem" }}>
      {layout.entries.map((entry, i) => {
        const previous = layout.entries[i-1];
        const overlap = previous ? previous.at + previous.length - entry.at : 0;
        return overlap > .001 && <span key={i} aria-hidden="true" className="sequence-overlap"
          style={{left: entry.at / total * 100 + '%', width: overlap / total * 100 + '%'}} />;
      })}
      {tracks.map((track, i) => <button type="button" key={i} data-tone={ids.indexOf(track.id) % 4} aria-label={name(track.id)}
        onPointerDown={e => {
          if (e.button !== 0 || (editing && index === i)) return;
          const strip = e.currentTarget.parentElement!.getBoundingClientRect();
          play(false); select(i); suppressClick.current = false;
          gesture.current = { x: e.clientX, y: e.clientY, start: offsets[i]!, scale: total / strip.width,
            height: strip.height / (laneCount + Number(adding)), top: strip.top, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          const g = gesture.current;
          if (!g || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          if (!g.moved && Math.hypot(e.clientX-g.x, e.clientY-g.y) < 4) return;
          g.moved = true;
          const at = Math.max(0, Math.min(86400, Math.round((g.start + (e.clientX-g.x)*g.scale)*100)/100));
          let lane = Math.max(0, Math.min(laneCount, 29, Math.floor((e.clientY-g.top)/g.height)));
          while (lane < 29 && lanes.some((l,j) => j !== i && l === lane && offsets[j]! < at + lengths[i]! && offsets[j]! + lengths[j]! > at)) lane++;
          setPlacement({ index: i, at, lane });
        }}
        onPointerUp={e => {
          if (!gesture.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          if (placement && gesture.current.moved) {
            save(tracks.map((item,j) => ({ ...item, gapBefore: undefined, timelineStart: j === i ? placement.at : offsets[j]!, lane: j === i ? placement.lane : lanes[j]! })));
            seek(placement.at); suppressClick.current = true;
          }
          gesture.current = null; setPlacement(undefined);
        }}
        onPointerCancel={() => { gesture.current = null; setPlacement(undefined); }}
        aria-pressed={i === index} style={{position:"absolute",left: (100 * (placement?.index === i ? placement.at : offsets[i]!) / (total || 1)) + "%",width: (100 * lengths[i]! / (total || 1)) + "%",top: ((placement?.index === i ? placement.lane : lanes[i]!) * 4.25) + "rem", height:"3.8rem"}} title={name(track.id)}
        onClick={e => { if (suppressClick.current) { suppressClick.current = false; return; } const rect = e.currentTarget.getBoundingClientRect(); selectAt(i, offsets[i]! + (e.detail ? (e.clientX - rect.left) / rect.width : .5) * lengths[i]!); }}>
        <span className="sequence-position-grip" title={t('drag')} draggable={false}
          onDragStart={e => { e.preventDefault(); e.stopPropagation(); }}
          onPointerDown={e => {
            e.preventDefault(); e.stopPropagation();
            selectAt(i, offsets[i]!);
            const width = e.currentTarget.parentElement!.parentElement!.getBoundingClientRect().width;
            gapDrag.current = { x: e.clientX, gap: track.timelineStart ?? track.gapBefore ?? 0, scale: total / width };
            e.currentTarget.setPointerCapture(e.pointerId);
          }} onPointerMove={e => {
            const drag = gapDrag.current;
            if (drag) setDragGap(Math.max(minGap(i), Math.min(track.timelineStart === undefined ? 3600 : 86400, drag.gap + (e.clientX - drag.x) * drag.scale)));
          }} onPointerUp={e => {
            const drag = gapDrag.current;
            if (drag) setGap(i, drag.gap + (e.clientX - drag.x) * drag.scale);
            gapDrag.current = null; setDragGap(undefined);
          }} onPointerCancel={() => { gapDrag.current = null; setDragGap(undefined); }}
          onClick={e => e.stopPropagation()}>↔</span>
        <strong className="sequence-accessible-name">{name(track.id)}</strong>
        <AudioWaveform url={sceneMediaUrl(track.id)} duration={durations[track.id] ?? 0} currentTime={0} start={ranges[i]!.start} end={ranges[i]!.end} />
        {lengths[i]! > 0 && ((editing && index === i) || track.clip?.envelope ? <VolumePoints clip={layout.entries[i]!.clip}
          editable={editing && index === i} onChange={envelope => save(tracks.map((item,j) => j === i ? { ...item, clip: { start: 0, ...item.clip, envelope } } : item))} />
          : <SequenceFades clip={layout.entries[i]!.clip} range={ranges[i]!} length={lengths[i]!} startLabel={t('fadeIn')} endLabel={t('fadeOut')}
          onEdit={() => { play(false); select(i); }} save={(field, seconds) => save(tracks.map((item, j) => j === i
            ? { ...item, clip: { start: 0, ...item.clip, [field]: seconds } } : item))} />)}
      </button>)}
      {adding && <span className="sequence-drop-lane" style={{top: laneCount * 4.25 + 'rem'}}>{t('drop')}</span>}
      {dropTime !== undefined && <span className="sequence-drop-marker" style={{left: dropTime / (total || 30) * 100 + '%'}}>{stamp(dropTime)}</span>}
      {current && <button type="button" className="sequence-delete" aria-label={t('remove')} title={t('remove')}
        style={{top: lanes[index]! * 4.25 + 2.3 + 'rem', left: `clamp(0px, calc(${(offsets[index]! + lengths[index]!) / (total || 1) * 100}% - 24px), calc(100% - 24px))`}}
        onClick={() => { selectAt(Math.max(0, index-1), 0); save(tracks.filter((_, i) => i !== index)); }}><FaIcon name="minus" /></button>}
      {total > 0 && <i style={{left: `${cursor / total * 100}%`}} />}
    </div></div></div>
    <button className="sequence-add-lane" type="button" aria-expanded={adding} disabled={tracks.length >= 30}
      onClick={() => { play(false); setAdding(!adding); setDropTime(undefined); }}><FaIcon name="plus" />{t('addLane')}</button>
    {adding && <CueLibrary close={() => setAdding(false)} onDrag={item => { libraryDrag.current = item; setDropTime(undefined); }}
      onPick={item => addSong(item, cursor, laneCount)} />}
    </div>
    {current && <div className="sequence-readout"><strong>{name(current.id)}</strong><span>{stamp(offsets[index]!)} – {stamp(offsets[index]! + lengths[index]!)}</span></div>}
    <label>{t('playhead')} · {stamp(cursor)}<input type="range" min={0} max={total} step={0.01} value={cursor} onChange={e => {
      const at = Number(e.target.value);
      const i = tracks.findIndex((_, n) => at < offsets[n]! + lengths[n]!);
      selectAt(i < 0 ? tracks.length - 1 : i, at);
    }} /></label>
    {current && <label>{t('starts')} · {stamp(offsets[index]!)}
      <input aria-label={current.timelineStart !== undefined ? t('starts') : t('gapSeconds')} type="range" min={minGap(index)} max={Math.max(30, current.timelineStart ?? current.gapBefore ?? 0)} step={0.1}
        value={current.timelineStart ?? current.gapBefore ?? 0} onChange={e => setGap(index, Number(e.target.value))} />
      {current.timelineStart === undefined && <small>{(current.gapBefore ?? 0) < 0 ? t('overlap') : t('gap')} · {stamp(Math.abs(current.gapBefore ?? 0))}</small>}
    </label>}
    <div className="sequence-tools" role="group" aria-label={t('sequence')}>
      <button className="sequence-play" type="button" disabled={!total} onClick={() => { if (cursor >= total) seek(0); play(!playing); }}><FaIcon name={playing ? 'pause' : 'play'} />{playing ? t('pause') : t('preview')}</button>
      <button type="button" aria-pressed={editing} disabled={!current} onClick={() => { play(false); setEditing(!editing); }}>{t('volumePoints')}</button>
      <span className="sequence-toolset"><button type="button" aria-label={t('earlier')} title={t('earlier')} disabled={index <= 0} onClick={() => move(index, index - 1)}><FaIcon name="arrow-right" turn={180} /></button>
      <button type="button" aria-label={t('later')} title={t('later')} disabled={index >= tracks.length - 1} onClick={() => move(index, index + 1)}><FaIcon name="arrow-right" /></button></span>
      <span className="sequence-toolset"><button type="button" disabled={!range || cut - range.start < .1 || range.end - cut < .1 || tracks.length >= 30} onClick={() => {
        if (!current) return;
        play(false);
        const clips = [...tracks];
        clips.splice(index, 1, { ...current, clip: { ...current.clip, start: range!.start, end: cut, fadeOut: 0, loop: false } },
          { ...current, timelineStart: current.timelineStart === undefined ? undefined : cursor, gapBefore: 0, clip: { ...current.clip, start: cut, fadeIn: 0 } });
        save(clips);
      }}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="5" cy="6" r="3"/><circle cx="5" cy="18" r="3"/><path d="m7 8 14 13M7 16 21 3"/></svg>{t('split')}</button>
      <button type="button" disabled={!joinable} title={t('joinHint')} onClick={() => {
        if (!current || !next) return;
        play(false);
        const clips = [...tracks];
        clips.splice(index, 2, { ...current, clip: { ...current.clip, start: range!.start, end: ranges[index+1]!.end, fadeOut: next.clip?.fadeOut, fadeOutCurve: next.clip?.fadeOutCurve, loop: next.clip?.loop } });
        save(clips);
      }}><FaIcon name="link" />{t('join')}</button></span>


    </div>{editing && <small>{t('pointHelp')}</small>}{error && <p role="alert">{error}</p>}
  </section>;
}

function SequenceFades({ clip, range, length, startLabel, endLabel, onEdit, save }: {
  clip: NonNullable<Track['clip']>; range: ReturnType<typeof audioClipRange>; length: number; startLabel: string; endLabel: string;
  onEdit: () => void; save: (field: 'fadeIn' | 'fadeOut', seconds: number) => void;
}) {
  const [draft, setDraft] = useState<{ field: 'fadeIn' | 'fadeOut'; seconds: number }>();
  const fadeIn = draft?.field === 'fadeIn' ? draft.seconds : range.fadeIn;
  const fadeOut = draft?.field === 'fadeOut' ? draft.seconds : range.fadeOut;
  return <span className="sequence-envelope">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={'0,100 ' + fadeEnvelope(clip, { ...range, fadeIn, fadeOut }) + ' 100,100'} />
      <polyline points={fadeEnvelope(clip, { ...range, fadeIn, fadeOut })} />
    </svg>
    {(['fadeIn','fadeOut'] as const).map(field => {
      const incoming = field === 'fadeIn';
      const value = incoming ? fadeIn : fadeOut;
      const max = Math.min(120, length - (incoming ? fadeOut : fadeIn));
      const clamp = (n: number) => Math.max(0, Math.min(max, Math.round(n * 100) / 100));
      const read = (element: HTMLElement, x: number) => {
        const rect = element.parentElement!.getBoundingClientRect();
        return clamp((incoming ? x - rect.left : rect.right - x) / rect.width * length);
      };
      const label = incoming ? startLabel : endLabel;
      return <span key={field} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}
        className="sequence-fade-point" style={{left: `clamp(6px, ${100 * (incoming ? value / length : 1 - value / length)}%, calc(100% - 6px))`}}
        title={label + ' · ' + value.toFixed(2) + ' s'} onDragStart={e => { e.preventDefault(); e.stopPropagation(); }}
        onPointerDown={e => { e.stopPropagation(); e.preventDefault(); onEdit(); e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setDraft({ field, seconds: read(e.currentTarget, e.clientX) }); }}
        onPointerUp={e => { e.stopPropagation(); save(field, read(e.currentTarget, e.clientX)); setDraft(undefined); }}
        onPointerCancel={() => setDraft(undefined)} onClick={e => e.stopPropagation()}
        onKeyDown={e => { if (['ArrowLeft','ArrowRight'].includes(e.key)) {
          e.preventDefault(); e.stopPropagation(); onEdit(); save(field, clamp(value + (e.key === 'ArrowRight' ? 1 : -1) * (incoming ? .1 : -.1)));
        } }} />;
    })}
  </span>;
}
