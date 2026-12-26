// `kit-road` played alone, for tests (Story 3 A3): a session between its bowls with a clock, a time of day and what was said.
import type { Action } from '../actions/actions';
import type { ActionResult } from '../actions/apply';
import { type ItemStack, type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { LocalSession } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import type { CreatureSim } from '../creatures/CreatureSim';
import { SIM_HZ } from '../game/config';
import type { Vitals } from '../health/vitals';
import { layoutOf } from '../story/baseLayout';
import type { Story } from '../story/story';
import { KIT_ROAD } from '../story/testStories';
import type { TellCode } from '../story/tells';
import { World } from '../world/World';
import type { Cell } from './toolsSite';

/** A marker's lowest cell, e.g. `yard.fire`. */
export function roadCell(name: string, story: Story = KIT_ROAD): Cell {
  const m = layoutOf(story).markers.get(name);
  if (!m) throw new Error(`no marker ${name}`);
  return m.from;
}

/** A world of the story with the chunks round the yard, and what another had recorded. */
export function roadWorld(from?: World, story: Story = KIT_ROAD, around = 'yard.fire'): World {
  const gen = { version: 5, story: story.id, base: story.base } as const;
  const world = new World(
    story.seed,
    gen,
    from && new Map([...from.edits].map(([k, v]) => [k, new Map(v)])),
    from && new Map([...from.states].map(([k, v]) => [k, new Map(v)])),
  );
  const [x, , z] = roadCell(around, story);
  const [cx, cz] = [Math.floor(x / 16), Math.floor(z / 16)];
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) world.generate(cx + dx, cz + dz);
  return world;
}

/** A player in the yard, carrying `items`. */
export function roadRig(
  o: {
    world?: World;
    story?: Story;
    flags?: readonly string[];
    record?: PlayerRecord;
    items?: readonly ItemStack[];
    vitals?: Vitals;
    creatures?: CreatureSim;
    time?: number;
    /** The marker the player begins at. */
    at?: string;
  } = {},
) {
  const story = o.story ?? KIT_ROAD;
  const world = o.world ?? roadWorld(undefined, story);
  const pose = { x: 0, y: 0, z: 0 };
  const now = { ms: 0, time: o.time ?? 0.25 };
  const results: ActionResult[] = [];
  const told: TellCode[] = [];
  const times: number[] = [];
  const base = createPlayerRecord('gathering');
  const slots = base.slots.map((_, i) => o.items?.[i] ?? null);
  const session = new LocalSession(
    {
      world,
      mode: 'gathering',
      pose: () => pose,
      nowMs: () => now.ms,
      creatures: () => o.creatures ?? null,
    },
    o.record ?? { ...base, slots },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, r) => results.push(r),
      onTell: (codes) => told.push(...codes),
      onTime: (time) => times.push(time),
    },
    undefined,
    o.vitals,
    sessionStoryOf(story, o.flags ?? []),
  );
  const rig = {
    world,
    session,
    pose,
    now,
    told,
    times,
    /** Stands in the middle of a marker's lowest cell, moved by whole blocks. */
    goTo(name: string, dx = 0, dz = 0): void {
      const [x, y, z] = roadCell(name, story);
      Object.assign(pose, { x: x + 0.5 + dx, y, z: z + 0.5 + dz });
    },
    /** So many simulation steps of the game. */
    steps(n = 1): void {
      for (let i = 0; i < n; i++) {
        now.ms += 1000 / SIM_HZ;
        session.noteStory({ feet: pose, time: now.time });
      }
    },
    submit(action: Action): ActionResult {
      session.submit(action);
      const result = results.at(-1);
      if (!result) throw new Error('no answer');
      return result;
    },
    has: (flag: string): boolean => session.flags.has(flag),
  };
  rig.goTo(o.at ?? 'yard.stand');
  rig.steps();
  return rig;
}
