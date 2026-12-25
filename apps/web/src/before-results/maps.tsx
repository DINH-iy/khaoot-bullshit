import { countryName } from '@party/contracts';
import type { ReactNode } from 'react';
import { asGameLanguage } from '../i18n/game-language.js';
import { currentLanguage } from '../i18n/language.js';
import { HowPicture } from '../how-it-works/picture.js';
import type { HowKey } from '../minigames/shared/frame/how-steps.js';
import { u } from '../results/parts.js';
import type { Stage } from '../results/model.js';
import { Pairs, type PictureProps } from './games.js';
import { Card, Label } from './parts.js';

const country = (code: string) => countryName(code, asGameLanguage(currentLanguage()) ?? 'en');
/** What the round itself asked, where its picture was on every screen: the flag, the shape, the country or the border. Never the answer. */
function asked(stage: Stage, key: HowKey): ReactNode {
  const { geoFlag, geoShape, geoCountry, geoBorder } = stage.minigame ?? {};
  if (key === 'where-in-the-world.shape' && geoShape) return <svg className="be-shape" viewBox="0 0 1000 1000" aria-hidden="true"><path d={geoShape} /></svg>;
  if (key === 'where-in-the-world.flag' && geoFlag) return <img className="be-flag-picture" src={geoFlag} alt="" />;
  if (key === 'where-in-the-world.neighbours' && geoFlag) return <><img className="be-flag-picture is-small" src={geoFlag} alt="" />{geoCountry && <Label text={country(geoCountry)} width={680} height={90} size={54} />}</>;
  if (key === 'where-in-the-world.border' && geoBorder) return geoBorder.map((code, index) => <span key={code} className="res-column" style={{ gap: u(14) }}>{index > 0 && <i className="be-between" />}{geoFlag && <img className="be-flag-picture is-pair" src={index ? `${geoFlag}/with` : geoFlag} alt="" />}<Label text={country(code)} width={680} height={64} size={44} /></span>);
  return null;
}
/** A map round (and Draw together): what was asked, or the game's own drawing from How it works, beside everybody. */
export function MapPicture({ stage, people, of, picture }: PictureProps & { of: HowKey; picture: 1 | 2 | 3 }) {
  return <><Card box={[64, 204, 800, 530]} className="is-won res-column be-map" style={{ gap: u(20) }}>{asked(stage, of) ?? <span className="ht" style={{ width: u(640), height: u(480) }}><HowPicture of={of} picture={picture} /></span>}</Card><Pairs people={people} box={[896, 204, 480, 530]} face={150} name={28} /></>;
}
