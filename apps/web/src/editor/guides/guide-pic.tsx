import type { CSSProperties, ReactNode } from 'react';
import { useTexts } from '../../i18n/texts.js';
import type { GuidePicName } from './guide-book.js';

// The drawings of the Guides (board GD_pics, source GuidePic.dc.html): flat, made of the app's tokens only, so the same
// drawing works in light and dark. Drawn at 240 × 150 and scaled as a whole where they are smaller.
const C = {
  chrome: 'var(--ui-chrome)', panel: 'var(--ui-panel)', soft: 'var(--ui-soft)', border: 'var(--ui-border)', borderSoft: 'var(--ui-border-soft)', borderStrong: 'var(--ui-border-strong)',
  text: 'var(--ui-text)', muted: 'var(--ui-muted)', accent: 'var(--ui-accent)', onAccent: 'var(--ui-on-accent)', accentSoft: 'var(--ui-accent-soft)', accentText: 'var(--ui-accent-text)',
  ok: 'var(--ui-ok)', danger: 'var(--ui-danger)', bg: 'var(--ui-bg)',
};
const P = {
  note: 'M9 18V5l12-2v13 M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', play: 'M6 3l14 9-14 9z', pause: 'M6 4h4v16H6z M14 4h4v16h-4z',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9 M10.3 21a1.94 1.94 0 0 0 3.4 0', skip: 'M5 4 L15 12 L5 20 L5 4Z M19 5L19 19', next: 'M5 12h14 M12 5l7 7-7 7',
  check: 'M20 6 9 17l-5-5', plus: 'M5 12h14 M12 5v14', image: 'M3 3h18v18H3z M9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M21 15l-5-5L5 21', film: 'M3 3h18v18H3z M7 3v18 M17 3v18 M3 12h18',
  vol: 'M11 5 6 9H2v6h4l5 4z M15.54 8.46a5 5 0 0 1 0 7.07', mute: 'M11 5 6 9H2v6h4l5 4z M22 9l-6 6 M16 9l6 6',
};
const mix = (colour: string, share: number, other: string = C.panel) => `color-mix(in srgb, ${colour} ${share}%, ${other})`;
const Path = ({ d, size, fill = false, style }: { d: string; size: number; fill?: boolean; style?: CSSProperties }) =>
  <svg viewBox="0 0 24 24" width={size} height={size} className={fill ? 'gp-fill' : 'gp-line'} style={style} aria-hidden="true"><path d={d} /></svg>;
const Bar = ({ width, height = 5, colour = C.borderStrong, style }: { width: number | string; height?: number; colour?: string; style?: CSSProperties }) =>
  <span className="gp-bar" style={{ width, height, background: colour, ...style }} />;
const Text = ({ children, size = 9, style }: { children: ReactNode; size?: number; style?: CSSProperties }) => <span className="gp-t" style={{ fontSize: size, ...style }}>{children}</span>;

function Playlist() {
  return <div className="gp-col" style={{ inset: '16px 18px', gap: 6 }}>{([[false, 64, 40], [true, 52, 34], [false, 72, 46]] as const).map(([on, w1, w2], index) =>
    <div key={index} className="gp-row" style={{ height: 32, padding: '0 8px', borderRadius: 8, background: on ? C.accentSoft : C.panel, boxShadow: on ? 'none' : `0 0 0 1px ${C.border}` }}>
      <span className="gp-sq" style={{ width: 20, height: 20, borderRadius: 5, background: on ? C.accent : C.soft, color: on ? C.onAccent : C.muted }}><Path d={P.note} size={11} /></span>
      <span className="gp-stack"><Bar width={w1} colour={C.text} style={{ opacity: .75 }} /><Bar width={w2} height={4} /></span>
      <span className="gp-sq" style={{ width: 20, height: 20, borderRadius: 6, background: on ? `color-mix(in srgb, ${C.accent} 16%, transparent)` : 'transparent', color: on ? C.accentText : C.text }}><Path d={on ? P.pause : P.play} size={10} fill /></span>
    </div>)}</div>;
}

