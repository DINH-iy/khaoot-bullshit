import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import photo from './shrek.png';
import './swamp.css';
import { SantaHat, SnowDress, Snowfall } from './snowglobe.js';

// Source-space silhouettes keep the baked-in checkerboard out of the picture.
// The crown uses a lower, rounded arc. The sleeves pivot at the vest seams.
function Ogre({ id, festive }: { id: string; festive: boolean }) {
  const part = (name: string) => <g clipPath={`url(#${id}-${name})`}><use href={'#'+id+'-photo'} /></g>;
  return <g className="bog-breath">
    <defs>
      <image id={id+'-photo'} href={photo} width="840" height="859" />
      <clipPath id={id+'-body'}><path d="M286 179Q291 176 305 184L342 181L467 189L500 180Q512 181 516 240L519 329L511 336Q526 406 503 464L533 548L548 626H229L248 543L276 463Q253 395 270 331L265 322Z" /></clipPath>
      <clipPath id={id+'-face'}><path d="M346 148C362 119 380 107 405 107C433 107 449 126 461 153Q467 166 470 181C486 237 449 290 398 291Q349 290 326 236Q317 204 338 162Z" /></clipPath>
      {/* The roots overlap the face so the ears stay attached as they pivot. */}
      <clipPath id={id+'-ear-left'}><path d="M338 162Q343 145 308 145Q307 136 318 123Q338 154 346 148L353 151L344 169Z" /></clipPath>
      <clipPath id={id+'-ear-right'}><path d="M461 153Q471 173 487 145Q492 139 500 162Q475 164 470 181L461 181L454 157Z" /></clipPath>
      <clipPath id={id+'-left'}><path d="M286 190Q235 190 194 216L153 200Q138 186 138 152C138 134 99 129 104 158L109 188L102 188Q94 143 70 152Q49 165 82 195L79 197C56 164 15 189 53 214L61 228Q16 215 7 231Q0 245 25 248L51 248L76 269Q79 319 144 318Q168 317 202 298Q231 288 267 295L287 279Z" /></clipPath>
      <clipPath id={id+'-right'}><path d="M502 189Q552 198 599 201Q593 183 629 188L645 194Q676 182 676 148C664 103 703 102 704 126L704 167L710 174L713 155C715 138 759 140 747 160L738 175Q754 162 767 174Q778 183 759 197L755 209L816 207Q835 208 834 220Q833 233 812 230L768 231L738 250Q729 322 631 292Q621 281 516 288Z" /></clipPath>
      <linearGradient id={id+'-lid'} x2="0" y2="1"><stop stopColor="#655324"/><stop offset=".54" stopColor="#b6ae44"/><stop offset="1" stopColor="#878023"/></linearGradient>
      <g id={id+'-eyelid'}>
        <path d="M418 173Q436 152 460 171L461 181Q436 184 418 173" fill={`url(#${id}-lid)`} />
        <path d="M421 174Q439 166 457 179" fill="none" stroke="#483516" strokeWidth="4" strokeLinecap="round" />
        <path d="M456 177L464 175M456 179L462 183" stroke="#584323" strokeWidth="2" />
      </g>
    </defs>
    {festive ? <SnowDress id={id} /> : <>
    <g className="bog-climbing-body">
      <g className="bog-arm-far">{part('left')}</g>
      <g className="bog-arm-near">{part('right')}</g>
      <path d="M263 219Q266 184 297 192L332 258L273 282ZM483 207Q510 176 534 222L509 284L482 275Z" fill="#503d2c" />
      {part('body')}
    </g>
    <g className="bog-close-up">
      {/* Keep the original straight sleeve tucked under the vest seam. */}
      <g transform="translate(495 231) scale(.77) translate(-507 -231)">{part('right')}</g>
      <ThumbsUp id={id} />
      {part('body')}
    </g>
    </>}
    <g className="bog-head">
      <g className="bog-ear bog-ear-left">{part('ear-left')}</g>
      <g className="bog-ear bog-ear-right">{part('ear-right')}</g>
      {part('face')}
      {festive && <SantaHat id={id} />}
      <use className="bog-wink" href={'#'+id+'-eyelid'} />
      <g className="bog-blink">
        <use href={'#'+id+'-eyelid'} />
        <use href={'#'+id+'-eyelid'} transform="translate(817 -7) scale(-1 1)" />
      </g>
    </g>
  </g>;
}

