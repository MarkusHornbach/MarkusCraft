// The duel simulator's second place (Trial 1b): the real Count Yard of Story 3, its camp and its ground.
import { sessionStoryOf, type SessionStory } from '../actions/storyRunner';
import { type CreatureGround } from '../creatures/ground';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { CHUNK_SIZE } from '../game/config';
import { layoutOf } from '../story/baseLayout';
import { type StoryCamp, storyCampId, campCell, groundOf } from '../story/camps';
import { type StoryRules, hostileRulesOf } from '../story/rules';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { World } from '../world/World';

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

let shared: { world: World; view: CreatureWorld } | null = null;

/** The yard's world: the chunks round it, generated once (a fight changes no block). */
function yardChunks(x: number, z: number): { world: World; view: CreatureWorld } {
  if (shared) return shared;
  const story = STORY_3_TRIAL;
  const world = new World(story.seed, { version: 5, story: story.id, base: story.base });
  const cx = Math.floor(x / CHUNK_SIZE);
  const cz = Math.floor(z / CHUNK_SIZE);
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) world.generate(cx + dx, cz + dz);
  }
  shared = { world, view: creatureWorldOf(world) };
  return shared;
}

/** The Count Yard with `count` stumps of a tier, under `rules` (absent: the adventure's). */
export function yardSite(tier: 1 | 2, count: number, rules: StoryRules | undefined): YardSite {
  const story = STORY_3_TRIAL;
  const layout = layoutOf(story);
  const own = story.camps?.[0];
  const camp: StoryCamp | undefined = own && { ...own, tier, count };
  const centre = camp && campCell(camp, layout);
  const ground = camp && groundOf(camp, layout);
  if (!camp || !centre || !ground) throw new Error('the yard has no camp with a ground');
  const { world, view } = yardChunks(centre.x, centre.z);
  // Without the natural camps of the land around.
  const natural = campPlanner(story.seed, world.gen);
  const planner = new CampPlanner(natural.terrain, natural.spawn, undefined, false);
  const sim = new CreatureSim(planner);
  sim.setHostileRules(hostileRulesOf(rules));
  sim.setStoryCamps([
    { id: storyCampId(0), species: camp.species, ...centre, count, tier, ground, floorY: centre.y },
  ]);
  const { appearing: _appearing, rules: _rules, ...base } = sessionStoryOf(story);
  return {
    world,
    view,
    sim,
    ground,
    centre,
    // The gateway lies at the yard's low x (`STORY3_ROTATION`), in line with the camp.
    gate: { x: ground[0].from[0], y: centre.y, z: centre.z },
    story: { ...base, triggers: [], camps: [camp], ...(rules ? { rules } : {}) },
  };
}
