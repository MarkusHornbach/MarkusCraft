// Test helper: how many hostile creatures a story wants awake round every point of its land (Story 3, second half, B0).
import { DARK_CAMP_BASE } from '../creatures/camps';
import { speciesById } from '../creatures/species';
import { isDay } from '../enemies/safeLight';
import { CAMP_WAKE_RADIUS, HOSTILE_CAP } from '../game/config';
import { layoutOf } from '../story/baseLayout';
import { campOfId, storyCampsHolding } from '../story/camps';
import { STORY_GENERATOR, eachCondition, flagsRead } from '../story/conditions';
import { mapContext } from './mapContext';
import { darkAreasOf } from '../story/dark';
import { campBeatenFlag } from '../story/flags';
import { type Story, storyTables } from '../story/story';

/** A moment of a story: what is set by then, by day and by night. */
export interface Stage {
  readonly name: string;
  /** Set at this stage; the flags of the stages before stay. */
  readonly sets: readonly string[];
  /** Cleared at this stage. */
  readonly clears?: readonly string[];
}

export interface Crowd {
  readonly stage: string;
  readonly night: boolean;
  /** The camps and dark areas that want to be awake there together. */
  readonly who: readonly string[];
  readonly count: number;
  /** One point where it is so. */
  readonly at: readonly [x: number, z: number];
}

const DAY = 0.25;
const NIGHT = 0.75;

/** Who would wake for a player at a point, and up to where: as `entryDistance` in `CreatureSim`. */
interface Pack {
  readonly id: string;
  readonly count: number;
  readonly x: readonly [number, number];
  readonly z: readonly [number, number];
}

function packsOf(story: Story, flags: ReadonlySet<string>, time: number): Pack[] {
  const ctx = { ...mapContext({ flags, gen: STORY_GENERATOR }), tables: storyTables(story), time };
  const { camps = [], dark = [] } = story;
  const out: Pack[] = [];
  for (const { id, species, count, x, z } of storyCampsHolding(camps, layoutOf(story), ctx)) {
    if (speciesById(species)?.hostile !== true) continue;
    const name = campOfId(camps, id)?.id ?? String(id);
    out.push({ id: name, count, x: [x + 0.5, x + 0.5], z: [z + 0.5, z + 0.5] });
  }
  for (const { id, night, ground, count } of darkAreasOf(story, ctx)) {
    if (night && isDay(time)) continue;
    const side = (k: 0 | 2): readonly [number, number] => [
      Math.min(...ground.map((b) => b.from[k])),
      Math.max(...ground.map((b) => b.to[k])) + 1,
    ];
    out.push({ id: dark[id - DARK_CAMP_BASE]?.id ?? String(id), count, x: side(0), z: side(2) });
  }
  return out;
}

const outside = (at: number, [from, to]: readonly [number, number]): number =>
  Math.max(from - at, 0, at - to);

/** Every company of packs round some point of the land that is larger than `above`, once per stage and time of day. */
function crowdsOf(
  packs: readonly Pack[],
  above: number,
  radius: number,
): Omit<Crowd, 'stage' | 'night'>[] {
  const found = new Map<number, Omit<Crowd, 'stage' | 'night'>>();
  if (packs.length === 0) return [];
  const span = (k: 'x' | 'z'): readonly [number, number] => [
    Math.floor(Math.min(...packs.map((p) => p[k][0])) - radius),
    Math.ceil(Math.max(...packs.map((p) => p[k][1])) + radius),
  ];
  const [x0, x1] = span('x');
  const [z0, z1] = span('z');
  for (let z = z0; z <= z1; z++)
    for (let x = x0; x <= x1; x++) {
      let who = 0;
      let count = 0;
      packs.forEach((p, i) => {
        if (Math.hypot(outside(x + 0.5, p.x), outside(z + 0.5, p.z)) > radius) return;
        who |= 1 << i;
        count += p.count;
      });
      if (count <= above || found.has(who)) continue;
      const ids = packs.filter((_, i) => (who & (1 << i)) !== 0).map((p) => p.id);
      found.set(who, { who: ids, count, at: [x, z] });
    }
  return [...found.values()];
}

/**
 * The places where more hostile creatures of the story's camps and dark areas want to be awake than the
 * cap allows, for one player: there the farther ones stay away without a word. Stages follow each other;
 * `atNight` are the flags the clock sets. Natural camps are not counted: they are no part of the story.
 */
export function crowds(
  story: Story,
  stages: readonly Stage[],
  atNight: readonly string[] = [],
  above = HOSTILE_CAP,
  radius = CAMP_WAKE_RADIUS,
): Crowd[] {
  const flags = new Set<string>();
  // Many stages have the same packs: each company is looked for once.
  const known = new Map<string, ReturnType<typeof crowdsOf>>();
  const look = (packs: readonly Pack[]): ReturnType<typeof crowdsOf> => {
    const key = JSON.stringify(packs);
    const found = known.get(key) ?? crowdsOf(packs, above, radius);
    known.set(key, found);
    return found;
  };
  return stages.flatMap(({ name, sets, clears = [] }) => {
    for (const f of clears) flags.delete(f);
    for (const f of sets) flags.add(f);
    return [false, true].flatMap((night) => {
      const now = night ? new Set([...flags, ...atNight]) : flags;
      return look(packsOf(story, now, night ? NIGHT : DAY)).map((crowd) => ({
        ...{ stage: name, night },
        ...crowd,
      }));
    });
  });
}

/** The leaves of a condition that the count can answer: flags by the stages, day and night by the clock. */
const ANSWERED = ['flag', 'campBeaten', 'time', 'always'];

/** Conditions of camps and dark areas that ask for something else: the count would take them for false. */
export function unanswered(story: Story): string[] {
  const rules = [...(story.camps ?? []), ...(story.dark ?? [])].flatMap((entry) => {
    const rule = 'while' in entry ? entry.while : 'when' in entry ? entry.when : undefined;
    return rule ? [{ id: entry.id, rule }] : [];
  });
  return rules.flatMap(({ id, rule }) => {
    const out: string[] = [];
    eachCondition(rule, (leaf) => {
      const [kind = ''] = Object.keys(leaf);
      if (!['all', 'any', 'not', ...ANSWERED].includes(kind)) out.push(`${id}: ${kind}`);
    });
    return out;
  });
}

/** The flags that decide whether a camp or a dark area is there: each must be set at some stage, or be named as left out. */
export function flagsThatPlace(story: Story): string[] {
  const out = new Set<string>();
  for (const camp of story.camps ?? []) {
    if (camp.while) for (const f of flagsRead(camp.while)) out.add(f);
    if (camp.ground !== undefined) out.add(campBeatenFlag(camp.id));
  }
  for (const dark of story.dark ?? [])
    if (dark.when) for (const f of flagsRead(dark.when)) out.add(f);
  return [...out].sort();
}
