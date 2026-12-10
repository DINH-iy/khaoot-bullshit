import './state-page.css';

/**
 * A page of cards that is still loading (board StSkeleton): grey shapes where the bar, the heading and the cards will
 * be, so the page keeps its layout while it fills. App colours, light or dark. `label` is read out instead.
 */
export function PageSkeleton({ label, cards = 8 }: { label: string; cards?: number }) {
  return <main className="page-skeleton ui-scheme" aria-busy="true">
    <p role="status" className="visually-hidden">{label}</p>
    <div className="sk-bar" aria-hidden="true"><span className="sk-logo">p.</span><i className="sk-line sk-name" /><i className="sk-pill" /><i className="sk-round" /></div>
    <div className="sk-body" aria-hidden="true">
      <i className="sk-line sk-title" /><i className="sk-line sk-sub" />
      <ul className="sk-cards">{Array.from({ length: cards }, (_, index) => <li key={index}><i className="sk-cover" /><i className="sk-line sk-a" /><i className="sk-line sk-b" /></li>)}</ul>
    </div>
  </main>;
}
