import torso from './ogre-torso.png';
import dress from './snow-dress.png';
import william from './elf-face.webp';
import './snowglobe.css';

type Props = { id: string };

export function SantaHat({ id }: Props) {
  return <g transform="rotate(5 400 120)">
    <path d="M339 122Q353 29 437 37Q508 45 510 118L464 79L465 128Z" fill={`url(#${id}-red)`}/>
    <path d="M458 70Q443 82 436 117L465 117Z" fill="#790a1f" opacity=".58"/>
    <path d="M339 129Q394 99 466 130" stroke="#fff9ee" strokeWidth="27" strokeLinecap="round" fill="none"/>
    <circle cx="509" cy="118" r="20" fill="#fff9ee"/>
  </g>;
}

function Crystal({ id }: Props) {
  return <g transform="translate(400 529)">
    <defs>
      <radialGradient id={id+'-ice'} cx=".4" cy=".35" r=".7">
        <stop stopColor="#e9ffff"/><stop offset=".45" stopColor="#78d3e2"/>
        <stop offset=".84" stopColor="#34447f"/><stop offset="1" stopColor="#9bffff"/>
      </radialGradient>
      <linearGradient id={id+'-skin'} x2="0" y2="1">
        <stop stopColor="#783833"/><stop offset=".6" stopColor="#bf7468"/><stop offset="1" stopColor="#a2544b"/>
      </linearGradient>
      <clipPath id={id+'-ball'}><circle r="107"/></clipPath>
    </defs>
    <path d="M-65 86H65L90 126H-90Z" fill="#b87922" stroke="#4b2612" strokeWidth="6"/>
    <path d="M-83 116H83" stroke="#ffe595" strokeWidth="9"/>
    <circle r="110" fill={`url(#${id}-ice)`} stroke="#e0ffff" strokeWidth="6"/>
    <g clipPath={`url(#${id}-ball)`}>
      <g className="crystal-face">
        <image href={william} x="-198" y="-221" width="441" height="588"/>
        <g className="crystal-blink" fill={`url(#${id}-skin)`}>
          {[-1, 1].map(side => <g key={side} transform={`translate(${side * 24 - 3} ${2 - side * 1.5}) rotate(-4)`}>
            <path d="M-13 3Q-10 -7 0 -6Q9 -6 13 3Q1 8 -13 3"/>
            <path d="M-12 2Q0 7 12 2" fill="none" stroke="#572d2b" strokeWidth="1.5"/>
          </g>)}
        </g>
      </g>
      <path d="M-95 34Q-39 138 80 50Q10 169 -95 34" fill="#cffcff" opacity=".54"/>
      <ellipse cx="-34" cy="-79" rx="38" ry="12" transform="rotate(-29 -34 -79)" fill="white" opacity=".78"/>
      <circle cx="-79" cy="-36" r="7" fill="white"/>
    </g>
    <g className="crystal-flash" fill="#fffde1">
      {[-1,1].map(side => <path key={side} transform={`scale(${side} 1) translate(93 -65)`}
        d="M0 -43Q3 -3 32 0Q3 3 0 43Q-3 3 -32 0Q-3 -3 0 -43"/>)}
    </g>
  </g>;
}

// The shoulder, elbow and wrist are at (179,126), (113,176) and (74,217)
// on the uploaded cutout. Keep the elbow inside the rotating upper arm so it
// follows the shoulder without stretching the image during the polish.
function OgreArm({ id, rub }: Props & { rub: boolean }) {
  return <g transform={rub ? 'translate(282 315)' : 'translate(518 315) scale(-1 1)'}>
    <g className={rub ? 'globe-arm globe-rub' : 'globe-arm'}>
      <g transform="rotate(-143) scale(2.45) translate(-179 -126)" clipPath={`url(#${id}-upper)`}>
        <use href={'#'+id+'-ogre'}/>
      </g>
      <use href={'#'+id+'-velvet'} transform="translate(-85 0) scale(1.32 1.48)"/>
      <g transform="translate(203 0)">
        <g className="globe-hand">
          <g transform="translate(69 0) rotate(-23) translate(-69 0) scale(1 -1) rotate(-134) scale(1.4 1.65) translate(-113 -176)" clipPath={`url(#${id}-lower)`}>
            <use href={'#'+id+'-ogre'}/>
          </g>
          <use href={'#'+id+'-velvet'} transform="translate(106 0) scale(-.67 .95)"/>
        </g>
      </g>
    </g>
  </g>;
}

