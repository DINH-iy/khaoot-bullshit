import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../../presentation/icons.js';

/**
 * Every round tool's frame (board HT_tools): the same head (icon, name, progress text, a thin progress bar, what to do),
 * then the tool's rows, then a footer line with at most one quiet action.
 */
export function ToolFrame({ icon, title, meta, progress, note, foot, footAction, children }: {
  icon: IconName; title: string; meta?: string | undefined;
  /** 0–1: how far the host is (judged, given, shown); absent: no bar. */
  progress?: number | undefined; note?: string | undefined; foot?: string | undefined; footAction?: ReactNode; children: ReactNode;
}) {
  return <section className="rt-tool" aria-label={title}>
    <div className="rt-head">
      <div className="rt-head-line"><span className="rt-head-icon" aria-hidden="true"><Icon name={icon} size={15} /></span>
        <h3 className="rt-head-title">{title}</h3>{meta && <span className="rt-head-meta">{meta}</span>}</div>
      {progress !== undefined && <span className="rt-bar" role="progressbar" aria-label={meta ?? title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
        <span style={{ width: `${Math.round(progress * 100)}%` }} /></span>}
      {note && <p className="rt-note">{note}</p>}
    </div>
    <div className="rt-body">{children}</div>
    {(foot || footAction) && <div className="rt-foot"><p>{foot}</p>{footAction}</div>}
  </section>;
}

/** A segmented pair (One by one | All at once; All | Wrong | Right). */
export function ToolSegments<K extends string>({ label, options, value, onChange, disabled }: { label: string; options: readonly { key: K; text: string }[]; value: K; onChange: (key: K) => void; disabled?: boolean }) {
  return <div className="rt-seg" role="group" aria-label={label}>{options.map(option =>
    <button key={option.key} type="button" aria-pressed={value === option.key} disabled={disabled} onClick={() => { if (value !== option.key) onChange(option.key); }}>{option.text}</button>)}</div>;
}
