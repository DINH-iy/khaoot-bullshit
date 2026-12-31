import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { BRICK_COLUMNS, BRICK_MAPS, BRICK_ROWS, BRICK_PRESETS, BRICK_SPLIT_TILE, BRICK_TOUGHNESS, BRICK_WIDE_TILE, BrickMapSchema, brickMap, brickTileHits, type BrickSettings } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { BrickMapPreview } from './board.js';
import './brick-rally.css';

const TILES = { '#': 'brick', '+': 'strong', [BRICK_SPLIT_TILE]: 'split', [BRICK_WIDE_TILE]: 'wide', '.': 'clear' } as const;
type Tile = keyof typeof TILES;
type Cell = { row: number; column: number };

export function BrickMapFields({ settings, disabled = false, card = false, onChange }: { settings: BrickSettings; disabled?: boolean; card?: boolean; onChange: (settings: BrickSettings) => void }) {
  const t = useTexts('brick-rally');
  const [editing, setEditing] = useState(false);
  // Board MinigameSpec (Brick Rally): in the editor's panel the map is a card, its picture, what is on it and Edit map.
  const map = brickMap(settings); const tiles = map.join('');
  const bricks = [...tiles].filter(tile => tile !== '.' && tile !== ' ').length;
  const tough = [...tiles].filter(tile => tile === '+' || /[2-9]/.test(tile)).length;
  return <fieldset className={card ? 'brick-settings brick-map-card' : 'brick-settings'} disabled={disabled}>
    <legend className={card ? 'visually-hidden' : undefined}>{t('map')}</legend>
    {card && <div className="brick-map-card-head">
      <BrickMapPreview map={map} />
      <span><strong>{settings.map ? t('custom') : t('map')}</strong><small>{t('mapCount', { bricks, tough })}</small></span>
      <button type="button" className="small-button" aria-haspopup="dialog" onClick={() => setEditing(true)}>{t('edit')}</button>
    </div>}
    <div className="actions">
      {BRICK_PRESETS.map(preset => <button type="button" key={preset} aria-pressed={!settings.map && (settings.preset ?? 'steps') === preset}
        onClick={() => onChange({ ...settings, preset, map: undefined })}>{t(preset)}</button>)}
      {!card && <button type="button" aria-haspopup="dialog" onClick={() => setEditing(true)}>{t('edit')}</button>}
    </div>
    {settings.map && !card && <p>{t('custom')}</p>}
    {editing && !disabled && <BrickMapEditor map={brickMap(settings)} onClose={() => setEditing(false)} onApply={map => {
      onChange({ ...settings, preset: undefined, map });
      setEditing(false);
    }} />}
  </fieldset>;
}

