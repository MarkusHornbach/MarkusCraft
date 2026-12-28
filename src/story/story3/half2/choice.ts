// The last choice (B6a, play section 14): two levers of which the first one pulled counts, for everybody and for good.
import { Block } from '../../../world/blocks';
import type { StoryAppearing } from '../../appearing';
import type { StoryLever } from '../../levers';
import type { Trigger } from '../../triggers';
import type { HelpText } from '../../../text/text';
import { BARS_LIFT, CHAMBER_FILLS, CHOSEN, END_OPEN, END_SEALED } from './voicesEnd';

export type Side = 'right' | 'left';
/** What each lever sets. */
const ENDS: Readonly<Record<Side, { readonly flag: string; readonly say: HelpText }>> = {
  right: { flag: END_OPEN, say: BARS_LIFT },
  left: { flag: END_SEALED, say: CHAMBER_FILLS },
};
const OTHER: Readonly<Record<Side, Side>> = { right: 'left', left: 'right' };
export const leverOf = (side: Side): string => `bar-room.${side}-lever`;

const SIDES: readonly Side[] = ['right', 'left'];

export const CHOICE_LEVERS: readonly StoryLever[] = SIDES.map((side) => ({ at: leverOf(side) }));

/**
 * A trigger asks that the other lever was not first; each pull settles by itself, so of two in one tick
 * the host's order decides.
 */
export const CHOICE_TRIGGERS: readonly Trigger[] = SIDES.map((side) => {
  const { flag, say } = ENDS[side];
  return {
    id: `lever-${side}`,
    when: {
      all: [
        { blockAt: leverOf(side), block: Block.LEVER_UP },
        { not: { flag: ENDS[OTHER[side]].flag } },
      ],
    },
    set: [flag, CHOSEN],
    once: true,
    say,
  };
});

/** The other lever's cell turns to stone. */
export const CHOICE_APPEARING: readonly StoryAppearing[] = SIDES.map((side) => ({
  id: `dead-${OTHER[side]}-lever`,
  at: leverOf(OTHER[side]),
  block: Block.WARDSTONE,
  when: { flag: ENDS[side].flag },
}));
