import { useId, type CSSProperties } from 'react';
import photo from './shrek.png';
import './swamp.css';

// Source-space silhouettes keep the baked-in checkerboard out of the picture.
// The crown uses a lower, rounded arc. The sleeves pivot at the vest seams.
function Ogre({ id }: { id: string }) {
  const part = (name: string) => <g clipPath={`url(#${id}-${name})`}><use href={'#'+id+'-photo'} /></g>;
  return <g>
    <defs>
      <image id={id+'-photo'} href={photo} width="840" height="859" />
      <clipPath id={id+'-body'}><path d="M286 179Q291 176 305 184L342 181L467 189L500 180Q512 181 516 240L519 329L511 336Q526 406 503 464L533 548L548 626H229L248 543L276 463Q253 395 270 331L265 322Z" /></clipPath>
      <clipPath id={id+'-face'}><path d="M346 148C362 119 380 107 405 107C433 107 449 126 461 153Q471 173 487 145Q492 139 500 162Q475 164 470 181C486 237 449 290 398 291Q349 290 326 236Q317 204 338 162Q343 145 308 145Q307 136 318 123Q338 154 346 148Z" /></clipPath>
      <clipPath id={id+'-left'}><path d="M286 190Q235 190 194 216L153 200Q138 186 138 152C138 134 99 129 104 158L109 188L102 188Q94 143 70 152Q49 165 82 195L79 197C56 164 15 189 53 214L61 228Q16 215 7 231Q0 245 25 248L51 248L76 269Q79 319 144 318Q168 317 202 298Q231 288 267 295L287 279Z" /></clipPath>
      <clipPath id={id+'-right'}><path d="M502 189Q551 195 601 199L639 207Q672 186 673 151L672 127Q673 106 694 113Q709 115 704 150L707 168Q711 134 740 146Q758 152 744 173Q759 163 771 178Q779 192 753 208L819 207Q834 206 836 220Q838 234 786 231L744 252Q732 326 631 293Q621 282 516 288Z" /></clipPath>
      <linearGradient id={id+'-lid'} x2="0" y2="1"><stop stopColor="#655324"/><stop offset=".54" stopColor="#b6ae44"/><stop offset="1" stopColor="#878023"/></linearGradient>
    </defs>
    <g className="bog-arm-far">{part('left')}</g>
    <g className="bog-arm-near">{part('right')}</g>
    {part('body')}
    <g className="bog-head">
      {part('face')}
      <g className="bog-wink">
        <path d="M418 173Q436 152 460 171L461 181Q436 184 418 173" fill={`url(#${id}-lid)`} />
        <path d="M421 174Q439 166 457 179" fill="none" stroke="#483516" strokeWidth="4" strokeLinecap="round" />
        <path d="M456 177L464 175M456 179L462 183" stroke="#584323" strokeWidth="2" />
      </g>
    </g>
  </g>;
}

function Bank({ id }: { id: string }) {
  return <>
    <defs>
      <radialGradient id={id+'-light'} cx=".48" cy=".35" r=".69"><stop stopColor="#a9b771"/><stop offset=".47" stopColor="#57734d"/><stop offset="1" stopColor="#102d27"/></radialGradient>
      <linearGradient id={id+'-pool'} x2="0" y2="1"><stop stopColor="#64452b"/><stop offset="1" stopColor="#27190e"/></linearGradient>
      <g id={id+'-tree'}>
        <path d="M0 0H411Q232 63 150 268Q88 522 285 660L0 723Z" fill="#263f2b" />
        <path d="M0 0H207Q86 146 84 437Q100 599 195 659L0 724Z" fill="#16291f" />
        <path d="M166 -20Q161 460 315 0M253 0Q371 261 451 -30M306 0Q442 155 510 0" fill="none" stroke="#273d20" strokeWidth="10" />
        {Array.from({length: 19},(_,i)=><path key={i} transform={`translate(${i*26} -15) scale(1 ${.35+(i*29%80)/100})`} d="M0 0Q13 84 4 175L-6 81L-15 123L-28 0" fill={i%3 ? '#324b27' : '#435c2b'} />)}
      </g>
    </defs>
    <rect width="1440" height="810" fill={`url(#${id}-light)`} />
    <path d="M693 0H922L377 654H129ZM970 0H1032L626 654H503Z" opacity=".11" fill="#ffe993"/>
    {[0,1].map(side=><g key={side} transform={side ? 'translate(1440) scale(-1 1)' : undefined}>
      <use href={'#'+id+'-tree'} />
    </g>)}
    <path d="M0 572Q366 504 710 601T1440 554V810H0Z" fill="#25412b"/>
    <path d="M0 658Q380 594 720 636T1440 642V810H0Z" fill={`url(#${id}-pool)`} />
    {Array.from({length: 39},(_,i)=><ellipse key={i} cx={i*257%1440} cy={671+i*79%137} rx={13+i*19%89} ry="3" opacity=".21" fill="#ffd496" />)}
  </>;
}

