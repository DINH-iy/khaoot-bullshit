import { useId } from 'react';

// Each panel gathers at a tieback. The hanging hem follows the pull a little later.
export function VelvetCurtains() {
  const id = useId().replace(/:/g, '');
  const paint = (key: string) => `url(#${id}-${key})`;
  return <svg className="velvet" viewBox="0 0 1600 900" preserveAspectRatio="none">
    <defs>
      <linearGradient id={id + '-fold'}>
        <stop stopColor="#240311" /><stop offset=".18" stopColor="#59071b" />
        <stop offset=".47" stopColor="#9b1028" /><stop offset=".64" stopColor="#bd2737" />
        <stop offset=".8" stopColor="#861125" /><stop offset="1" stopColor="#360315" />
      </linearGradient>
      <linearGradient id={id + '-shadow'} x2="0" y2="1">
        <stop stopColor="#18000b" stopOpacity=".87" /><stop offset=".36" stopColor="#420016" stopOpacity="0" />
        <stop offset=".59" stopColor="#28000b" stopOpacity=".47" /><stop offset=".77" stopColor="#600014" stopOpacity=".12" />
        <stop offset="1" stopColor="#16000e" stopOpacity=".66" />
      </linearGradient>
      <linearGradient id={id + '-gold'} x2="0" y2="1">
        <stop stopColor="#9e6124" /><stop offset=".35" stopColor="#ffe397" /><stop offset=".63" stopColor="#b6792f" /><stop offset="1" stopColor="#613514" />
      </linearGradient>
      <radialGradient id={id + '-swag'} cy="0" r=".95">
        <stop stopColor="#370212" /><stop offset=".41" stopColor="#8b0a23" /><stop offset=".57" stopColor="#be2536" />
        <stop offset=".68" stopColor="#630519" /><stop offset=".82" stopColor="#ae1830" /><stop offset="1" stopColor="#410313" />
      </radialGradient>
    </defs>
    {[0, 1].map(side => <g key={side} transform={side ? 'translate(1600) scale(-1 1)' : undefined}>
      <g className="velvet-sweep">
        {Array.from({ length: 7 }, (_, i) => <path key={i} transform={`translate(${i*108})`}
          d="M0 0H128Q122 347 154 930H-4Q30 583 0 0" fill={paint('fold')} />)}
        <path d="M0 0H776Q770 347 802 930H0Z" fill={paint('shadow')} />
      </g>
      <g className="velvet-wing">
        <path d="M0 0H330C325 235 242 446 113 535Q174 708 184 915H0Z" fill="#470617" />
        {[0, .22, .51, .77].map((k, i) => <path key={i} fill={paint('fold')}
          d={`M${k*316-8} 0H${(k+.3)*310}C${(k+.3)*321} 246 ${(k+.3)*222} 461 ${(k+.3)*106} 535Q${(k+.3)*161} 710 ${(k+.3)*178} 922H${k*170-8}Q${k*126} 662 ${k*96} 535C${k*212} 414 ${k*294} 256 ${k*316-8} 0`} />)}
        <path d="M0 0H337C330 246 236 460 114 535Q177 710 191 922H0Z" fill={paint('shadow')} />
        <path d="M332 0C330 246 232 460 113 535Q177 710 190 922" stroke="#d39953" strokeWidth="4" fill="none" />
        <g className="velvet-tie" fill={paint('gold')}>
          <path d="M-5 542Q66 543 115 519L120 548Q64 572 -5 570Z" />
          <path d="M99 539Q155 582 108 633" fill="none" stroke="#d8a853" strokeWidth="6" />
          <circle cx="108" cy="633" r="11" /><path d="M100 640H116L130 701Q108 709 86 701Z" />
        </g>
      </g>
    </g>)}
    {[0, 1, 2, 3, 4].map(i => <g key={i} transform={`translate(${i*340-78} -25)`}>
      <path d="M0 0H416Q218 220 0 0" fill={paint('swag')} stroke={paint('gold')} strokeWidth="5" />
      <path d="M35 17Q215 163 383 17" fill="none" stroke="#370014" strokeOpacity=".55" strokeWidth="9" />
    </g>)}
  </svg>;
}
