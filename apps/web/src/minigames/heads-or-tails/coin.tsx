import { COIN_SIDES, type CoinSide } from '@party/contracts';
import type { CSSProperties } from 'react';
import { useTexts } from '../../i18n/texts.js';
import type { Result } from '../shared/countdown.js';
import { Icon } from '../../presentation/icons.js';
import { PhoneTitle, TileWord } from '../shared/frame/phone-title.js';
import './coin.css';

const mark = (side: CoinSide) => side === 'heads' ? '♛' : '✦';

export function CoinChoices({ disabled, onPick }: { disabled: boolean; onPick: (side: CoinSide) => void }) {
  const t = useTexts('coin');
  return <div className="coin-choices">{COIN_SIDES.map(side =>
    <button key={side} type="button" className="coin-choice" disabled={disabled} onClick={() => onPick(side)}>
      <span className={`coin-face ${side}`} aria-hidden="true">{mark(side)}</span>{t(side)}
    </button>)}</div>;
}

/** Page 68: the question and two tall tiles with a coin (H and T, the sides' first letters); the one picked so far has a line around it. */
export function CoinPhone({ picked, disabled, onResult }: { picked?: number | undefined; disabled: boolean; onResult: (result: Result) => void }) {
  const t = useTexts('coin');
  return <div className="mg-field mg-coin-phone">
    <div className="play-ask-block"><PhoneTitle size={46} text={t('ask')} /></div>
    <div className="play-pair">{COIN_SIDES.map(side =>
      <button key={side} type="button" className={`play-tile coin-choice${picked === COIN_SIDES.indexOf(side) ? ' is-picked' : ''}`} aria-pressed={picked === COIN_SIDES.indexOf(side)} disabled={disabled}
        onClick={() => { if (picked !== COIN_SIDES.indexOf(side)) onResult({ value: COIN_SIDES.indexOf(side) }); }}>
        <span className={`coin-face ${side}`} aria-hidden="true">{t(side).charAt(0).toLocaleUpperCase()}</span><TileWord text={t(side)} />
      </button>)}</div>
    <p className="visually-hidden" role="status">{picked === undefined ? t('canChange') : t('picked', { side: t(COIN_SIDES[picked] ?? 'heads') })}</p>
  </div>;
}

export function CoinReveal({ coin, animate }: { coin: CoinSide; animate: boolean }) {
  const t = useTexts('coin');
  return <div className={`coin-reveal${animate ? ' coin-reveal-animated' : ''}`}>
    {animate && <span className="coin-scene" data-landing={coin} aria-hidden="true">
      <span className="coin-shadow" />
      <span className="coin-lift"><span className="coin-turn">
        {[-3, -2, -1, 0, 1, 2, 3].map(layer => <span key={layer} className="coin-rim" style={{ '--rim-depth': `${layer * 1.25}px` } as CSSProperties} />)}
        <span className="coin-face heads">{mark('heads')}</span>
        <span className="coin-face tails coin-back">{mark('tails')}</span>
      </span></span>
    </span>}
    <p role="status">{t('landed', { side: t(coin) })}</p>
  </div>;
}

/** The coin as it landed, still (page 53, board 25): a gold coin with the side's mark, a crown for heads and a star for tails. */
export function CoinFace({ side }: { side: CoinSide }) {
  return <span className={`coin-still ${side}`} aria-hidden="true"><Icon name={side === 'heads' ? 'crown' : 'star'} size={88} /></span>;
}
