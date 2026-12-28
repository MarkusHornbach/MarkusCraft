// The drawing board of the rooms under the Tor (B5a, B5b): their level, their floors seen from above, walls before rooms.
import type { StoryPlacement } from '../../layout';
import { HALL_PALETTE } from '../palette';
import { WorksPlan } from '../plan';
import { ROOM_FEET, ROOM_WALL } from './fireRoom';
import type { Spot } from './row';

export const FEET = ROOM_FEET;
export const FLOOR = FEET - 1;
export const ROOF = FEET + 3;
/** The templates' heights: rock under the floor, and room for the side stair's run. */
const [LOW, HIGH] = [FLOOR - 1, FEET + 9];
/** The middle of the rows' western legs: where the first half begins and the second ends. */
export const WEST = ROOM_WALL + 2;
/** The line of the second half's middle row, up to the last cup and on. */
export const LAST_Z = -50;

/** A room seen from above, both corners within. */
export interface Floor {
  readonly from: Spot;
  readonly to: Spot;
}
export const floor = (x0: number, x1: number, z0: number, z1: number): Floor => ({
  from: [x0, z0],
  to: [x1, z1],
});
export const within = ({ from, to }: Floor, x: number, z: number): boolean =>
  x >= from[0] && x <= to[0] && z >= from[1] && z <= to[1];

/** A drawing board that leaves out what lies beyond its box, and draws walls before rooms. */
export class HallPlan extends WorksPlan {
  constructor(
    id: string,
    ground: Floor,
    { from = LOW, to = HIGH }: { from?: number; to?: number } = {},
  ) {
    super(
      id,
      [ground.from[0], from, ground.from[1]],
      [ground.to[0], to, ground.to[1]],
      ',',
      [0, 0],
    );
  }

  /** The bricks round a room, as far as the box goes. */
  shell({ from, to }: Floor, feet = FEET, high = 3, ch = 's'): this {
    const [x0, , z0] = this.from;
    const [x1, , z1] = this.to;
    return this.box(
      [Math.max(x0, from[0] - 1), feet - 1, Math.max(z0, from[1] - 1)],
      [Math.min(x1, to[0] + 1), feet + high, Math.min(z1, to[1] + 1)],
      ch,
    );
  }

  room({ from, to }: Floor, feet = FEET, high = 3): this {
    return this.box([from[0], feet, from[1]], [to[0], feet + high - 1, to[1]], '.');
  }

  markRoom(name: string, { from, to }: Floor, feet = FEET, high = 3): this {
    return this.mark(name, [from[0], feet, from[1]], [to[0], feet + high - 1, to[1]]);
  }

  done(): StoryPlacement {
    // The slope of the Tor above stays as it is.
    return this.placement({ ...this.template(HALL_PALETTE), clearAbove: false });
  }
}