function BrickMapEditor({ map, onClose, onApply }: { map: readonly string[]; onClose: () => void; onApply: (map: string[]) => void }) {
  const t = useTexts('brick-rally');
  const title = useId();
  const instructions = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const stroke = useRef<{ pointerId: number; last: Cell | undefined } | undefined>(undefined);
  const [rows, setRows] = useState(() => [...map]);
  const [brush, setBrush] = useState<Tile>('#');
  const [toughness, setToughness] = useState<number>(2);
  const paintValue = brush === '+' && toughness > 2 ? String(toughness) : brush;
  const [focus, setFocus] = useState(0);
  const columns = rows[0]!.length;
  const valid = BrickMapSchema.safeParse(rows).success;

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const paint = (from: Cell, to: Cell) => {
    const steps = Math.max(Math.abs(to.row - from.row), Math.abs(to.column - from.column));
    setRows(current => {
      const next = [...current];
      for (let step = 0; step <= steps; step++) {
        const progress = steps ? step / steps : 0;
        const row = Math.round(from.row + (to.row - from.row) * progress);
        const column = Math.round(from.column + (to.column - from.column) * progress);
        const line = next[row]!;
        if (line[column] !== paintValue) next[row] = line.slice(0, column) + paintValue + line.slice(column + 1);
      }
      return next;
    });
  };
  const cellAt = (event: PointerEvent<HTMLDivElement>): Cell | undefined => {
    const box = event.currentTarget.getBoundingClientRect();
    const column = Math.floor((event.clientX - box.left) * columns / box.width);
    const row = Math.floor((event.clientY - box.top) * rows.length / box.height);
    if (row < 0 || row >= rows.length || column < 0 || column >= columns) return undefined;
    return { row, column };
  };

  // Board Ed_brick: the map on the left as the game shows it (the paddle and ball under it), the brushes, the hits a tough
  // brick takes and the maps to start from on the right. Bricks and tough bricks are counted as you paint.
  const all = rows.join(''); const bricks = [...all].filter(tile => tile !== '.').length; const tough = [...all].filter(tile => brickTileHits(tile) > 1).length;
  const blank = () => { setFocus(0); setRows(Array.from({ length: BRICK_ROWS }, () => '.'.repeat(BRICK_COLUMNS))); };
  return <dialog className="brick-map-editor" data-unsaved={rows.join() !== map.join() || undefined} ref={dialog} aria-labelledby={title}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}>
    <header><Icon name="grid-3x3" size={18} /><h2 id={title}>{t('edit')}</h2>
      <button type="button" className="brick-map-close" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button></header>
    <div className="brick-map-content">
      <div className="brick-map-stage">
      <div className="brick-map-canvas">
        <div className="brick-grid" role="group" aria-label={t('map')} aria-describedby={instructions}
          style={{ '--brick-columns': columns, '--brick-rows': rows.length } as CSSProperties}
          onPointerDown={event => {
            if (event.button !== 0 || stroke.current) return;
            const cell = cellAt(event);
            if (!cell) return;
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            stroke.current = { pointerId: event.pointerId, last: cell };
            setFocus(cell.row * columns + cell.column);
            paint(cell, cell);
          }}
          onPointerMove={event => {
            const active = stroke.current;
            if (event.pointerId !== active?.pointerId) return;
            const cell = cellAt(event);
            if (cell && (active.last?.row !== cell.row || active.last.column !== cell.column)) paint(active.last ?? cell, cell);
            active.last = cell;
          }}
          onLostPointerCapture={event => { if (event.pointerId === stroke.current?.pointerId) stroke.current = undefined; }}>
          {rows.flatMap((line, row) => [...line].map((tile, column) => {
            const index = row * columns + column;
            const hits = brickTileHits(tile);
            const tileName = hits > 1 ? t('strongHits', { hits }) : t(TILES[tile as Tile]);
            return <button type="button" key={index} tabIndex={index === focus ? 0 : -1}
              className="brick-tile" data-tile={hits > 1 ? '+' : tile} aria-label={t('cell', { row: row + 1, column: column + 1, tile: tileName })}
              onFocus={() => setFocus(index)} onClick={event => { if (event.detail === 0) paint({ row, column }, { row, column }); }}
              onKeyDown={event => {
                const next = { ArrowLeft: [row, column - 1], ArrowRight: [row, column + 1], ArrowUp: [row - 1, column], ArrowDown: [row + 1, column] }[event.key];
                if (!next) return;
                event.preventDefault();
                const [nextRow, nextColumn] = next as [number, number];
                if (nextRow < 0 || nextRow >= rows.length || nextColumn < 0 || nextColumn >= columns) return;
                const button = event.currentTarget.parentElement?.children.item(nextRow * columns + nextColumn) as HTMLButtonElement | null;
                button?.focus();
              }}>{hits > 2 ? hits : null}</button>;
          }))}
        </div>
      <div className="brick-map-play" aria-hidden="true"><i className="brick-map-ball" /><i className="brick-map-paddle" /></div>
      </div>
      <p id={instructions} className="brick-map-hint">{t('paintHint')}</p>
      </div>
      <div className="brick-map-side">
        <p className="brick-map-label">{t('brush')}</p>
        <div className="brick-brushes" role="group" aria-label={t('brush')}>
          {(Object.keys(TILES) as Tile[]).map(tile => <button key={tile} type="button" aria-pressed={brush === tile} onClick={() => setBrush(tile)}>
            <span className="brick-swatch" data-tile={tile} aria-hidden="true" />{tile === '+' ? t('strongHits', { hits: toughness }) : t(TILES[tile])}
          </button>)}
        </div>
        <div className="brick-hits"><span id={`${title}-hits`}>{t('hitsToBreak')}</span>
          <span className="brick-stepper" role="group" aria-labelledby={`${title}-hits`}>
            <button type="button" aria-label={t('fewerHits')} disabled={toughness <= BRICK_TOUGHNESS[0]} onClick={() => { setToughness(toughness - 1); setBrush('+'); }}>−</button>
            <output aria-live="polite">{toughness}</output>
            <button type="button" aria-label={t('moreHits')} disabled={toughness >= BRICK_TOUGHNESS[BRICK_TOUGHNESS.length - 1]!} onClick={() => { setToughness(toughness + 1); setBrush('+'); }}>+</button>
          </span></div>
        <p className="brick-map-label">{t('startFrom')}</p>
        <div className="brick-starts">
          <button type="button" onClick={blank}>{t('blank')}</button>
          {BRICK_PRESETS.map(preset => <button key={preset} type="button" onClick={() => { setFocus(0); setRows([...BRICK_MAPS[preset]]); }}>{t(preset)}</button>)}
        </div>
        <p className="brick-map-count">{t('counts', { bricks, tough })}</p>
      </div>
    </div>
    <footer>
      <p className="brick-map-hint" role="status">{!valid && t('empty')}</p>
      <div className="brick-map-actions">
        <button type="button" onClick={onClose}>{t('cancel')}</button>
        <button type="button" className="brick-map-apply" data-popup-save disabled={!valid} onClick={() => onApply(rows)}>{t('apply')}</button>
      </div>
    </footer>
  </dialog>;
}
