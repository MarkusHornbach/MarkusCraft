// Story 3's far yard and ring for tests (H10): a session that stands anywhere, with a clock and what the screen was told.
import type { Action } from '../actions/actions';
import { type ItemStack, createPlayerRecord } from '../actions/playerRecord';
import { LocalSession } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { LEVER_BACK_MS } from '../game/config';
import { FIVE_WORKS } from '../story/story3/farYard';
import { STORY_3 } from '../story/story3/story3';
import { Block } from '../world/blocks';
import type { World } from '../world/World';
import { type Cell, landMarker, landReader, landWorld } from './landSite';

/** The columns of the Works, the path and the ring with what lies round them. */
export const FAR_BOX = { x0: 96, x1: 271, z0: 16, z1: 111 } as const;

/** Generates the chunks from the Lever House to the ring, or those of a box. */
export function farWorld(world = landWorld(), box = { x0: 160, x1: 271, z0: 32, z1: 95 }): World {
  const read = landReader(world);
  for (let x = box.x0; x <= box.x1; x += 16)
    for (let z = box.z0; z <= box.z1; z += 16) read(x, 0, z);
  return world;
}

export function farRig(
  o: { world?: World; flags?: readonly string[]; items?: readonly ItemStack[] } = {},
) {
  const world = o.world ?? farWorld();
  const [ex, ey, ez] = landMarker('far.eye').from;
  const pose = { x: ex + 0.5, y: ey, z: ez + 0.5 };
  const clock = { ms: 0 };
  const results: string[] = [];
  const said: string[] = [];
  const base = createPlayerRecord('gathering');
  const session = new LocalSession(
    { world, mode: 'gathering', pose: () => pose, nowMs: () => clock.ms },
    { ...base, slots: base.slots.map((_, i) => o.items?.[i] ?? null) },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, r) => results.push(r.ok ? 'ok' : r.reason),
      onFlags: (_f, _c, _t, words) => said.push(...words.map((w) => w.en)),
    },
    undefined,
    undefined,
    sessionStoryOf(STORY_3, o.flags ?? []),
  );
  const step = (ms = 1000 / 60): void => {
    clock.ms += ms;
    session.noteStory({ feet: pose, time: STORY_3.time });
  };
  const submit = (action: Action): string => {
    session.submit(action);
    return results.at(-1) ?? '';
  };
  /** Stands beside a cell, in reach of it. */
  const beside = ([x, y, z]: Cell): void =>
    void Object.assign(pose, { x: x - 0.7, y: y - 1, z: z + 0.5 });
  const pull = (cell: Cell): string => {
    beside(cell);
    return submit({ kind: 'pull', x: cell[0], y: cell[1], z: cell[2] });
  };
  /** Breaks one block, as a player who took the time. */
  const dig = (cell: Cell): string => {
    beside(cell);
    const [x, y, z] = cell;
    const begun = submit({ kind: 'startBreak', x, y, z });
    if (begun !== 'ok') return begun;
    clock.ms += 60_000;
    return submit({ kind: 'break', x, y, z });
  };
  const read = (cell: Cell): string => {
    beside(cell);
    return submit({ kind: 'read', x: cell[0], y: cell[1], z: cell[2] });
  };
  /** Sets the five levers and pulls the asking one. */
  const ask = (up: (id: string) => boolean): void => {
    for (const { id } of FIVE_WORKS) {
      const cell = landMarker(`far.lever-${id}`).from;
      const want = up(id) ? Block.LEVER_UP : Block.LEVER_DOWN;
      if (world.getBlock(...cell) !== want) pull(cell);
    }
    pull(landMarker('works.asking').from);
    step(LEVER_BACK_MS);
  };
  step(0);
  return {
    world,
    session,
    pose,
    said,
    step,
    submit,
    pull,
    dig,
    read,
    ask,
    has: (flag: string) => session.flags.has(flag),
  };
}