// Reuse the photograph at each joint. Coordinates below are in the original 840 × 859 image.
function ThumbsUp({ id }: { id: string }) {
  const crop = (name: string, transform: string) => <g transform={transform}>
    <g clipPath={`url(#${id}-${name})`}><use href={'#'+id+'-photo'} /></g>
  </g>;
  return <g transform="translate(274 233) rotate(27)">
    <defs>
      <clipPath id={id+'-sleeve'}><path d="M512 191Q552 198 593 202Q629 253 591 281Q553 281 514 288Z"/></clipPath>
      <clipPath id={id+'-cuff'}><path d="M631 244Q675 263 735 243C741 269 721 301 684 301Q640 302 630 274Z"/></clipPath>
      <clipPath id={id+'-fist'}><path d="M640 205Q668 174 695 173Q731 171 742 212Q747 251 709 260Q661 280 640 241Q631 228 640 205Z"/></clipPath>
      <clipPath id={id+'-thumb'}><path d="M673 151C670 103 703 106 703 128L704 155Q705 180 719 197Q684 224 666 205Q661 198 667 188Q675 174 673 151Z"/></clipPath>
      <clipPath id={id+'-finger'}><path d="M106 151C107 134 134 135 136 150L138 179Q136 194 123 193Q110 194 110 179Z"/></clipPath>
      <clipPath id={id+'-knuckle'}><path d="M674 132C671 110 700 108 703 125L701 157Q701 174 687 173Q675 173 676 157Z"/></clipPath>
    </defs>
    {crop('sleeve','translate(26 -8) rotate(-27) scale(-1.32 1.03) translate(-513 -238)')}
    <g className="bog-approval">
      {crop('cuff','translate(-54 10) rotate(-10) scale(.79 .86) translate(-684 -260)')}
      <g transform="translate(-116 0) scale(-1 1)">
        {crop('fist','translate(-58 -30) rotate(76) scale(.87 .86) translate(-690 -222)')}
        {crop('thumb','translate(-78 -65) rotate(-12) scale(.99 .85) translate(-688 -170)')}
        <g style={{ filter: 'drop-shadow(-1px 3px 2px #30230d99)' }}>
          {crop('finger','translate(-45 -64) rotate(75) scale(.69 .89) translate(-122 -167)')}
          {crop('knuckle','translate(-42 -47) rotate(82) scale(.74 .87) translate(-689 -143)')}
          {crop('finger','translate(-42 -30) rotate(87) scale(.66 .79) translate(-122 -167)')}
          {crop('knuckle','translate(-46 -14) rotate(94) scale(.59 .66) translate(-689 -143)')}
        </g>
      </g>
    </g>
  </g>;
}

// Each stroke follows a fingertip, including the little bends where it changes direction.
const grooves = [
  'M43 13C12 6 6 84 32 87C69 94 70 14 43 13Z',
  'M14 34C22 31 33 23 40 13C39 37 34 62 40 86M18 87Q36 83 58 87',
  'M13 30C19 7 60 3 58 30C57 51 24 48 13 83Q31 89 60 84',
  'M14 20C49 -3 77 30 33 46C73 44 64 101 12 82',
  'M37 12Q26 29 11 57Q31 62 64 56M53 32Q48 58 51 88',
  'M59 13Q41 16 21 13L16 47C65 26 78 98 15 84',
  'M54 12C21 9 2 74 28 85C60 99 77 43 40 44Q24 44 15 60',
  'M11 17Q31 11 62 16C44 40 32 62 27 88',
  'M37 47C4 40 13 9 39 13C69 14 61 39 37 47C6 56 6 88 37 87C68 86 66 57 37 47Z',
  'M56 42C42 69 5 53 15 26C21 8 53 5 58 30Q65 59 32 88',
];

