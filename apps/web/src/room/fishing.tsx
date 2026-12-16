import type { CSSProperties } from 'react';
import './fishing.css';

function Oak() {
  return <g>
    <ellipse rx="39" ry="12" fill="#243016" opacity=".54"/>
    <path fill="#422e1e" d="M-19 2l12-13-3-31-16-16 24 11 19-16-10 29 2 24L21 2 1-3Z"/>
    <path fill="#835731" d="M-12 0l11-12-5-26 7 4 2 24Z"/>
    <path fill="#283919" d="M-37-35l-10-24 13-22 7-14 35-8 22 17 17 27-9 22-28 10-17-6Z"/>
    <path fill="#485d22" d="M-45-59l16-30 30-10 26 9 16 28-14 15-22-5-14 13-23-6Z"/>
    <path fill="#697e2d" d="M-45-59l15-31 31-10 26 10-8 15-26 11-16-6Z"/>
    <path fill="#869438" d="M-30-90l31-10 14 6-34 12Z"/>
    <path fill="#354a1d" d="M-23-70l16 6 26-11 10 28-20-10-16 18Z"/>
  </g>;
}

function Angler() {
  return <g transform="translate(378 155)">
    <ellipse rx="24" ry="7" fill="#252412" opacity=".55"/>
    <path fill="#402b21" d="M-16-6h10l10 6h-20zm20 0h9l9 5v2H5Z"/>
    <path fill="#37432a" d="M-13-33h24l3 27H4L0-25-6-5h-10Z"/>
    <path fill="#75804b" d="M-11-31l8 3-7 21h-6zm14 3 7-2 2 22H8Z"/>
    <path fill="#66452b" d="M-14-55l10-6 14 3 5 11-5 17h-22Z"/>
    <path fill="#ab7743" d="M-14-54l11-5 10 3-4 19-13 3Z"/>
    <path fill="#312018" d="M-12-35h23v5h-23Z"/><path fill="#e1ae49" d="M4-34h5v3H4Z"/>
    <path fill="#dca46a" d="M-6-69H8l3 8-4 5H-5Z"/>
    <path fill="#4a2d18" d="M-9-67l4-7h11l5 6-10 1-3 9-6-4Z"/>
    <path fill="#392419" d="M6-65h2v2H6Z"/>
    <g className="fish-lift">
      <path d="M13-37L62-73" stroke="#382112" strokeWidth="3"/>
      <path d="M13-38L62-74" stroke="#dfad67"/>
      <path d="M62-73L69 1" stroke="#ddd6b8" className="fish-line"/>
      <path d="M-9-50l10 12 20-9" stroke="#79492f" strokeWidth="8" fill="none"/>
      <path d="M-9-52l10 12 20-9" stroke="#efb879" strokeWidth="6" fill="none"/>
    </g>
    <g className="fish-catch">
      <path d="M-14-7l8 4 10-3 11 6-10 6-11-3-8 4Z" fill="#a5d9d4" stroke="#233539" strokeWidth="2"/>
      <path fill="#528091" d="M-8 0L2-6 12 0Z"/><path d="M6-2h2v2H6Z"/>
    </g>
    <text className="fish-xp" x="-4" y="-82" fill="#ffff00" stroke="black" strokeWidth="2" paintOrder="stroke" textAnchor="middle" fontFamily="monospace" fontWeight="bold" fontSize="13">+99 XP</text>
  </g>;
}

export function FishingScene() {
  return <div className="round-decor fishing" aria-hidden="true">
    <svg viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges">
      <path fill="#586226" d="M0 0h480v270H0Z"/>
      <path fill="#667030" d="M0 0h310L191 55 95 69 0 125ZM0 126l130-39-21 75L0 205ZM224 180l104-93 74 42-96 141H105Z"/>
      <path fill="#887344" d="M65 270l81-87 5-57 71-80 17-46h42l-24 57-66 79-2 57-67 77Z"/>
      <path fill="#a68b55" d="M67 270l90-88 1-51 76-90 9-41h23l-17 55-65 77-3 52-73 86Z"/>
      {Array.from({ length: 170 }, (_, i) => <path key={i} transform={`translate(${i * 197 % 399} ${i * i * 7 % 269})`} fill={i % 3 ? '#373e20' : '#dad08a'} opacity=".34" d="M0 0l-2-4 4 3 3-5-1 6Z"/>)}
      <path fill="#305576" stroke="#98815b" strokeWidth="6" d="M300-8l20 48 69 41 22 58-43 57-55 22-29 60h202V-8Z"/>
      <path fill="#3b6987" d="M314 0l18 37 69 41 16 58 45-43 18-68V0ZM309 270l18-46 60-27 44-58 49-7v138Z"/>
      <g className="fish-water">{Array.from({length: 28}, (_, i) => <path key={i} stroke="#76a5b1" d={`M${427 + i * 29 % 51} ${i * 67 % 270}h${5+i%9}`}/>)}</g>
      {[[14,61],[77,48],[140,27],[29,147],[91,113],[-8,231],[59,271],[195,325],[459,312]].map(([x,y],i) =>
        <g key={i} transform={`translate(${x} ${y}) scale(${.8+i%3*.16})`}><Oak/></g>)}
      <g transform="translate(447 156)"><ellipse className="fish-ring" rx="12" ry="4" fill="none" stroke="#c3e6ee"/></g>
      <Angler/>
      <g transform="translate(439 40)">
        <circle r="34" fill="#19160f" stroke="#392e21" strokeWidth="4"/>
        <circle r="31" fill="#70813e" stroke="#91846b" strokeWidth="3"/>
        <path fill="#33719a" d="M-9-27L13-8 6 12-10 27Q17 36 29 5Q31-21 9-27Z"/>
        <path fill="none" stroke="#c6a575" strokeWidth="4" d="M-22 18l7-21-9-13M-15-3L9 4"/>
        <path d="M-2-2h5v5h-5Z" fill="white"/>
        <path fill="#faf333" d="M-18 6h3v3h-3ZM-9-15h3v3h-3ZM-7 17h3v3h-3Z"/>
        <circle cx="-24" cy="-23" r="11" fill="#282521" stroke="#958772" strokeWidth="2"/>
        <path fill="#e63922" d="M-24-32l5 11-5-2-5 2Z"/><path fill="#ddd" d="M-24-14l5-7-5-2-5 2Z"/>
      </g>
      {[143,307].map((x,i) => <g key={x} transform={`translate(${x} ${i ? 81 : 140})`}>
        {Array.from({length: 16}, (_, j) => <g key={j} transform={`rotate(${j*22.5})`}>
          <path className="fish-star" style={{ '--delay': (1.24+i*.22+j%3*.04)+'s' } as CSSProperties} fill={['#ffd343','#ff773e','#fffac8','#a7fbff'][j%4]} d="M-2-2h4v5h-4Z"/>
        </g>)}
      </g>)}
    </svg>
  </div>;
}
