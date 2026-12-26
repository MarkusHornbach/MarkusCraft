// `kit-tools` (or `kit-lock`, A1) played alone, for tests (Story 3 H5): a local session at its yard with a clock and what the screen was told.
import { createPlayerRecord } from '../actions/playerRecord';
import type { ItemStack, PlayerRecord } from '../actions/playerRecord';
import type { Action } from '../actions/actions';
import { LocalSession } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import type { CreatureSim } from '../creatures/CreatureSim';
import { layoutOf } from '../story/baseLayout';
import type { TellCode } from '../story/tells';
import type { Story } from '../story/story';
import { KIT_TOOLS } from '../story/testStories';
import { World } from '../world/World';

export type Cell = readonly [number, number, number];

/** A marker of the yard (of `kit-tools`, or of `story`): its lowest cell. */
export function toolCell(name: string, story: Story = KIT_TOOLS): Cell {
  const m = layoutOf(story).markers.get(`yard.${name}`);
  if (!m) throw new Error(`no marker ${name}`);
  return m.from;
}

/** A fresh world of the story, or the same one as it is loaded from its edits and states. */
export function toolsWorld(from?: World, story: Story = KIT_TOOLS): World {
  const gen = { version: 5, story: story.id, base: story.base } as const;
  const world = new World(
    story.seed,
    gen,
    from && new Map(from.edits),
    from && new Map(from.states),
  );
  for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) world.generate(x, z);
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) world.light(x, z);
  return world;
}

/** The player in the middle of the yard, with the given items from the bar's first slot on. */
export function toolsRig(
  o: {
    world?: World;
    story?: Story;
    flags?: readonly string[];
    items?: readonly (ItemStack | null)[];
    record?: PlayerRecord;
    sim?: CreatureSim;
  } = {},
) {
  const story = o.story ?? KIT_TOOLS;
  const world = o.world ?? toolsWorld(undefined, story);
  const [sx, sy, sz] = toolCell('stand', story);
  const pose = { x: sx + 0.5, y: sy, z: sz + 0.5 };
  const clock = { ms: 0 };
  const results: string[] = [];
  const said: string[] = [];
  const fired: string[] = [];
  const told: TellCode[] = [];
  const base = createPlayerRecord('gathering');
  const slots = base.slots.map((_, i) => o.items?.[i] ?? null);
  const record: PlayerRecord = o.record ?? { ...base, slots };
  const session = new LocalSession(
    {
      world,
      mode: 'gathering',
      pose: () => pose,
      nowMs: () => clock.ms,
      creatures: () => o.sim ?? null,
    },
    record,
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, r) => results.push(r.ok ? 'ok' : r.reason),
      onFlags: (_f, _c, triggers, words) => {
        fired.push(...triggers);
        said.push(...words.map((w) => w.en));
      },
      onTell: (codes) => told.push(...codes),
    },
    undefined,
    undefined,
    sessionStoryOf(story, o.flags ?? []),
  );
  /** The clock goes on, then one story step, as a simulation step of the game. */
  const step = (ms = 1000 / 60): void => {
    clock.ms += ms;
    session.noteStory({ feet: pose, time: story.time });
  };
  const submit = (action: Action): string => {
    session.submit(action);
    return results.at(-1) ?? '';
  };
  const pull = ([x, y, z]: Cell): string => submit({ kind: 'pull', x, y, z });
  const at = ([x, y, z]: Cell): number => world.getBlock(x, y, z);
  step(0);
  return { world, session, pose, clock, step, submit, pull, at, said, fired, told, results };
}
