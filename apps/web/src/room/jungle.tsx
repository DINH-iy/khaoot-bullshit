import { useId, type CSSProperties } from 'react';
import tarzan from './tarzan.png';
import './jungle.css';

function VineSwing() {
  return <g transform="translate(652 -292)">
    <g className="jungle-vine">
      <path d="M0 0Q-28 404 0 655" stroke="#193f29" strokeWidth="13" fill="none" />
      <path d="M-3 0Q-31 404 -3 655" stroke="#95b741" strokeWidth="4" fill="none" />
      {[280, 415, 548].map((y,i) => <path key={y} transform={`translate(-10 ${y}) scale(${i%2 ? 1 : -1} 1)`}
        d="M0 0Q23 -50 84 -41Q62 14 0 0" fill="#87c736" stroke="#1b632e" strokeWidth="4" />)}
      <g transform="translate(0 655)">
        <g className="jungle-pilot">
          {/* The raised hand is the pivot. Mirror the cutout so he looks into the board. */}
          <image href={tarzan} x="-243" y="-19" width="269" height="388" transform="scale(-1 1)" />
        </g>
      </g>
    </g>
  </g>;
}

export function JungleScene() {
  const id = useId().replace(/:/g, '');
  return <svg className="round-scene jungle" aria-hidden="true" viewBox="0 0 1440 810" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id={id + 'sky'} cy=".32" r=".72">
        <stop stopColor="#589f75" /><stop offset=".54" stopColor="#136459" /><stop offset="1" stopColor="#032d33" />
      </radialGradient>
      <g id={id + 'leaf'}>
        <path d="M0 0Q49 -142 229 -113L194 -98L239 -100L266 -81Q230 -37 178 -22L191 -47L151 -14Q72 12 0 0" fill="currentColor" />
        <path d="M0 0Q112 -74 254 -84Q88 -68 0 0" fill="#cbf774" opacity=".53" />
      </g>
    </defs>
    <rect width="1440" height="810" fill={`url(#${id}sky)`} />
    <path d="M205 0H415L872 810H830ZM500 0H565L966 810H936ZM950 0H1150L688 810H639Z" fill="#fff3a6" opacity=".09" />
    {[0,1].map(side => <g key={side} transform={side ? 'translate(1440) scale(-1 1)' : undefined}>
      <path d="M0 0H376Q151 100 218 376Q284 664 495 810H0Z" fill="#063e39" />
      <path d="M0 0H186Q54 284 127 596L246 810H0Z" fill="#102f2e" />
      <path d="M129 -12Q200 488 335 -12M287 0Q412 268 506 -20" stroke="#092e2c" fill="none" strokeWidth="9" />
      <g className="jungle-fronds">
        {Array.from({ length: 19 }, (_, i) => <use key={i} href={'#'+id+'leaf'} color={['#216742','#0d4936','#47923c','#98bb3c','#073a31'][i%5]}
          transform={i<9 ? `translate(${i*69-62} -35) rotate(${48+i*39%81}) scale(${.55+(i*7%5)*.11})`
            : `translate(${(i-9)*66-148} 855) rotate(${-78+i*35%95}) scale(${.7+(i*13%7)*.09})`} />)}
      </g>
      {[0,1,2].map(i => <g key={i} transform={`translate(${45+i*92} ${637+i*59}) scale(${1-i*.15})`}>
        {[0,72,144,216,288].map(a => <ellipse key={a} transform={`rotate(${a})`} cy="-25" rx="18" ry="31" fill={i%2 ? '#ffb629' : '#f64c35'} />)}
        <circle r="14" fill="#ffe475" />
      </g>)}
    </g>)}
    {Array.from({ length: 33 }, (_,i) => <circle key={i} className="jungle-mote" cx={i*319%1440} cy={i*113%790}
      r={2+i%4} fill="#eaff86" style={{ animationDelay: -i*.43+'s' }} />)}
    <VineSwing />
    {Array.from({ length: 18 }, (_,i) => <g key={i} transform={`translate(${i*347%1440} -100)`}>
      <use className="jungle-shower" href={'#'+id+'leaf'} color={i%2 ? '#9ebc32' : '#559a32'}
        style={{ '--lag': .61+i*.052+'s', '--drift': (i%2 ? -1 : 1)*(120+i*16)+'px' } as CSSProperties} />
    </g>)}
  </svg>;
}
