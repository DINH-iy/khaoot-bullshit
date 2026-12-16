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
      <path d="M0 640l87 6 59-5 109 11 164-12 69 8 87-10 206 13 80-9 135 3 131-9 76 9 140-4 97 8V810H0Z" fill="#b68250"/>
      <path d="M0 663l199 4 293-7 244 11 207-14 324 5 173-4v19l-300-5-384 16-300-14-456 9ZM0 754l248 6 231-14 300 18 287-5 374-19v38l-376-3-258 16-376-20-430 16Z" fill="#92603e"/>
      <path d="M0 682l237 5 212-9-259 17-190-6ZM0 790l364-14-126 11-238 12ZM916 790l334-13 190 6-192 4Z" fill="#dca46a"/>
      {Array.from({ length: 92 }, (_, i) =>
        <path key={i} transform={`translate(${i * 197 % 1440} ${655 + i * 59 % 156}) scale(${.5 + i % 5 * .25})`}
          d="M-5 0l4-3h5l4 4Z" fill={i % 3 ? '#805334' : '#ecc28a'}/>)}
      {[[74,727,.85],[325,767,1.1],[575,695,.55],[809,780,.93],[1049,712,1.16],[1326,777,.72]].map(([x,y,size],i) =>
        <g key={i} transform={`translate(${x} ${y}) scale(${size})`}>
          <path fill="#d6a168" d="M-103 6l30-17 63-5 26-7 64 6 23 14-24 18-100 6-66-7Z"/>
          <path fill="#513525" d="M-97 5l27-14 64-5 22-6 63 7 19 10-29 14-86 5-64-6Z"/>
          <path fill="#785133" d="M-81 12l20-10 49-3 40-7 41 4 16 6-22 8-77 6Z"/>
          {i % 2 === 1 && <path fill="#91aca7" d="M-75 11l50-7 29 1 32-6 44 5-20 6-82 7Z"/>}
          <path fill="#f3d099" d="M-94 5l35-17 51-3-47 6ZM-57 11l34-5 17 2Z"/>
        </g>)}
      <g transform="translate(44 326) rotate(-5)">
        <path d="M119 330V-123" stroke="#374655" strokeWidth="14"/>
        <path d="M116 330V-123" stroke="#ccd4d3" strokeWidth="6"/>
        <g transform="translate(119 -121) scale(.93)"><RomanianFlag/></g>
        <g transform="translate(-13 131) rotate(5 131 61)">
          <rect width="286" height="128" rx="8" fill="#142333" stroke="#354658" strokeWidth="9"/>
          <rect x="4" y="4" width="278" height="120" rx="5" fill="none" stroke="#9cabb2" strokeWidth="3"/>
          <g fill="#72ffab" fontFamily="Arial, sans-serif" fontWeight="bold">
            <path d="M24 33q23-21 46 0M32 41q15-13 30 0M41 49q6-6 12 0" fill="none" stroke="#72ffab" strokeWidth="6" strokeLinecap="round"/>
            <text x="84" y="49" fontSize="30" letterSpacing="2">INTERNET</text>
            {['0','1','5','10'].map((speed,i) => <text key={speed} x="143" y="99" textAnchor="middle" fontSize="49" className={`ro-speed ro-speed-${i}`}>{speed} Gbps</text>)}
            <path className="ro-meter" d="M23 112H263" stroke="#72ffab" strokeWidth="6" strokeDasharray="13 3"/>
          </g>
        </g>
        <g className="ro-arrow">
          <path d="M0 0H224L273 49L224 98H0Z" stroke="#163456" strokeWidth="12" strokeLinejoin="round" fill="#135395"/>
          <path d="M0 0H224L273 49L224 98H0Z" stroke="#fffcf1" strokeWidth="5" strokeLinejoin="round" fill="none"/>
          <text x="14" y="62" fill="white" fontFamily="Arial, sans-serif" fontSize="37" fontWeight="bold">Bucharest</text>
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