export function MudNumber({ value }: { value: string }) {
  const id = useId();
  const width = value.length * 80;
  return <svg className="bog-digits" role="img" aria-label={value} viewBox={`0 0 ${width} 100`}
    style={{ width: width * .0068 + 'em', height: '.68em' }}>
    <defs>
      <linearGradient id={id+'-fill'} gradientUnits="userSpaceOnUse" x1="0" x2="8" y1="0" y2="100">
        <stop stopColor="#566736"/><stop offset=".23" stopColor="#9eb963"/>
        <stop offset=".61" stopColor="#b8cd77"/><stop offset=".91" stopColor="#97ac58"/><stop offset="1" stopColor="#d0df93"/>
      </linearGradient>
      <pattern id={id+'-silt'} patternUnits="userSpaceOnUse" width="38" height="31">
        <path d="M5 8l2-1 1 2-2 1zM26 23l3-1-1 3z" fill="#573312" opacity=".54"/>
        <circle cx="18" cy="12" r=".7" fill="#472e12"/><circle cx="31" cy="5" r=".9" fill="#f3f5b0"/>
      </pattern>
    </defs>
    {Array.from(value, (digit, i) => <g key={i} transform={`translate(${i*80+3} 0) rotate(${i%2 ? 3 : -3} 36 50)`}
      strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={grooves[Number(digit)]} stroke="#2b1d0e" strokeWidth="26"/>
      <path d={grooves[Number(digit)]} stroke={`url(#${id}-fill)`} strokeWidth="22"/>
      <path d={grooves[Number(digit)]} stroke={`url(#${id}-silt)`} strokeWidth="22"/>
    </g>)}
  </svg>;
}

export function MudEdge({ id }: { id: string }) {
  return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs><filter id={id} x="-20%" y="-25%" width="140%" height="150%" colorInterpolationFilters="sRGB">
      {/* Fixed noise keeps the chipped rim registered with the digits throughout the reveal. */}
      <feTurbulence type="fractalNoise" baseFrequency=".038 .048" numOctaves="3" seed="12" result="earth"/>
      <feDisplacementMap in="SourceGraphic" in2="earth" scale="8" xChannelSelector="R" yChannelSelector="G" result="carving"/>
      <feOffset in="carving" dy="3" result="lip"/>
      <feGaussianBlur in="lip" stdDeviation="1.8" result="softLip"/>
      <feComposite in="carving" in2="softLip" operator="out" result="rim"/>
      <feFlood floodColor="#291607" floodOpacity=".79"/>
      <feComposite in2="rim" operator="in"/>
      <feComposite in2="carving" operator="atop"/>
    </filter></defs>
  </svg>;
}

// A first visit may still be fetching the cutout. Keep the opening bank on screen until
// the image can paint, then mount the animation and its audio together at time zero.
export function SwampOpening({ children }: { children: ReactNode }) {
  const id = useId();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    const start = () => { if (active) setReady(true); };
    const image = new Image();
    image.src = photo;
    const timeout = window.setTimeout(start, 1200);
    void image.decode().then(start, start);
    return () => { active = false; clearTimeout(timeout); };
  }, []);
  return ready ? children : <div className="round-card round-intro round-g-swamp" aria-hidden="true">
    <svg className="round-scene" viewBox="0 0 1440 810" preserveAspectRatio="none"><Bank id={id}/></svg>
  </div>;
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