export function SwampScene() {
  const id = 'bog'+useId().replace(/:/g,'');
  return <><svg className="round-scene bog-scene" viewBox="0 0 1440 810" preserveAspectRatio="none" aria-hidden="true">
    <Bank id={id} />
    <foreignObject width="1440" height="810"><div className="bog-earth" /></foreignObject>
    <g className="bog-actor">
      <g transform="translate(-405 -185)"><Ogre id={id} /></g>
    </g>
    <path className="bog-water" d="M0 681Q117 655 337 679T636 675Q711 665 830 687T1131 671T1440 682V810H0Z" fill={`url(#${id}-pool)`} />
    <g className="bog-ripples">
      {[0,1,2].map(i=><ellipse key={i} cx="720" cy="694" rx={198+i*93} ry={23+i*14} fill="none" stroke="#c29559" strokeWidth={7-i*2} opacity=".53" />)}
      {Array.from({length: 31},(_,i)=><circle key={i} className="bog-splash" cx={368+i*23} cy="687" r={5+i*13%19}
        fill={i%2 ? '#855939' : '#52351e'} style={{'--dx': (i-15)*16+'px','--dy': -(95+i*67%280)+'px','--wait': (.21+(i*17%39)/100)+'s'} as CSSProperties} />)}
    </g>
  </svg>
  <svg className="round-scene bog-front" viewBox="0 0 1440 810" preserveAspectRatio="none" aria-hidden="true">
    <g className="bog-wipe">
      <path d="M-1630 0H-5Q148 102 37 210T67 414Q96 486 -1 556T19 810H-1630Z" fill="#4a2d17" />
      {Array.from({ length: 28 }, (_,i) => <path key={i} transform={`translate(0 ${i*31})`} d={`M-1630 0Q-822 -55 ${i*43%106} 0`} fill="none" stroke={i%2 ? '#693e20' : '#382210'} strokeWidth={10+i%6*5} strokeLinecap="round" />)}
      <g className="bog-palm" transform="translate(0 402) rotate(-72) scale(3.2) translate(-710 -210)">
        <g clipPath={`url(#${id}-right)`}><use href={'#'+id+'-photo'} /></g>
      </g>
    </g>
  </svg></>;
}

export function SwampFrame() {
  return <svg className="round-scene bog-frame" viewBox="0 0 1440 810" preserveAspectRatio="none" aria-hidden="true">
    {[0,1].map(side=><g key={side} transform={side ? 'translate(1440) scale(-1 1)' : undefined}>
      <path d="M0 810V552Q57 639 63 763L84 642L106 753L185 650L143 765L322 721L222 810Z" fill="#142510" />
      {Array.from({length: 16},(_,i)=><g key={i} transform={`translate(${i*44} 832) rotate(${-36+i*17%93}) scale(${.38+(i*53%88)/100})`}>
        <path d="M0 0Q-40 -85 22 -145Q48 -43 0 0" fill={['#536b23','#284919','#73822e','#3f5b22'][i%4]} />
        <path d="M0 0L18 -124" stroke="#9ead52" strokeWidth="3" opacity=".5" />
      </g>)}
    </g>)}
    {Array.from({length: 50},(_,i)=><circle key={i} className="bog-fly" cx={i*233%1440} cy={i*97%810} r={1+i%4} fill="#f3ff91" style={{ animationDelay: -i*.31+'s' }}/>)}
  </svg>;
}
