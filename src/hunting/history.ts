// Recent creature positions on a room's host (Phase 9 part C2): a guest aims at what it draws, late.
import { HIT_REWIND_MS, HIT_REWIND_SLACK, ROOM_HIT_SLACK_MS } from '../game/config';
import type { Creature } from '../creatures/brain';
import { CREATURE_TICK_MS, type CreatureSim } from '../creatures/CreatureSim';
import { type CreatureReader, distanceToBox } from './attack';
import { simReader } from './simReader';

/** Ticks a hit may look back (12 at 20 Hz). */
export const HIT_REWIND_TICKS = Math.round(HIT_REWIND_MS / CREATURE_TICK_MS);
/** Entries per creature: the rewound ticks and the newest one. */
const RING = HIT_REWIND_TICKS + 1;

/**
 * Per pool object of a sim, the positions of the last `HIT_REWIND_TICKS` ticks. Allocated
 * once with the pool; `record` after every tick allocates nothing. An entry counts only
 * for the creature's current life (from its `bornTick`).
 */
export class PositionHistory {
  private readonly index = new Map<Creature, number>();
  private readonly ticks: Float64Array;
  private readonly pos: Float64Array;
  private readonly box = { x: 0, y: 0, z: 0, width: 0, height: 0 };

  constructor(private readonly sim: CreatureSim) {
    const n = sim.creatures.length;
    for (let i = 0; i < n; i++) this.index.set(sim.creatures[i], i);
    this.ticks = new Float64Array(n * RING).fill(-1);
    this.pos = new Float64Array(n * RING * 3);
  }

  /** Keeps every active creature's position at the sim's current tick. */
  record(): void {
    const sim = this.sim;
    const t = sim.ticks;
    const r = t % RING;
    for (let i = 0; i < sim.count; i++) {
      const c = sim.creatures[i];
      const slot = this.index.get(c);
      if (slot === undefined) continue;
      const e = slot * RING + r;
      this.ticks[e] = t;
      this.pos[e * 3] = c.x;
      this.pos[e * 3 + 1] = c.y;
      this.pos[e * 3 + 2] = c.z;
    }
  }

  /**
   * Whether the creature's box at its current position or at any kept position of the last
   * `HIT_REWIND_MS` lies within `limit + HIT_REWIND_SLACK` of the eye.
   */
  within(id: number, eye: { x: number; y: number; z: number }, limit: number): boolean {
    const sim = this.sim;
    const c = sim.get(id);
    if (!c) return false;
    const box = this.box;
    box.width = c.species.box.width;
    box.height = c.species.box.height;
    const reach = limit + HIT_REWIND_SLACK;
    box.x = c.x;
    box.y = c.y;
    box.z = c.z;
    const slot = this.index.get(c);
    // First where it is now, then the kept ticks. One call of `distanceToBox` only: with two the
    // compiler no longer inlines both, and every query allocates a boxed number.
    for (let back = -1; back <= HIT_REWIND_TICKS; back++) {
      if (back >= 0) {
        const t = sim.ticks - back;
        if (slot === undefined || t < c.bornTick || t < 0) break;
        const e = slot * RING + (t % RING);
        if (this.ticks[e] !== t) continue;
        box.x = this.pos[e * 3];
        box.y = this.pos[e * 3 + 1];
        box.z = this.pos[e * 3 + 2];
      }
      if (distanceToBox(eye.x, eye.y, eye.z, box) <= reach) return true;
    }
    return false;
  }

  /**
   * A reader for the action layer that checks a guest's hit against these positions, with
   * the guest's wider cooldown slack (Balance 1b: network jitter between two hits).
   */
  reader(): CreatureReader {
    const base = simReader(this.sim);
    return {
      get: (id) => base.get(id),
      within: (id, eye, limit) => this.within(id, eye, limit),
      earlySlackMs: ROOM_HIT_SLACK_MS,
    };
  }
}
