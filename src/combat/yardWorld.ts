// The duel simulator's closed places: the real Count Yard (Trial 1b) and the Old Oak's yard (H8), each with its camp and ground.
import { sessionStoryOf, type SessionStory } from '../actions/storyRunner';
import { type CreatureGround } from '../creatures/ground';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { CHUNK_SIZE } from '../game/config';
import { layoutOf } from '../story/baseLayout';
import { type StoryCamp, storyCampId, campCell, groundOf } from '../story/camps';
import { type StoryRules, hostileRulesOf } from '../story/rules';
import type { Story } from '../story/story';
import { STORY_3 } from '../story/story3/story3';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { World } from '../world/World';

/** Which closed place: the story, its camp's id, and where the player comes in (from the camp's centre). */
const PLACES = {
  // The gateway lies at the yard's low x (`STORY3_ROTATION`), in line with the camp.
  yard: { story: STORY_3_TRIAL, camp: 'count-yard', entry: [-1, 0] },
  // The path ends at the yard's +z side.
  oak: { story: STORY_3, camp: 'oak-yard', entry: [0, 1] },
} as const;
export type DuelPlace = keyof typeof PLACES;

/** The yard ready for one fight: the shared world, a fresh sim with the camp in it. */
export interface YardSite {
  world: World;
  view: CreatureWorld;
  sim: CreatureSim;
  ground: CreatureGround;
  /** The camp's centre and the gateway's middle, just inside the ground (feet cells). */
  centre: { x: number; y: number; z: number };
  gate: { x: number; y: number; z: number };
  /** The session's story: the camps and the rules only, so no plate or door changes a block. */
  story: SessionStory;
}

const shared = new Map<string, { world: World; view: CreatureWorld }>();

/** A place's world: the chunks round it, generated once (a fight changes no block). */
function placeChunks(story: Story, x: number, z: number): { world: World; view: CreatureWorld } {
  const known = shared.get(story.id);
  if (known) return known;
  const world = new World(story.seed, { version: 5, story: story.id, base: story.base });
  const cx = Math.floor(x / CHUNK_SIZE);
  const cz = Math.floor(z / CHUNK_SIZE);
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) world.generate(cx + dx, cz + dz);
  }
  const made = { world, view: creatureWorldOf(world) };
  shared.set(story.id, made);
  return made;
}

/** A closed place with `count` stumps of a tier, under `rules` (absent: the adventure's). */
export function yardSite(
  tier: 1 | 2,
  count: number,
  rules: StoryRules | undefined,
  place: DuelPlace = 'yard',
): YardSite {
  const { story, camp: campId, entry } = PLACES[place];
  const layout = layoutOf(story);
  const index = story.camps?.findIndex((c) => c.id === campId) ?? -1;
  const own = story.camps?.[index];
  const camp: StoryCamp | undefined = own && { ...own, tier, count };
  const centre = camp && campCell(camp, layout);
  const ground = camp && groundOf(camp, layout);
  if (!camp || !centre || !ground) throw new Error(`${campId} has no camp with a ground`);
  const { world, view } = placeChunks(story, centre.x, centre.z);
  // Without the natural camps of the land around.
  const natural = campPlanner(story.seed, world.gen);
  const planner = new CampPlanner(natural.terrain, natural.spawn, undefined, false);
  const sim = new CreatureSim(planner);
  sim.setHostileRules(hostileRulesOf(rules));
  sim.setStoryCamps([
    {
      id: storyCampId(index),
      species: camp.species,
      ...centre,
      count,
      tier,
      ground,
      floorY: centre.y,
    },
  ]);
  const { appearing: _appearing, rules: _rules, ...base } = sessionStoryOf(story);
  const [ex, ez] = entry;
  return {
    world,
    view,
    sim,
    ground,
    centre,
    gate: {
      x: ex < 0 ? ground[0].from[0] : ex > 0 ? ground[0].to[0] : centre.x,
      y: centre.y,
      z: ez < 0 ? ground[0].from[2] : ez > 0 ? ground[0].to[2] : centre.z,
    },
    story: { ...base, triggers: [], camps: [camp], ...(rules ? { rules } : {}) },
  };
}
