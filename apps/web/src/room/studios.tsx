import { useId } from 'react';
import earth from './earth.webp';
import './studios.css';

export function Premiere() {
  const id = useId();
  return <div className="round-decor premiere-stage" aria-hidden="true">
    <svg viewBox="0 0 1440 810" className="round-scene" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id+'-beam'} x2="0" y2="1">
          <stop stopColor="#d0eeff" stopOpacity="0"/><stop offset=".68" stopColor="#bcdcff" stopOpacity=".33"/>
          <stop offset="1" stopColor="#fffbd8" stopOpacity=".96"/>
        </linearGradient>
        <linearGradient id={id+'-gold'}>
          <stop stopColor="#9b4c19"/><stop offset=".15" stopColor="#ffde73"/><stop offset=".5" stopColor="#cb7521"/>
          <stop offset=".81" stopColor="#fff7a8"/><stop offset="1" stopColor="#8d4818"/>
        </linearGradient>
      </defs>
      <circle cx="975" cy="595" r="152" fill="#ffb24c"/>
      {Array.from({ length: 42 }, (_,i) => <g key={i} transform={`translate(${i*36} ${675-i*83%187})`}>
        <rect width="43" height="340" fill={i%2 ? '#281941' : '#352249'}/>
        <path d="M7 10v120m12 -120v120m12 -120v120" stroke="#f3b35e" strokeWidth="5" strokeDasharray={i%3 ? '6 15' : '5 36'}/>
      </g>)}
      {[0,1,2,3].map(i => <g key={i} transform={`translate(720 ${624+73*i})`}>
        <rect x={-377-i*69} width={754+i*138} height="76" rx="6" fill="#512611" stroke="#230f19" strokeWidth="5"/>
        <rect x={-389-i*69} width={778+i*138} height="16" fill={`url(#${id}-gold)`}/>
      </g>)}
      {[0,1].map(side => <g key={side} transform={side ? 'translate(1310 635) scale(-1 1)' : 'translate(130 635)'}>
        <path d="M-74 180L-54 57H54L74 180" fill={`url(#${id}-gold)`}/>
        <g className="premiere-beam">
          <path d="M-45 0L-214 -1730H214L45 0Z" fill={`url(#${id}-beam)`}/>
          <rect x="-58" y="-25" width="116" height="108" rx="30" fill="#271c31" stroke="#bc8239" strokeWidth="7"/>
          <ellipse cy="-20" rx="53" ry="25" fill="#fffadc" stroke="#ffc043" strokeWidth="6"/>
          <circle cy="41" r="14" fill="#f3c065"/>
        </g>
      </g>)}
      <g className="premiere-star" transform="translate(720 94)">
        <path d="M0 -46L13 -12L52 -10L21 12L30 48L0 28L-31 48L-21 12L-51 -10L-14 -12Z" fill="#ffcc43" stroke="#713811" strokeWidth="5"/>
        <path d="M-10 2v7M10 2v7M-6 15q6 6 12 0" fill="none" stroke="#3b2411" strokeWidth="5" strokeLinecap="round"/>
      </g>
    </svg>
  </div>;
}

export function ComicPanels() {
  return <div className="round-decor comic-page" aria-hidden="true">
    {['?!', 'BAM!', 'POW!'].map((word,i) => <span key={word} className={['comic-pilot','comic-plane','comic-fist'][i]}>
      <b>{word}</b>
    </span>)}
    <span className="comic-ink"/>
  </div>;
}

export function Horizon() {
  return <div className="round-decor horizon-space" aria-hidden="true">
    <svg className="round-scene" viewBox="0 0 1440 810" preserveAspectRatio="xMidYMid slice" fill="#fff">
      {Array.from({ length: 220 }, (_, i) => <circle key={i} cx={(Math.sin(i*42.3)*17331%1+1)%1*1440}
        cy={(Math.cos(i*13.7)*33489%1+1)%1*810} r={i%27 === 0 ? 2 : 1} opacity={.22+i%13*.05}/>)}
    </svg>
    <div className="horizon-world"><div className="horizon-ball"><img src={earth} alt=""/></div><span className="horizon-dawn"/></div>
    <svg className="round-scene horizon-track" viewBox="0 0 1440 810" fill="none">
      <path pathLength="1" d="M1065 214C1481 168 1329 393 800 520S-132 580 354 363" stroke="#90d5ff" strokeWidth="3"/>
    </svg>
    <div className="paper-jet">
      <svg viewBox="0 0 180 128">
        <path d="M4 23L176 3L43 72Z" fill="#f2f2eb"/>
        <path d="M43 72L176 3L54 124Z" fill="#7892b7"/>
        <path d="M54 124L71 81L176 3Z" fill="#364976"/>
        <path d="M71 81L176 3L115 110Z" fill="white"/>
        <path d="M86 78L115 98L131 66" fill="none" stroke="#e84632" strokeWidth="5"/>
      </svg>
    </div>
  </div>;
}
