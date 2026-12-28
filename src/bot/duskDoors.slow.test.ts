// Story 3, second half, B5b: when the story bot opens the Dusk Door: only for an area close behind it, from where it can walk up to it.
import { describe, expect, it } from 'vitest';
import { BAR_AREA } from '../story/story3/half2/barRoom';
import { HALF2 } from '../story/story3/half2/values';
import { GATE_OPEN } from '../story/story3/half2/voicesTor';
import { FIRE_ROOM_FLAGS, FIRE_ROOM_PROGRESS, QuietHallWalker } from '../testing/quietHallRun';
import type { Cell } from '../testing/landSite';
import { storyOf } from '../testing/hallSite';

/** Where the story begins, far from the Hall. */
const START: Cell = [-9, 51, 13];

/** Which flags it sets out to make on its way into an area. */
class Asked extends QuietHallWalker {
  readonly asked: string[] = [];
  protected override solveFlag(flag: string): void {
    this.asked.push(flag);
  }
  wantsInto(id: string): readonly string[] {
    this.passDoors(id, []);
    return this.asked;
  }
}

function inFireRoom(flags: readonly string[] = FIRE_ROOM_FLAGS): Asked {
  const walker = new Asked(storyOf(HALF2), HALF2);
  walker.bot.session.replaceProgress(FIRE_ROOM_PROGRESS);
  walker.bot.session.changeFlags(flags, []);
  walker.standInFireRoom(0);
  return walker;
}

describe('the bot and the door that opens in the dark', () => {
  it('opens it for the room behind it', () => {
    expect(inFireRoom().wantsInto(BAR_AREA)).toEqual(['dusk.open']);
  });

  it('opens it for whoever still has the whole way before them', () => {
    const walker = inFireRoom();
    walker.standAt(START);
    expect(walker.wantsInto(BAR_AREA)).toEqual(['dusk.open']);
  });

  it('leaves it alone while the gate before the Hall is shut', () => {
    const walker = inFireRoom(FIRE_ROOM_FLAGS.filter((f) => f !== GATE_OPEN));
    walker.standAt(START);
    expect(walker.wantsInto(BAR_AREA)).toEqual([]);
  });

  it('leaves it alone for a place elsewhere, however far the way', () => {
    expect(inFireRoom().wantsInto('home')).toEqual([]);
  });
});
