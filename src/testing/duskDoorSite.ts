// Test helper: the Dusk Door of the full story played alone, in the built and lit Hall, with a clock and a time of day (Story 3, second half, B5b).
import { SIM_HZ } from '../game/config';
import { rehearse } from '../story/story';
import { DUSK_DOOR } from '../story/story3/half2/duskDoor';
import { HALF2, type Half2Values } from '../story/story3/half2/values';
import { Block } from '../world/blocks';
import type { World } from '../world/World';
import { COURT_FLAGS } from './courtRun';
import { type BuiltHall, builtHall } from './hallSite';
import { type Cell, shoreRig } from './landSite';
import { GATE_OPEN } from '../story/story3/half2/voicesTor';

export const DAY = 0.25;
export const NIGHT = 0.75;
export const LAST_CUP_AT = 'hall-2.cup-last';
export const EYE = 'hall-2.eye-lever';

/** Somebody with torches at a marker of the last stretch; nothing bites here. */
export function duskDoorRig(
  o: {
    built?: BuiltHall;
    values?: Half2Values;
    world?: World;
    flags?: readonly string[];
    time?: number;
    at?: string;
  } = {},
) {
  const s = o.built ?? builtHall(o.values ?? HALF2);
  rehearse(s.story);
  const world = o.world ?? s.world;
  const now = { ms: 0, time: o.time ?? DAY, dead: false };
  const rig = shoreRig({
    ...{ world, story: s.story, items: [{ item: Block.TORCH, count: 9 }] },
    flags: o.flags ?? [...COURT_FLAGS, GATE_OPEN],
    nowMs: () => now.ms,
  });
  const cell = (name: string): Cell => s.marker(name).from;
  const me = {
    ...{ s, rig, world, now, cell },
    /** The middle of a marker's lowest cells, moved by some blocks. */
    goTo(name: string, dx = 0, dz = 0): void {
      const { from, to } = s.marker(name);
      const mid = (k: 0 | 2): number => Math.floor((from[k] + to[k]) / 2) + 0.5;
      Object.assign(rig.pose, { x: mid(0) + dx, y: from[1], z: mid(2) + dz });
    },
    steps(n = 1): void {
      for (let i = 0; i < n; i++) {
        now.ms += 1000 / SIM_HZ;
        rig.session.noteStory({ feet: rig.pose, time: now.time, dead: now.dead });
      }
    },
    /** From the last cup, as a player does. */
    pull(): string {
      const was = { ...rig.pose };
      me.goTo('hall-2.end');
      const [x, y, z] = cell(EYE);
      const answer = rig.submit({ kind: 'pull', x, y, z });
      Object.assign(rig.pose, was);
      return answer;
    },
    /** Past the action layer, as somebody far away would. */
    put(name: string, block: number): void {
      world.setBlock(...cell(name), block);
    },
    use(): string {
      const [x, y, z] = cell(DUSK_DOOR);
      return rig.submit({ kind: 'use', x: x + 1, y: y + 1, z });
    },
    /** Every cell of the doorway is free. */
    open(): boolean {
      const { from, to } = s.marker(DUSK_DOOR);
      for (let x = from[0]; x <= to[0]; x++)
        for (let y = from[1]; y <= to[1]; y++)
          if (world.getBlock(x, y, from[2]) !== Block.AIR) return false;
      return true;
    },
    torches: (): number => rig.session.record.slots[0]?.count ?? 0,
  };
  me.goTo(o.at ?? 'hall-2.end');
  me.steps();
  return me;
}
