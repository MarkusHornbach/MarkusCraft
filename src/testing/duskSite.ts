// `kit-dusk` played alone, for tests (Story 3 A2): a session in its hall with a clock, a time of day and what was said.
import { type ItemStack, type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import type { Action } from '../actions/actions';
import { LocalSession } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { SIM_HZ } from '../game/config';
import { layoutOf } from '../story/baseLayout';
import type { TellCode } from '../story/tells';
import { KIT_DUSK } from '../story/testStories';
import { Block } from '../world/blocks';
import { World } from '../world/World';
import type { Cell } from './toolsSite';

export const DAY = 0.25;
export const NIGHT = 0.75;

/** A marker of the hall: its lowest cell. */
export function duskCell(name: string): Cell {
  const m = layoutOf(KIT_DUSK).markers.get(`dusk.${name}`);
  if (!m) throw new Error(`no marker ${name}`);
  return m.from;
}

export const TORCHES: ItemStack = { item: Block.TORCH, count: 9 };

/** A world of the story with the chunks of the hall, lit unless `dark`; from another's edits if given. */
export function duskWorld(from?: World, lit = true): World {
  const gen = { version: 5, story: KIT_DUSK.id, base: KIT_DUSK.base } as const;
  const world = new World(KIT_DUSK.seed, gen, from && new Map(from.edits));
  for (let z = -2; z <= 2; z++) for (let x = -2; x <= 5; x++) world.generate(x, z);
  if (lit) lightHall(world);
  return world;
}

export function lightHall(world: World): void {
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= 4; x++) world.light(x, z);
}

/** A player in the hall, at the marker `at`, with torches in the first slot. */
export function duskRig(
  o: {
    world?: World;
    flags?: readonly string[];
    record?: PlayerRecord;
    at?: string;
    time?: number;
  } = {},
) {
  const world = o.world ?? duskWorld();
  const pose = { x: 0, y: 0, z: 0 };
  const now = { ms: 0, time: o.time ?? DAY, dead: false };
  const results: string[] = [];
  const said: string[] = [];
  const told: TellCode[] = [];
  const base = createPlayerRecord('gathering');
  const slots = base.slots.map((_, i) => (i === 0 ? TORCHES : null));
  const session = new LocalSession(
    { world, mode: 'gathering', pose: () => pose, nowMs: () => now.ms, creatures: () => null },
    o.record ?? { ...base, slots },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, r) => results.push(r.ok ? 'ok' : r.reason),
      onFlags: (_f, _c, _t, words) => said.push(...words.map((w) => w.en)),
      onTell: (codes) => told.push(...codes),
    },
    undefined,
    undefined,
    sessionStoryOf(KIT_DUSK, o.flags ?? []),
  );
  const block = (name: string, up = 0): number => {
    const [x, y, z] = duskCell(name);
    return world.getBlock(x, y + up, z);
  };
  const rig = {
    world,
    session,
    pose,
    now,
    said,
    told,
    block,
    /** Stands in the middle of a marker's lowest cell, moved by `dx` blocks east. */
    goTo(name: string, dx = 0): void {
      const [x, y, z] = duskCell(name);
      Object.assign(pose, { x: x + 0.5 + dx, y, z: z + 0.5 });
    },
    /** So many simulation steps of the game. */
    steps(n = 1): void {
      for (let i = 0; i < n; i++) {
        now.ms += 1000 / SIM_HZ;
        session.noteStory({ feet: pose, time: now.time, dead: now.dead });
      }
    },
    submit(action: Action): string {
      session.submit(action);
      return results.at(-1) ?? '';
    },
    place(name: string): string {
      const [x, y, z] = duskCell(name);
      return rig.submit({ kind: 'place', x, y, z, slot: 0 });
    },
    open: (): boolean => block('door') === Block.AIR && block('door', 1) === Block.AIR,
    torches: (): number => session.record.slots[0]?.count ?? 0,
  };
  rig.goTo(o.at ?? 'start');
  rig.steps();
  return rig;
}
