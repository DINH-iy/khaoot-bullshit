import type { RoomSnapshot } from '@party/contracts';
import { useText } from '../presentation/look.js';
import { howShown } from './shown.js';
import { longText } from './long-text.js';
import { HowScreen } from './how-screen.js';
import { OwnScreen, StakeChip } from './own-screen.js';

/** How it works on the shared screen and in the host's picture of it: the game's poster and steps, or the maker's own words. */
export function ExplainScreen({ state, stage, remaining, offset }: { state: RoomSnapshot; stage: NonNullable<RoomSnapshot['view']['stage']>; remaining: number | null; offset: number }) {
  const t = useText(); const how = howShown(state, stage); const text = longText(t, stage);
  if (!how) return <OwnScreen key={stage.id} state={state} stage={stage} remaining={remaining} heading={stage.explain?.heading ?? t('explain.title')} text={text} />;
  return <HowScreen key={`${stage.id}:${how.key}`} state={state} stage={stage} how={how} remaining={remaining} offset={offset} longText={text} points={stage.explain?.points ? <StakeChip points={stage.explain.points} /> : null} />;
}