export function SnowDress({ id }: Props) {
  return <>
    <defs>
      <linearGradient id={id+'-red'} x2=".3" y2="1">
        <stop stopColor="#fa3243"/><stop offset="1" stopColor="#8e0323"/>
      </linearGradient>
      <linearGradient id={id+'-green'}>
        <stop stopColor="#858626"/><stop offset=".44" stopColor="#c8c544"/><stop offset="1" stopColor="#76721b"/>
      </linearGradient>
      <image id={id+'-ogre'} href={torso} width="480" height="416"/>
      {/* A strip of the dress follows each arm segment, with the original fur at the cuff. */}
      <clipPath id={id+'-cuff'}><path d="M77 411H179V451Q143 457 77 451Z"/></clipPath>
      <clipPath id={id+'-seam'}><path d="M3 0Q5 -45 55 -47L216 -44Q261 -44 261 0Q261 44 216 44L55 47Q5 45 3 0"/></clipPath>
      <g id={id+'-velvet'}>
        <g clipPath={`url(#${id}-seam)`}>
          <image href={dress} width="600" height="798" transform="translate(-236 -495) scale(1.21 1)"/>
        </g>
        <g transform="translate(44 129) rotate(-90) translate(0 -437)" clipPath={`url(#${id}-cuff)`}>
          <image href={dress} width="600" height="798"/>
        </g>
      </g>
      <clipPath id={id+'-upper'}>
        <path d="M92 156L158 103C180 84 209 101 201 127Q197 143 179 155L134 191C104 215 78 184 92 156"/>
      </clipPath>
      <clipPath id={id+'-lower'}>
        <path d="M4 300V185L73 172L109 216L93 226L94 300Z"/>
      </clipPath>
      <clipPath id={id+'-fabric'}><path d="M150 178H442V398L430 462L456 721L145 750L160 496L183 400Z"/></clipPath>
      <g id={id+'-gown'} clipPath={`url(#${id}-fabric)`}><image href={dress} width="600" height="798"/></g>
    </defs>
    <path d="M260 562L266 824H371L398 595L436 824H541L537 554Z" fill="#241930"/>
    <path d="M263 721L370 727M432 727L540 721" stroke="#f9edda" strokeWidth="23"/>
    <path d="M305 229Q400 201 495 229Q555 242 545 319H255Q250 244 305 229" fill={`url(#${id}-green)`}/>
    <path d="M260 306H540L510 429L553 656Q400 696 247 656L290 429Z" fill="#650b22"/>
    <path d="M270 653Q400 681 530 653" stroke="#fff4e5" strokeLinecap="round" strokeWidth="21" strokeDasharray="5 11" fill="none"/>
    <clipPath id={id+'-chest'}>
      <path d="M259 304Q262 234 339 227Q395 291 462 244Q544 253 541 318L491 446L314 457Z"/>
    </clipPath>
    <g clipPath={`url(#${id}-chest)`}>
      <use href={'#'+id+'-ogre'} transform="translate(400 358) scale(2.07) translate(-256 -150)"/>
    </g>
    <Crystal id={id}/>
    {[-1,1].map(side => <g key={side} transform={`translate(400 129) scale(${side*1.14} .78)`}>
      <clipPath id={id+'-half'+side}><rect x="-2" width="160" height="798"/></clipPath>
      <g className="globe-panel">
        <g clipPath={`url(#${id}-half${side})`}><use href={'#'+id+'-gown'} x="-300"/></g>
      </g>
    </g>)}
    <OgreArm id={id} rub={false}/><OgreArm id={id} rub/>
  </>;
}

export function Snowfall() {
  return <svg className="round-scene globe-snow" viewBox="0 0 1440 810" aria-hidden="true">
    {[0,1,2].map(layer => <g key={layer} style={{ animationDuration: (12-layer*3)+'s' }} fill="#fff">
      {[0,-810].map(y => <g key={y} transform={`translate(0 ${y})`}>
        {Array.from({ length: 64 }, (_,i) => <circle key={i} cx={(i*373+layer*227)%1440}
          cy={(i*i*47+layer*83)%810} r={1.6+layer*1.32} opacity={.35+(i%6)*.1}/>)}
      </g>)}
    </g>)}
  </svg>;
}
