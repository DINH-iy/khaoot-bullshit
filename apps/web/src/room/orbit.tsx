import { useId } from 'react';
import earth from './earth.webp';
import './orbit.css';

export function OrbitScene() {
  const id = 'orbit' + useId().replace(/:/g, '');
  const paint = (name: string) => `url(#${id}-${name})`;
  return <div className="round-decor orbit-space" aria-hidden="true">
    <svg className="round-scene" viewBox="0 0 1440 810" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id+'-fade'} x2="0" y2="1">
          <stop stopColor="black"/><stop offset=".083" stopColor="white"/>
        </linearGradient>
        <mask id={id+'-edge'} maskUnits="userSpaceOnUse" x="-80" y="0" width="1600" height="1000">
          <rect x="-80" width="1600" height="900" fill={paint('fade')}/>
        </mask>
        <radialGradient id={id+'-sun'}>
          <stop stopColor="#fff"/><stop offset=".06" stopColor="#ecfdff"/><stop offset=".18" stopColor="#88e3ff" stopOpacity=".78"/>
          <stop offset=".46" stopColor="#3793ff" stopOpacity=".29"/><stop offset="1" stopColor="#1468ff" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={id+'-metal'} x2=".28" y2="1">
          <stop stopColor="#415779"/><stop offset=".28" stopColor="#b9c9de"/><stop offset=".51" stopColor="#f8ffff"/>
          <stop offset=".65" stopColor="#879bb8"/><stop offset="1" stopColor="#263047"/>
        </linearGradient>
        <linearGradient id={id+'-foil'} x2=".9" y2=".35">
          <stop stopColor="#7b3b0a"/><stop offset=".24" stopColor="#ffde7d"/><stop offset=".46" stopColor="#b66c20"/>
          <stop offset=".66" stopColor="#fff2b0"/><stop offset="1" stopColor="#bc7229"/>
        </linearGradient>
        <linearGradient id={id+'-glass'} x2="1" y2=".4">
          <stop stopColor="#0d173a"/><stop offset=".48" stopColor="#284994"/><stop offset="1" stopColor="#0a214a"/>
        </linearGradient>
        <pattern id={id+'-cells'} width="12" height="9" patternUnits="userSpaceOnUse">
          <path d="M12 0H0V9" fill="none" stroke="#92bbef" strokeWidth="1"/>
          <path d="M6 0V9" stroke="#95cafa" strokeWidth=".35"/>
        </pattern>
        <g id={id+'-panel'}>
          <path d="M38 -5H85V6H38Z" fill={paint('metal')}/>
          <rect x="57" y="-10" width="11" height="20" rx="3" fill={paint('foil')}/>
          <rect x="75" y="-38" width="200" height="79" fill="#162137" stroke="#617693" strokeWidth="2"/>
          {[0,1,2,3].map(i => <g key={i} transform={`translate(${76+i*50} -39)`}>
            <rect width="48" height="76" fill={paint('glass')}/>
            <rect width="48" height="76" fill={paint('cells')} stroke="#b3cde4" strokeWidth="1.6"/>
            <path d="M0 38H48" stroke="#a9c5e0" strokeWidth="1.2"/>
          </g>)}
          <path d="M75 -40H275L275 -33L76 -38Z" fill="#e1faff"/>
        </g>
      </defs>
      <g className="orbit-earth">
        <g transform="translate(-60 398)" mask={paint('edge')}>
          <image href={earth} width="878" height="1560" transform="translate(0 878) rotate(-90)" preserveAspectRatio="none"/>
        </g>
        <g transform="translate(355 599)" className="orbit-sun">
          <circle r="178" fill={paint('sun')}/><ellipse rx="255" ry="7" fill={paint('sun')}/>
        </g>
      </g>
      <g className="orbit-stars" fill="#e6f7ff">
        {Array.from({ length: 270 }, (_, i) => <circle key={i} cx={(Math.sin(i*78.23)*43758.54%1+1)%1*1440}
          cy={(Math.sin(i*12.98)*17583.31%1+1)%1*455} r={i%17===0 ? 1.65 : .45+i%7*.12} opacity={.24+i%11*.065}/>)}
      </g>
      <g className="orbit-flight">
        <g className="orbit-satellite">
          <use href={'#'+id+'-panel'} transform="skewY(5)"/>
          <use href={'#'+id+'-panel'} transform="scale(-1 1) skewY(-5)"/>
          <path d="M-50 -43L21 -56L54 -29V39L-15 58L-50 30Z" fill="#283350" stroke="#8ba3bc" strokeWidth="2"/>
          <path d="M-50 -43L21 -56L54 -29L-15 -13Z" fill={paint('metal')}/>
          <path d="M-50 -43L-15 -13V58L-50 30Z" fill="#925416"/>
          <path d="M-15 -13L54 -29V39L-15 58Z" fill={paint('foil')}/>
          <path d="M-14 -10L5 11L13 -18L31 5L53 -25L43 26L16 47L4 22L-11 55Z" fill="#6c370e" opacity=".36"/>
          <path d="M-14 -10L44 24L52 -26M4 50L14 -16L50 37M-48 24L-16 -9" stroke="#ffe29a" opacity=".69" fill="none"/>
          <path d="M-29 -44L-34 -99M-40 -95H-28M42 41L54 89" stroke="#bfd3eb" strokeWidth="2.5"/>
          <rect x="-5" y="-7" width="50" height="27" rx="2" transform="skewY(-13)" fill="#172337" stroke="#d7e8ef" strokeWidth="2"/>
          <path d="M1 0H37M1 5H37M1 10H37M1 15H37" transform="skewY(-13)" stroke="#77899d" strokeWidth="2"/>
          <g transform="translate(-30 25) rotate(-37)">
            <path d="M-41 0Q-27 -57 0 -43Q27 -41 41 0Z" fill={paint('metal')}/>
            <ellipse rx="41" ry="22" fill="#384863" stroke="#f8ffff" strokeWidth="3"/>
            <ellipse cy="3" rx="38" ry="18" fill={paint('metal')}/>
            <path d="M-33 0L0 38L34 0M0 38V-16" stroke="#2d4059" strokeWidth="2" fill="none"/>
            <rect x="-5" y="31" width="10" height="13" rx="2" fill={paint('foil')}/>
          </g>
          <circle className="orbit-beacon" cx="-34" cy="-99" r="13" fill={paint('sun')}/>
          <g className="orbit-glint" transform="translate(-275 -63)">
            <circle r="56" fill={paint('sun')}/><ellipse rx="105" ry="4" fill={paint('sun')}/>
          </g>
        </g>
      </g>
    </svg>
  </div>;
}
