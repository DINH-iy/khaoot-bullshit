import { useId } from 'react';
import suit from './elf-suit.webp';
import face from './elf-face.webp';
import './elf.css';

// Paper joints in the original costume's coordinates. The two boots share one cutout.
const cuts = {
  boot: 'M302 933 C304 1000 315 1081 303 1157 Q273 1158 286 1200 L305 1185 L307 1243 Q288 1248 278 1271 L299 1260 Q289 1282 257 1287 Q216 1294 221 1323 L226 1329 Q200 1359 309 1344 L365 1327 L363 1305 Q376 1287 357 1252 L358 1183 L374 1202 Q396 1158 353 1156 C346 1093 385 1059 397 939Z',
  coat: 'M354 574 Q340 600 289 617 L307 623 Q258 635 206 664 Q151 692 170 741 L194 796 L218 823 L268 884 Q281 902 298 881 L287 902 Q274 924 274 942 Q397 973 522 942 Q518 915 509 902 L504 883 Q525 909 540 876 L587 809 Q611 795 630 732 Q650 682 587 657 L491 622 L509 613 Q474 605 447 575 Z M250 741 C280 719 279 699 308 704 Q328 716 316 801 Q297 784 271 810 L252 775 L271 765 Z M481 803 Q472 686 508 701 L550 733 L523 783 L532 810 L490 792 Z',
  hat: 'M249 402 C212 307 267 234 329 177 Q358 128 345 89 Q342 62 363 80 Q388 106 426 179 Q585 295 530 402 L523 402 Q544 267 397 265 Q259 260 255 402Z',
  ear: 'M272 411Q195 389 202 433 Q217 488 291 487Z',
  head: 'M490 856 Q800 444 1100 856 V1050L1040 1056Q1009 1290 835 1311Q666 1325 612 1130L490 1055Z',
  jaw: 'M726 1132Q793 1110 887 1124L906 1284Q823 1342 710 1280Z',
};

function Puppet() {
  const id = useId();
  const part = (name: keyof typeof cuts) => <g clipPath={`url(#${id}-${name})`}>
    <use href={`#${id}-${name === 'head' || name === 'jaw' ? 'face' : 'suit'}`} />
  </g>;
  const stocking = <>
    {part('boot')}
    <g clipPath={`url(#${id}-boot)`}>
      <path d="M288 930H410V1152Q328 1181 288 1152Z" fill="#d08a72"/>
      <path d="M288 930H410V1152Q328 1181 288 1152Z" fill={`url(#${id}-mesh)`}/>
      <path d="M280 1006Q344 1028 405 1006" stroke="#291423" strokeWidth="23" fill="none"/>
      <path d="M280 1006Q344 1028 405 1006" stroke="#f43257" strokeWidth="6" fill="none"/>
    </g>
  </>;
  return <g className="elf-walk">
    <defs>
      <pattern id={id + '-mesh'} patternUnits="userSpaceOnUse" width="31" height="38">
        <path d="M0 0L31 38M31 0L0 38" stroke="#321928" strokeWidth="4"/>
      </pattern>
      <linearGradient id={id + '-velvet'}>
        <stop stopColor="#860927"/><stop offset=".43" stopColor="#fa2642"/>
        <stop offset=".72" stopColor="#d60c30"/><stop offset="1" stopColor="#800622"/>
      </linearGradient>
      <image id={id + '-suit'} href={suit} width="800" height="1422"/>
      <image id={id + '-face'} href={face} width="1800" height="2400"/>
      {Object.entries(cuts).map(([name, d]) => <clipPath key={name} id={id + '-' + name}>
        <path clipRule="evenodd" d={d}/>
      </clipPath>)}
    </defs>
    <ellipse rx="123" ry="15" fill="#699eb4" opacity=".48"/>
    <g transform="scale(.46) translate(-400 -1348)">
      <g className="elf-leg">{stocking}</g>
      <g className="elf-kick"><g transform="translate(800 0) scale(-1 1)"><g className="elf-leg elf-other">{stocking}</g></g></g>
      <g className="elf-coat">
        {part('coat')}
        <path fill={`url(#${id}-velvet)`} d="M316 710Q361 680 400 719Q439 680 484 710Q468 765 484 821Q400 838 316 821Q332 765 316 710"/>
        <path fill="none" stroke="#ffedbf" strokeWidth="7" d="M367 724L430 764L372 805M433 724L370 764L428 805"/>
        <g className="elf-skirt">
          <path fill={`url(#${id}-velvet)`} d="M301 871Q400 897 499 871L573 949Q400 1011 227 949Z"/>
          <path fill="none" stroke="#910927" strokeWidth="10" d="M336 886L305 966M383 890L375 979M417 890L425 979M464 886L495 966"/>
          <path fill="none" stroke="#fff4dd" strokeWidth="35" strokeLinecap="round" strokeDasharray="4 20" d="M227 949Q400 1011 573 949"/>
        </g>
        <g className="elf-head">
          <g transform="translate(7 -26)">{part('ear')}</g>
          <g transform="translate(793 -26) scale(-1 1)">{part('ear')}</g>
          <g transform="translate(400 590) scale(.61) translate(-810 -1310)">
            {part('head')}
            <g className="elf-talk">
              <path fill="#431821" d="M726 1132 Q793 1110 887 1124 L880 1198 H734Z"/>
              <g className="elf-jaw">{part('jaw')}</g>
            </g>
          </g>
          <g transform="translate(400 215) scale(1.13) translate(-394 -279)">{part('hat')}</g>
        </g>
      </g>
    </g>
  </g>;
}

