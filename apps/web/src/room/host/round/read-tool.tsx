import type { RoomSnapshot } from '@party/contracts';
import { longText } from '../../../how-it-works/long-text.js';
import { useTexts } from '../../../i18n/texts.js';
import { Avatar } from '../../../players/avatar.js';
import { Icon } from '../../../presentation/icons.js';
import { useText } from '../../../presentation/look.js';
import { readyList } from './reading.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * While the players read How it works (page 58, board IntroHost): the whole explanation for the host to read out loud,
 * and who is ready. A *screen only* explanation has nothing to tap on the phones, so it has no Ready list.
 */
export function ReadTool({ state, stage, titled = true }: { state: RoomSnapshot; stage: Stage; /** Not when a dialog around it already says it. */ titled?: boolean }) {
  const t = useTexts('host-room'); const text = longText(useText(), stage); const { players, ready, count, total } = readyList(state, stage);
  return <section className="rt-read" aria-label={t('readTitle')}>
    {text && <>{titled && <h3>{t('readTitle')}</h3>}<p className="rt-read-text" tabIndex={0}>{text}</p></>}
    {!stage.explain?.screenOnly && <><p className="rt-read-head"><b>{t('readReady')}</b><span>{t('readCount', { count, total })}</span></p>
      <ul className="rt-read-list">{players.map(player => <li key={player.id} className={ready.has(player.id) ? undefined : 'is-reading'}>
        <Avatar look={player.look} size={30} /><b>{player.displayName}</b>
        {ready.has(player.id) ? <span className="rt-read-ok"><Icon name="check" size={17} /><span className="visually-hidden">{t('readReady')}</span></span>
          : <span>{player.connected ? t('readReading') : t('offlineTag').replace(/^·\s*/, '')}</span>}</li>)}</ul></>}
  </section>;
}
