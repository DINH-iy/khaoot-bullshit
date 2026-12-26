import { HowPicture } from '../how-it-works/picture.js';
import type { HowKey } from '../minigames/shared/frame/how-steps.js';
import { u } from '../results/parts.js';
import { Pairs, type PictureProps } from './games.js';
import { Card } from './parts.js';

/** A map round: its map still fills the screen (while-playing/map-layer.tsx), with everybody at the right of it. */
export const MapPeople = ({ people }: Pick<PictureProps, 'people'>) => <Pairs people={people} box={[896, 214, 480, 530]} face={150} name={28} />;
/** Draw together: the game's own drawing from How it works, beside everybody. */
export function TogetherPicture({ people, of, picture }: Pick<PictureProps, 'people'> & { of: HowKey; picture: 1 | 2 | 3 }) {
  return <><Card box={[64, 204, 800, 530]} className="is-won res-column be-map" style={{ gap: u(20) }}><span className="ht" style={{ width: u(640), height: u(480) }}><HowPicture of={of} picture={picture} /></span></Card><Pairs people={people} box={[896, 204, 480, 530]} face={150} name={28} /></>;
}