export function ChristmasElf() {
  return <svg className="round-scene" viewBox="0 0 1440 810" aria-hidden="true">
    {Array.from({ length: 106 }, (_, i) => <circle key={i} cx={(i*739)%1440} cy={(i*i*73)%810}
      r={i%4+1} fill="#fffadc" opacity={i%3 ? .28 : .76}/>)}
    <path d="M0 10 Q360 110 720 10 Q1080 110 1440 10" fill="none" stroke="#092526" strokeWidth="7"/>
    {Array.from({ length: 28 }, (_, i) => {
      const t = (i%14+.5)/14;
      return <g key={i} transform={`translate(${(i+.5)*1440/28} ${10+200*t*(1-t)}) rotate(${12*Math.sin(i)})`}>
        <rect x="-7" width="14" height="19" fill="#092526"/>
        <ellipse cy="28" rx="10" ry="15" fill={['#ffd674','#ff655b','#fffbd6'][i%3]}/>
      </g>;
    })}
    <path d="M0 703Q220 652 513 737T1440 644V810H0Z" fill="#c4e5e9"/>
    <path d="M0 724Q180 673 532 750T1440 707V810H0Z" fill="#fffbee"/>
    <g transform="translate(1342 709) rotate(7) scale(.79)">
      <path d="M-78 0Q-120 -88 0 -41Q84 -126 76 -32Q53 5 0 -41Q-90 -112 -78 0" fill="none" stroke="#ffcd5c" strokeWidth="16"/>
      <path fill="#c7373f" d="M-85 0H85V104H-85Z"/>
      <path fill="#ea5151" d="M-93 -28H93V5H-93Z"/>
      <path stroke="#ffcd5c" strokeWidth="28" d="M0 -28V104"/>
    </g>
    <Puppet/>
    <g className="elf-glints" fill="#ffda59">
      {[[375,581],[421,530],[395,475]].map(([x,y]) => <path key={x} transform={`translate(${x} ${y})`}
        d="M0 -29Q3 -3 20 0Q3 3 0 29Q-3 3 -20 0Q-3 -3 0 -29"/>)}
    </g>
    <g className="elf-laugh">{[0,1,2].map(i => <g key={i} transform={`translate(${475+i*300} ${394+i*40}) rotate(${i===1?8:-9})`}>
      <text className="elf-ho" style={{ animationDelay: 2.08+i*.42+'s' }} fill="#fff9dc" stroke="#cb3036"
        strokeWidth="22" paintOrder="stroke" fontFamily="Georgia,serif" fontWeight="bold" fontSize="134">HO!</text>
    </g>)}</g>
  </svg>;
}
