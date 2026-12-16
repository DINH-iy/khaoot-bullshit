import type { CSSProperties } from 'react';
import grandma from './grandma.png';
import wallet from './wallet.png';
import robber from './robber.png';
import './romania.css';

function RomanianFlag() {
  return <g className="ro-flag">
    <path d="M0 0Q20 -8 42 -3V72Q20 67 0 75Z" fill="#043baa"/>
    <path d="M42 -3L84 6V81L42 72Z" fill="#ffd52a"/>
    <path d="M84 6Q106 12 126 2V77Q106 87 84 81Z" fill="#d41d39"/>
  </g>;
}

export function Romania() {
  return <div className="round-decor ro-set" aria-hidden="true">
    <svg viewBox="0 0 1440 810" preserveAspectRatio="none" className="round-scene">
      <circle cx="1176" cy="139" r="85" fill="#ffefac"/>
      <g className="ro-clouds" fill="#fffdf3">
        <path d="M37 134q7-33 53-32q36-73 115-27q68-3 72 38q47-2 62 21Z"/>
        <path d="M976 184q8-30 54-22q34-70 113-7q49-6 69 29Z"/>
      </g>
      <path d="M0 356L171 196L337 383L407 323L592 487L812 455L1032 273L1121 361L1281 204L1440 340V692H0Z" fill="#789cbd"/>
      <path d="M0 356L171 196L115 336L151 311L76 459M812 455L1032 273L969 408L954 387L907 484M1121 361L1281 204L1252 329L1224 310L1159 436" fill="#5378a0"/>
      <path d="M76 285L171 196L257 293L191 259L167 289L136 258ZM950 341L1032 273L1092 332L1037 316L1014 342L1008 318ZM1195 288L1281 204L1373 282L1310 257L1302 291L1258 258Z" fill="#f3f8ef"/>
      <path d="M0 382Q149 282 400 471T799 512Q1009 406 1153 457T1440 359V702H0Z" fill="#367d76"/>
      <g transform="translate(1165 274)">
        <path d="M0 224V94H62V61H130V107H177V224" fill="#fce2ac"/>
        <path d="M-19 97L12 15H31L59 97ZM39 65L91 -2L146 65ZM108 109L153 32L193 109Z" fill="#9d3435"/>
        <path d="M0 97H45V224H0ZM125 109H177V224H125Z" fill="#e1c18f"/>
        <path d="M14 117v20m15-20v20m48-52v23m23-23v23m40 17v24m19-24v24M66 142v23m22-23v23m22-23v23" stroke="#382f47" strokeWidth="8"/>
        <path d="M91 8V-61" stroke="#38434d" strokeWidth="4"/>
        <g transform="translate(93 -60) scale(.57)"><RomanianFlag/></g>
      </g>
      <path d="M0 521Q250 420 573 547T1044 531Q1235 384 1440 478V714H0Z" fill="#81ac51"/>
      {[0,1].map(side => <g key={side} transform={side ? 'translate(1440) scale(-1 1)' : undefined}>
        {Array.from({ length: 14 }, (_,i) => <g key={i} transform={`translate(${i*26} ${580+i*23%55}) scale(${(1.42-i*.073)*(i % 2 ? .74 : 1)})`}>
          <path d="M-9 0V-89H9V0" fill="#5a4034"/>
          <path d="M0 -187L-39 -111H-23L-54 -69H-32L-66 -20H66L32 -69H54L23 -111H39Z" fill={i%2 ? '#175448' : '#226451'}/>
        </g>)}
      </g>)}
      <path d="M0 571Q335 655 691 606Q1120 562 1440 611V810H0Z" fill="#568c3e"/>
      <path d="M0 648H1440V810H0Z" fill="#474e63"/>
      <path d="M0 659H1440" stroke="#d3d5ca" strokeWidth="8"/>
      <path d="M0 779H1440" stroke="#f8efce" strokeWidth="13" strokeDasharray="144 78"/>
      <g transform="translate(44 381) rotate(-5)">
        <path d="M119 264V-123" stroke="#374655" strokeWidth="14"/>
        <path d="M116 264V-123" stroke="#ccd4d3" strokeWidth="6"/>
        <g transform="translate(119 -121) scale(.93)"><RomanianFlag/></g>
        <g className="ro-arrow">
          <path d="M0 0H224L273 49L224 98H0Z" stroke="#163456" strokeWidth="12" strokeLinejoin="round" fill="#135395"/>
          <path d="M0 0H224L273 49L224 98H0Z" stroke="#fffcf1" strokeWidth="5" strokeLinejoin="round" fill="none"/>
          <text x="21" y="66" fill="white" fontFamily="Arial, sans-serif" fontSize="49" fontWeight="bold">Brașov</text>
          <path d="M207 49h32m-16-16 16 16-16 16" stroke="white" strokeWidth="7" fill="none"/>
        </g>
      </g>
    </svg>
    <div className="ro-heist">
      <div className="ro-chase">
        <div className="ro-granny">
          <img src={grandma} alt=""/>
          <img className="ro-pocket-wallet" src={wallet} alt=""/>
          <span className="ro-pocket"/>
          <strong>!</strong>
        </div>
      </div>
      <div className="ro-scout"><img src={robber} alt=""/></div>
      <div className="ro-crook">
        <img className="ro-carried" src={wallet} alt=""/>
        <img className="ro-runner" src={robber} alt=""/>
      </div>
    </div>
    <div className="ro-dust">
      {Array.from({length: 30}, (_,i) => <i key={i} style={{
        '--x': (i*37%64)+'cqi', '--y': (-2-i*17%18)+'cqi', '--lag': (1.97+i*.012)+'s',
      } as CSSProperties}/>)}
    </div>
    <img className="ro-peek" src={grandma} alt=""/>
  </div>;
}