/** Background music, Its own song (chosen), Quieter and Silence: the Music tab's four cards. */
function Cards() {
  const t = useTexts('guides-ui');
  return <div className="gp-grid" style={{ inset: '14px 16px', gridTemplateColumns: '1fr 1fr', gap: 6 }}>{([['picBackground', P.note, false], ['picOwnSong', P.note, true], ['picQuieter', P.vol, false], ['picSilence', P.mute, false]] as const).map(([word, icon, on]) =>
    <div key={word} className="gp-col-flow" style={{ justifyContent: 'center', gap: 6, padding: '0 10px', borderRadius: 9, background: on ? C.accentSoft : C.panel, boxShadow: on ? `inset 0 0 0 1.5px ${C.accent}` : `inset 0 0 0 1px ${C.border}` }}>
      <span style={{ color: on ? C.accentText : C.muted }}><Path d={icon} size={13} /></span><Text style={{ color: on ? C.accentText : C.text }}>{t(word)}</Text>
    </div>)}</div>;
}

function Mixer() {
  const lanes = [[C.accent, [[42, 150, '0,30 20,30 30,70 80,70 100,30']]], [C.accentText, [[70, 70, '0,100 15,25 80,25 100,100']]], [C.muted, [[130, 34, '0,60 100,20'], [176, 26, '0,100 30,30 100,30']]]] as const;
  return <div className="gp-box" style={{ inset: 14, borderRadius: 9, background: C.panel, boxShadow: `0 0 0 1px ${C.border}`, overflow: 'hidden' }}>
    <div className="gp-row" style={{ height: 14, gap: 38, paddingLeft: 46, borderBottom: `1px solid ${C.border}` }}>{[1, 2, 3, 4].map(tick => <span key={tick} style={{ width: 1, height: 6, background: C.borderStrong }} />)}</div>
    {lanes.map(([colour, clips], index) => <div key={index} style={{ position: 'relative', height: 34, borderBottom: `1px solid ${C.border}` }}>
      <span className="gp-abs" style={{ left: 0, top: 0, bottom: 0, width: 40, background: C.chrome, boxShadow: `inset 3px 0 0 ${colour}, inset -1px 0 0 ${C.border}` }} />
      <Bar width={22} height={4} colour={C.muted} style={{ position: 'absolute', left: 9, top: 10 }} />
      <span className="gp-row gp-abs" style={{ left: 9, top: 19, gap: 2 }}><span style={{ width: 8, height: 6, borderRadius: 2, background: C.border }} /><span style={{ width: 8, height: 6, borderRadius: 2, background: C.border }} /></span>
      {clips.map(([x, width, envelope]) => <span key={x} className="gp-abs" style={{ left: x, width, top: 6, height: 22, borderRadius: 5, background: mix(colour, 18),
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${colour} 50%, transparent)`, backgroundImage: `repeating-linear-gradient(90deg, color-mix(in srgb, ${colour} 45%, transparent) 0 1.5px, transparent 1.5px 4px)`, backgroundSize: '100% 60%', backgroundPosition: '0 50%', backgroundRepeat: 'no-repeat' }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="gp-fill-box" aria-hidden="true"><polyline points={envelope} fill="none" stroke={colour} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg></span>)}
    </div>)}
    <span className="gp-abs" style={{ left: 118, top: 0, bottom: 0, width: 1.5, background: C.danger }} />
  </div>;
}

function Moment() {
  const t = useTexts('guides-ui');
  return <div className="gp-col" style={{ left: 12, right: 12, top: '50%', translate: '0 -50%', gap: 6 }}>
    <div className="gp-row" style={{ gap: 6, height: 34, padding: '0 6px', borderRadius: 9, background: C.panel, boxShadow: `0 0 0 1px ${C.border}` }}>
      <span className="gp-sq" style={{ width: 20, height: 20, borderRadius: 6, background: C.soft, color: C.muted }}><Path d={P.bell} size={11} /></span>
      <Text size={8.5} style={{ flex: 1, minWidth: 0, overflow: 'hidden', color: C.muted }}>{t('picSame')}</Text>
      <Text style={{ padding: '4px 6px', borderRadius: 5, boxShadow: `inset 0 0 0 1px ${C.border}` }}>{t('picChange')}</Text>
      <span className="gp-sq" style={{ width: 20, height: 20, borderRadius: '50%', background: C.accent, color: C.onAccent }}><Path d={P.play} size={9} fill /></span>
    </div>
    <div className="gp-row" style={{ gap: 6, height: 26, padding: '0 6px', opacity: .55 }}><span style={{ width: 20, height: 20, borderRadius: 6, background: C.border }} /><Bar width={90} /></div>
  </div>;
}

function Library() {
  const tiles = (['img', 'song', 'img', 'film', 'song', 'img', 'img', 'song'] as const).map((kind, index) => ({ kind, on: index === 1 }));
  const soft = [mix(C.accent, 35), mix(C.muted, 35), mix(C.accentText, 25)];
  return <div className="gp-grid" style={{ inset: '14px 16px', gridTemplateColumns: 'repeat(4, 1fr)', gridTemplateRows: '1fr 1fr', gap: 6 }}>{tiles.map(({ kind, on }, index) =>
    <span key={index} className="gp-sq" style={{ borderRadius: 7, background: kind === 'song' ? C.accent : kind === 'film' ? C.text : soft[index % 3], color: kind === 'img' ? C.muted : C.onAccent, boxShadow: on ? `0 0 0 2px ${C.panel}, 0 0 0 3.5px ${C.accent}` : 'none' }}>
      <Path d={kind === 'song' ? P.note : kind === 'film' ? P.film : P.image} size={14} /></span>)}</div>;
}

function Flow() {
  return <div className="gp-box gp-dots" style={{ inset: 0 }}>
    <svg viewBox="0 0 240 150" className="gp-fill-box" style={{ color: C.accent }} aria-hidden="true"><path d="M78 75 C 100 75, 100 42, 124 42 M78 75 C 100 75, 100 108, 124 108" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="78" cy="75" r="3" fill={C.panel} stroke={C.borderStrong} strokeWidth="1.5" /></svg>
    {([[16, 54, C.muted, false], [124, 21, C.accent, true], [124, 87, mix(C.accent, 45), false]] as const).map(([x, y, colour, on]) =>
      <span key={y} className="gp-abs gp-col-flow" style={{ left: x, top: y, width: 62, height: 42, padding: 5, gap: 4, borderRadius: 7, background: C.panel, boxShadow: on ? `0 0 0 1.5px ${C.accent}` : `0 0 0 1px ${C.border}` }}>
        <span style={{ height: 14, borderRadius: 3, background: colour }} /><Bar width={36} height={4} colour={C.muted} /></span>)}
  </div>;
}

function Next() {
  const t = useTexts('guides-ui');
  return <div className="gp-col" style={{ inset: 14, gap: 8 }}>
    <div className="gp-col-flow" style={{ flex: 1, gap: 4, padding: 6, borderRadius: 9, background: C.panel, boxShadow: `0 0 0 1px ${C.border}` }}>{([['done', 40], ['done', 56], ['on', 62], ['', 44]] as const).map(([state, width], index) =>
      <span key={index} className="gp-row" style={{ gap: 6, height: 14, padding: '0 5px', borderRadius: 4, background: state === 'on' ? C.accentSoft : 'transparent' }}>
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: state === 'on' ? C.accent : state === 'done' ? C.muted : C.border }} /><Bar width={width} height={4} colour={state === 'on' ? C.accentText : C.borderStrong} /></span>)}</div>
    <div className="gp-row" style={{ gap: 6 }}>
      <span className="gp-row" style={{ justifyContent: 'center', gap: 4, width: 66, height: 30, borderRadius: 8, background: C.panel, boxShadow: `inset 0 0 0 1px ${C.border}`, color: C.muted }}><Path d={P.skip} size={11} /><Text>{t('picSkip')}</Text></span>
      <span className="gp-row" style={{ flex: 1, justifyContent: 'center', gap: 5, height: 30, borderRadius: 8, background: C.accent, color: C.onAccent }}><Text size={11} style={{ fontWeight: 700 }}>{t('picNext')}</Text><Path d={P.next} size={12} style={{ strokeWidth: 2.5 }} /></span>
    </div>
  </div>;
}

function Phone() {
  return <div className="gp-col" style={{ left: '50%', top: 12, translate: '-50% 0', width: 72, height: 132, padding: '10px 6px 8px', gap: 5, borderRadius: 14, background: C.panel, boxShadow: `0 0 0 2px ${C.borderStrong}` }}>
    <span style={{ alignSelf: 'center', width: 18, height: 3, borderRadius: 2, background: C.border }} /><Bar width={44} height={4} colour={C.muted} />
    <div className="gp-grid-flow" style={{ flex: 1, gridTemplateColumns: '1fr 1fr', gap: 4 }}>{([['M12 4l9 16H3z', C.accent], ['M12 2l10 10-10 10L2 12z', C.accentText], ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', C.muted], ['M4 4h16v16H4z', C.borderStrong]] as const).map(([shape, colour], index) =>
      <span key={index} className="gp-sq" style={{ borderRadius: 5, background: colour, color: C.panel, boxShadow: index === 1 ? `0 0 0 1.5px ${C.panel}, 0 0 0 3px ${C.text}` : 'none' }}><Path d={shape} size={11} fill /></span>)}</div>
  </div>;
}

function Scene() {
  return <div className="gp-grid" style={{ inset: '14px 16px', gridTemplateColumns: '36px 1fr 52px', gap: 6 }}>
    <div className="gp-col-flow" style={{ gap: 4 }}>{[0, 1, 0, 0, 0].map((on, index) => <span key={index} style={{ height: 14, borderRadius: 4, background: on ? C.accentSoft : C.panel }} />)}</div>
    <div className="gp-col-flow" style={{ alignItems: 'center', gap: 8, padding: '10px 8px', borderRadius: 7, background: C.text }}>
      <span style={{ width: 70, height: 5, borderRadius: 3, background: C.bg, opacity: .9 }} /><span style={{ flex: 1 }} />
      <div className="gp-grid-flow" style={{ width: '100%', gridTemplateColumns: '1fr 1fr', gap: 3 }}>{[C.accent, mix(C.accent, 55, C.bg), mix(C.accent, 30, C.muted), C.muted].map((colour, index) => <span key={index} style={{ height: 12, borderRadius: 3, background: colour }} />)}</div>
    </div>
    <div className="gp-col-flow" style={{ gap: 5, padding: 5, borderRadius: 6, background: C.panel, boxShadow: `0 0 0 1px ${C.border}` }}>
      <Bar width={30} height={4} colour={C.muted} />{[16, 8, 8, 8].map((height, index) => <span key={index} style={{ height, borderRadius: height > 8 ? 4 : 3, boxShadow: `inset 0 0 0 1px ${index === 3 ? C.accent : C.border}` }} />)}
    </div>
  </div>;
}

function Answers() {
  const t = useTexts('guides-ui');
  return <div className="gp-col" style={{ inset: '16px 22px', gap: 5 }}>
    {([[60, false], [44, true], [52, false], [38, false]] as const).map(([width, ok], index) =>
      <div key={index} className="gp-row" style={{ gap: 7, height: 24, padding: '0 7px', borderRadius: 7, background: C.panel, boxShadow: ok ? `0 0 0 1.5px ${C.ok}` : `0 0 0 1px ${C.border}` }}>
        <span style={{ width: 12, height: 12, borderRadius: 3, background: [C.accent, C.accentText, C.muted, C.borderStrong][index] }} /><Bar width={width} colour={C.muted} /><span style={{ flex: 1 }} />
        {ok && <span className="gp-row" style={{ gap: 3, color: `color-mix(in srgb, ${C.ok} 60%, ${C.text})` }}><Path d={P.check} size={10} style={{ strokeWidth: 3 }} /><Text size={8}>{t('picCorrect')}</Text></span>}
      </div>)}
    <span className="gp-row" style={{ justifyContent: 'center', gap: 4, height: 20, borderRadius: 7, boxShadow: `inset 0 0 0 1px ${C.borderStrong}`, color: C.muted }}><Path d={P.plus} size={9} /><Text size={8}>{t('picAddAnswer')}</Text></span>
  </div>;
}

function Look() {
  const dot = (background: string, extra?: string) => <span style={{ width: 22, height: 22, borderRadius: '50%', background, ...(extra ? { boxShadow: extra } : {}) }} />;
  return <div className="gp-grid" style={{ inset: '18px 20px', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
    <div className="gp-row" style={{ flexWrap: 'wrap', alignContent: 'center', gap: 6, padding: 8, borderRadius: 9, background: C.panel, boxShadow: `0 0 0 1px ${C.border}` }}>
      {dot(C.accent, `0 0 0 2px ${C.panel}, 0 0 0 3.5px ${C.accent}`)}{dot(C.accentText)}{dot(C.text)}{dot(C.muted)}{dot(C.accentSoft, `inset 0 0 0 1px ${C.border}`)}{dot(C.borderStrong)}</div>
    <div className="gp-col-flow" style={{ justifyContent: 'center', gap: 8, padding: 8, borderRadius: 9, background: C.panel, boxShadow: `0 0 0 1px ${C.border}` }}>
      <span style={{ fontSize: 11, fontWeight: 800, lineHeight: 1 }}>Aa</span><Bar width={60} height={4} colour={C.muted} />
      <span className="gp-row" style={{ gap: 5 }}><span style={{ width: 18, height: 14, borderRadius: 2, boxShadow: `inset 0 0 0 1.5px ${C.borderStrong}` }} /><span style={{ width: 18, height: 14, borderRadius: 7, boxShadow: `inset 0 0 0 1.5px ${C.accent}` }} /></span>
    </div>
  </div>;
}

function Settings() {
  return <div className="gp-col" style={{ inset: '16px 22px', gap: 6, padding: '8px 10px', borderRadius: 9, background: C.panel, boxShadow: `0 0 0 1px ${C.border}` }}>{([[70, true], [52, false], [84, true], [44, false]] as const).map(([width, on]) =>
    <div key={width} className="gp-row" style={{ flex: 1, gap: 8, borderBottom: `1px solid ${C.borderSoft}` }}><Bar width={width} colour={C.muted} /><span style={{ flex: 1 }} />
      <span style={{ position: 'relative', width: 22, height: 13, borderRadius: 7, background: on ? C.accent : C.borderStrong }}><span className="gp-abs" style={{ top: 2, left: on ? 11 : 2, width: 9, height: 9, borderRadius: '50%', background: '#fff' }} /></span></div>)}</div>;
}

function Publish() {
  const t = useTexts('guides-ui');
  return <div className="gp-col" style={{ inset: 0, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
    <div className="gp-row" style={{ gap: 6 }}>
      <span className="gp-row" style={{ gap: 4, height: 26, padding: '0 9px', borderRadius: 7, background: C.panel, boxShadow: `inset 0 0 0 1px ${C.border}` }}><Path d={P.play} size={9} fill /><Text>{t('picRehearse')}</Text></span>
      <span className="gp-row" style={{ height: 26, padding: '0 10px', borderRadius: 7, background: C.accent, color: C.onAccent }}><Text>{t('picPublish')}</Text></span>
    </div>
    <div className="gp-row" style={{ gap: 8, padding: '8px 10px', borderRadius: 9, background: C.panel, boxShadow: `0 0 0 1px ${C.border}` }}>
      <span className="gp-sq" style={{ width: 18, height: 18, borderRadius: '50%', background: C.ok, color: '#fff' }}><Path d={P.check} size={10} style={{ strokeWidth: 3 }} /></span>
      <span className="gp-stack"><Bar width={70} colour={C.text} style={{ opacity: .7 }} /><Bar width={46} height={4} /></span>
    </div>
  </div>;
}

function Room() {
  return <div className="gp-col" style={{ inset: 0, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
    <span style={{ padding: '7px 12px', borderRadius: 8, background: C.panel, boxShadow: `0 0 0 1px ${C.border}`, fontSize: 11, fontWeight: 800, letterSpacing: '.12em', lineHeight: 1 }}>KX7-Q2M</span>
    <span className="gp-row" style={{ paddingLeft: 5 }}>{[C.accent, C.accentText, C.muted, mix(C.accent, 50), C.text, C.borderStrong].map((colour, index) => <span key={index} style={{ width: 20, height: 20, marginLeft: -5, borderRadius: '50%', background: colour, boxShadow: `0 0 0 2px ${C.soft}` }} />)}</span>
    <Bar width={52} height={4} colour={C.muted} />
  </div>;
}

const PICS: Record<GuidePicName, () => ReactNode> = { playlist: Playlist, cards: Cards, mixer: Mixer, moment: Moment, library: Library, flow: Flow, next: Next, phone: Phone, scene: Scene, answers: Answers, look: Look, settings: Settings, publish: Publish, room: Room };

/** One drawing, `width` wide (drawn at 240 × 150, scaled as a whole; CSS may set `--gp-w` itself). Its words are part of the drawing, not read out. */
export function GuidePic({ pic, width = 240 }: { pic: GuidePicName; width?: number }) {
  const Drawing = PICS[pic];
  return <span className="gd-pic" style={{ '--gp-w': width } as CSSProperties} aria-hidden="true"><span className="gd-pic-art"><Drawing /></span></span>;
}