/** Overhead cut. The small pools and the lettering catch the same light. */
function MudFlat({ id }: { id: string }) {
  return <g className="bog-ground">
    <foreignObject width="1440" height="810"><div className="bog-earth" /></foreignObject>
    <defs>
      <linearGradient id={id+'-water'} x2=".12" y2="1">
        <stop stopColor="#26331a"/><stop offset=".27" stopColor="#698342"/>
        <stop offset=".72" stopColor="#aabb69"/><stop offset="1" stopColor="#808c4e"/>
      </linearGradient>
      <g id={id+'-print'}>
        <path d="M-128 8C-140 -15 -112 -44 -70 -38S-24 -68 14 -57S36 -27 71 -30S112 -19 122 3S79 41 45 38S-10 56 -56 28S-112 41 -128 8Z"
          fill={`url(#${id}-water)`} stroke="#281b10" strokeWidth="9" />
        <path d="M-119 11Q-112 23 -80 19M33 35Q61 37 78 30M80 29L91 24" fill="none" stroke="#f8f2bf" strokeWidth="4" strokeLinecap="round" />
        <ellipse className="bog-ripple" cx="-15" cy="-9" rx="33" ry="12" stroke="#e0eab3" strokeWidth="2" fill="none" />
      </g>
    </defs>
    {['translate(114 63) rotate(-17) scale(1.47)','translate(1272 53) rotate(16) scale(1.52)',
      'translate(90 537) rotate(-7) scale(.67)','translate(288 764) rotate(13)','translate(1101 761) rotate(-15)',
      'translate(78 348) rotate(-30) scale(.32)','translate(276 136) rotate(28) scale(.23)'].map(t =>
      <use key={t} href={'#'+id+'-print'} transform={t} />)}
    {Array.from({ length: 68 }, (_,i) => <g key={i} transform={`translate(${i*277%1440} ${i%2 ? 785-i*53%117 : i*37%124}) scale(${.23+(i%11)*.08})`}>
      <ellipse rx="9" ry="7" fill="#26160c" opacity=".82" />
      <ellipse cy="-3" rx="8" ry="6" fill="#755a3c" />
      <ellipse cx="-3" cy="-6" rx="3" ry="1.5" fill="#c6a479" />
    </g>)}
    <g className="bog-channel" transform="translate(0 14)">
      <defs>
        <filter id={id+'-furrow'} x="-8%" y="-15%" width="116%" height="130%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".019 .054" numOctaves="3" seed="23" result="clumps"/>
          <feDisplacementMap in="SourceGraphic" in2="clumps" scale="29" xChannelSelector="R" yChannelSelector="G"/>
          <feGaussianBlur stdDeviation="1.7"/>
        </filter>
        <linearGradient id={id+'-cut'} x2="0" y2="1">
          <stop stopColor="#0d0707" stopOpacity=".98"/>
          <stop offset=".14" stopColor="#190e09" stopOpacity=".92"/>
          <stop offset=".25" stopColor="#452917" stopOpacity=".74"/>
          <stop offset=".46" stopColor="#301a10" stopOpacity=".56"/>
          <stop offset=".79" stopColor="#261309" stopOpacity=".65"/>
          <stop offset=".92" stopColor="#170c08" stopOpacity=".93"/>
          <stop offset="1" stopColor="#926844" stopOpacity=".75"/>
        </linearGradient>
      </defs>
      <g filter={`url(#${id}-furrow)`}>
        <path d="M206 310C309 218 436 222 569 218S965 246 1193 207C1133 244 1121 309 1146 349S1161 418 1247 458C935 447 811 510 521 490Q325 483 176 513Q255 467 242 388T206 310Z" fill={`url(#${id}-cut)`}/>
        <path d="M203 304Q326 193 611 212T1199 200Q1028 245 722 228T203 304M197 515Q356 470 554 492T976 477L1204 460Q1073 486 824 509T456 514Z" fill="#906442" opacity=".8"/>
        <path d="M234 296Q386 201 681 223T1173 207M257 493Q386 467 551 487T901 485T1193 456" fill="none" stroke="#c6a37b" strokeWidth="5" strokeDasharray="61 18 27 65 6 19" opacity=".85"/>
        <path d="M256 332Q407 263 634 275T1115 253M242 447Q396 429 563 452T1100 428" fill="none" stroke="#a57d54" strokeWidth="12" opacity=".27"/>
        <path d="M253 320Q374 266 546 259T1015 264M309 403Q482 396 567 410M755 465L1105 435" fill="none" stroke="#1b0e08" strokeWidth="11" opacity=".52"/>
      </g>
    </g>
    <g className="bog-traces">
      {Array.from({length: 5},(_,i) => <path key={i}
        d={`M1490 ${346+i*75} Q760 ${-43+i*113} -120 ${455+i*66}`}
        fill="none" stroke="#301c0e" strokeWidth={23 + i*2} strokeLinecap="round" pathLength="1" />)}
    </g>
  </g>;
}

