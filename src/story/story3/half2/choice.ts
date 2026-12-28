// The last choice (B6a, play section 14): two levers of which the first one pulled counts, for everybody and for good.
import { Block } from '../../../world/blocks';
import type { StoryAppearing } from '../../appearing';
import type { StoryLever } from '../../levers';
import type { Trigger } from '../../triggers';
import type { HelpText } from '../../../text/text';
import { BARS_LIFT, CHOSEN, END_OPEN, END_SEALED } from './voicesEnd';

export type Side = 'right' | 'left';
/** What each lever sets. */
const ENDS: Readonly<Record<Side, { readonly flag: string; readonly say?: HelpText }>> = {
  right: { flag: END_OPEN, say: BARS_LIFT },
  left: { flag: END_SEALED },
};
const OTHER: Readonly<Record<Side, Side>> = { right: 'left', left: 'right' };
export const leverOf = (side: Side): string => `bar-room.${side}-lever`;

export interface Choice {
  readonly levers: readonly StoryLever[];
  readonly triggers: readonly Trigger[];
  readonly appearing: readonly StoryAppearing[];
}

/**
 * The levers that move. A trigger asks that no other of them was first; each pull settles by itself, so
 * of two in one tick the host's order decides. The other lever's cell turns to stone.
 */
export function choiceOf(sides: readonly Side[]): Choice {
  return {
    levers: sides.map((side) => ({ at: leverOf(side) })),
    triggers: sides.map((side): Trigger => {
      const { flag, say } = ENDS[side];
      return {
        id: `lever-${side}`,
        when: {
          all: [
            { blockAt: leverOf(side), block: Block.LEVER_UP },
            ...sides.filter((s) => s !== side).map((s) => ({ not: { flag: ENDS[s].flag } })),
          ],
        },
        set: [flag, CHOSEN],
        once: true,
        ...(say ? { say } : {}),
      };
    }),
    appearing: sides.map((side) => ({
      id: `dead-${OTHER[side]}-lever`,
      at: leverOf(OTHER[side]),
      block: Block.WARDSTONE,
      when: { flag: ENDS[side].flag },
    })),
  };
}

/** The left one waits for what it changes (B6b). */
export const SIDES: readonly Side[] = ['right'];
