import { useId, type CSSProperties } from 'react';
import './jungle.css';

function Explorer() {
  return <g transform="translate(652 -292)">
    <g className="jungle-vine">
      <path d="M0 0Q-28 404 0 713Q15 818 -31 907" stroke="#193f29" strokeWidth="17" fill="none" />
      <path d="M-4 0Q-32 404 -4 713Q11 818 -35 907" stroke="#95b741" strokeWidth="6" fill="none" />
      {[280, 415, 548, 785].map((y,i) => <path key={y} transform={`translate(${i === 3 ? 1 : -14} ${y}) scale(${i%2 ? 1 : -1} 1)`}
        d="M0 0Q23 -50 84 -41Q62 14 0 0" fill="#87c736" stroke="#1b632e" strokeWidth="4" />)}
      <g transform="translate(0 655)">
        <g className="jungle-pilot" stroke="#381e28" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round">
          <path d="M100 217C213 276 275 180 230 150S169 184 200 191" fill="none" strokeWidth="30" />
          <path d="M100 217C213 276 275 180 230 150S169 184 200 191" fill="none" stroke="#995126" strokeWidth="16" />
          <path d="M65 199Q9 239 22 270Q43 287 61 264L95 226M115 194Q146 260 183 240L185 218L147 176" fill="#a45728" />
          <path d="M76 118Q12 174 47 222Q94 248 150 214L132 121" fill="#995126" />
          <ellipse cx="93" cy="189" rx="38" ry="37" fill="#ffc47d" stroke="none" />
          <path d="M61 144C-20 130 -32 30 -9 6" fill="none" strokeWidth="34" />
          <path d="M61 144C-20 130 -32 30 -9 6" fill="none" stroke="#a45728" strokeWidth="19" />
          <path d="M-18 -14Q11 -34 22 -21Q35 -9 23 0Q37 17 10 25Q-24 34 -30 16Z" fill="#ffc47d" />
          <path d="M121 135Q157 171 216 85" fill="none" strokeWidth="33" />
          <path d="M121 135Q157 171 216 85" fill="none" stroke="#a45728" strokeWidth="18" />
          <path d="M198 97Q167 61 191 61L203 69Q198 28 213 28L223 58Q240 23 248 41L239 70Q265 61 259 80Q240 111 210 104Z" fill="#ffca89" />
          <path d="M57 123L150 116Q208 136 243 115L225 140L260 160Q201 181 147 143Q96 173 57 143Z" fill="#f54227" />
          <g className="jungle-head">
            {[16,168].map(x => <g key={x}><circle cx={x} cy="65" r="36" fill="#954223" /><circle cx={x} cy="67" r="21" fill="#ff9e7d" stroke="none" /></g>)}
            <path d="M12 74Q-5 5 61 -12L46 -35L83 -23L108 -42L111 -23Q190 -13 177 76Q171 138 97 143Q31 140 12 74Z" fill="#9b4d25" />
            <path d="M92 55C20 0 -7 100 59 121Q89 142 134 121C198 95 158 3 92 55Z" fill="#ffd393" stroke="none" />
            {[62,127].map(x => <g key={x}><ellipse cx={x} cy="71" rx="10" ry="15" fill="#311e27" stroke="none" /><circle cx={x+3} cy="65" r="4" fill="white" stroke="none" /></g>)}
            <path d="M70 97Q98 111 124 94Q104 139 70 97Z" fill="#f46761" strokeWidth="5" />
            <path d="M90 84L99 84" />
            <path d="M15 27L170 6" strokeWidth="20" />
            {[53,131].map((x,i) => <g key={x} transform={`translate(${x} ${i ? 7 : 18}) rotate(-9)`}>
              <rect x="-36" y="-25" width="72" height="51" rx="21" fill="#ffb629" />
              <rect x="-25" y="-16" width="50" height="32" rx="13" fill="#156778" strokeWidth="4" />
              <path d="M-15 3L-4 -8M-5 9L11 -7" stroke="#92faf1" strokeWidth="5" />
            </g>)}
          </g>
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
    <Explorer />
    {Array.from({ length: 18 }, (_,i) => <g key={i} transform={`translate(${i*347%1440} -100)`}>
      <use className="jungle-shower" href={'#'+id+'leaf'} color={i%2 ? '#9ebc32' : '#559a32'}
        style={{ '--lag': .61+i*.052+'s', '--drift': (i%2 ? -1 : 1)*(120+i*16)+'px' } as CSSProperties} />
    </g>)}
  </svg>;
}