export function SwampScene({ festive = false }: { festive?: boolean }) {
  const id = 'bog'+useId().replace(/:/g,'');
  return <><svg className="round-scene bog-scene" viewBox="0 0 1440 810" preserveAspectRatio="none" aria-hidden="true">
    <Bank id={id} />
    <MudFlat id={id} />
    <g className="bog-actor">
      <g transform="translate(-405 -185)"><Ogre id={id} festive={festive} /></g>
    </g>
    <path className="bog-water" d="M0 681Q117 655 337 679T636 675Q711 665 830 687T1131 671T1440 682V810H0Z" fill={`url(#${id}-pool)`} />
    <g className="bog-ripples">
      {[0,1,2].map(i=><ellipse key={i} cx="720" cy="694" rx={198+i*93} ry={23+i*14} fill="none" stroke="#c29559" strokeWidth={7-i*2} opacity=".53" />)}
      {Array.from({length: 35},(_,i)=><circle key={i} className="bog-splash" cx={368+i*23} cy="687" r={5+i*13%19}
        fill={i%2 ? '#855939' : '#52351e'} style={{'--dx': (i-15)*16+'px','--dy': -(95+i*67%280)+'px','--wait': (.21+(i*17%39)/100)+'s'} as CSSProperties} />)}
    </g>
  </svg>
  <svg className="round-scene bog-front" viewBox="0 0 1440 810" preserveAspectRatio="none" aria-hidden="true">
    <g className="bog-wipe">
      <radialGradient id={id+'-clod'} cx=".36" cy=".26" r=".75">
        <stop stopColor="#967353"/><stop offset=".37" stopColor="#725339"/><stop offset="1" stopColor="#382717"/>
      </radialGradient>
      <g className="bog-palm">
        {Array.from({ length: 26 }, (_,i) => <ellipse key={i} cx={-170+i*43%123} cy={-218+i*19}
          rx={25+i*11%52} ry={23+i*23%33} fill={`url(#${id}-clod)`} />)}
        {/* Turn around the forearm axis, keeping the wrist below the fingers. */}
        <g transform="rotate(-77) scale(3.35 -3.35) translate(-710 -210)" clipPath={`url(#${id}-right)`}>
          <use href={'#'+id+'-photo'} />
          <defs>
            <radialGradient id={id+'-back'} cx=".58" cy=".44" r=".56">
              <stop stopColor="#c5b340"/><stop offset=".69" stopColor="#b0a033" stopOpacity=".92"/>
              <stop offset="1" stopColor="#93862b" stopOpacity="0"/>
            </radialGradient>
            <linearGradient id={id+'-nail'} x2=".28" y2="1">
              <stop stopColor="#ded494"/><stop offset=".28" stopColor="#c8b96c"/><stop offset="1" stopColor="#958339"/>
            </linearGradient>
          </defs>
          <ellipse cx="695" cy="215" rx="66" ry="55" opacity=".56" fill={`url(#${id}-back)`} />
          {[[688,125,-6],[731,156,22],[755,183,37],[819,220,89],[611,201,-81]].map(([x,y,angle]) =>
            <g key={x} transform={`translate(${x} ${y}) rotate(${angle})`}>
              <path d="M-10 4Q-11 -10 -4 -11Q8 -13 10 -7L10 4Q0 10 -10 4" fill={`url(#${id}-nail)`} stroke="#736526" strokeWidth=".8" opacity=".87"/>
              <path d="M-7 -7Q-2 -10 6 -8" fill="none" stroke="#f8efbb" strokeWidth="1.3" opacity=".67"/>
            </g>)}
        </g>
      </g>
    </g>
  </svg>{festive && <Snowfall />}</>;
}

export function SwampFrame() {
  return <svg className="round-scene bog-frame" viewBox="0 0 1440 810" preserveAspectRatio="none" aria-hidden="true">
    {Array.from({length: 50},(_,i)=><circle key={i} className="bog-fly" cx={i*233%1440} cy={i*97%810} r={1+i%4} fill="#f3ff91" style={{ animationDelay: -i*.31+'s' }}/>)}
  </svg>;
}
