// Story 2a AC1.3: guard camps in story worlds (plan 6.2): on a base-4 story world with
// natural camps, never with them off, on another base or under a placement; the refusals.
import { describe, expect, it } from 'vitest';
import { type Camp, CampPlanner, campPlanner } from '../creatures/camps';
import { SpeciesId } from '../creatures/species';
import { GUARD_TRIP_RADIUS } from '../game/config';
import { checkStory } from '../story/check';
import type { Story } from '../story/story';
import { TEST_PAD } from '../story/templates/testTemplates';
import { KIT_FLAGS, KIT_PROGRESS } from '../story/testStories';
import { getTerrain } from '../world/generation/terrain';
import { TerrainV4 } from '../world/generation/terrainV4';
import { TerrainV5 } from '../world/generation/terrainV5';
import { findSpawn } from '../world/generation/spawn';
import { hasGuards, nearestGuardCamp } from './guardCamps';

const BASE = KIT_PROGRESS.base;

function base4(): TerrainV4 {
  const t = getTerrain(KIT_PROGRESS.seed, BASE);
  if (!(t instanceof TerrainV4)) throw new Error('base 4 expected');
  return t;
}

/** A planner over a variant of `kit-progress` (a fresh terrain: the caches are per story). */
function plannerOf(story: Story): CampPlanner {
  const terrain = new TerrainV5(base4(), story.id, story);
  return new CampPlanner(terrain, findSpawn(terrain), undefined, story.naturalCamps);
}

function guardsNear(planner: CampPlanner): Camp[] {
  const out: Camp[] = [];
  const r = GUARD_TRIP_RADIUS;
  planner.guards.campsIn(-r, -r, r, r, out);
  return out;
}

describe('guard camps in story worlds', () => {
  it('Story 2a AC1.3: kit-progress (base 4, natural camps) has the guard camps of its base', () => {
    const story = campPlanner(KIT_PROGRESS.seed, {
      version: 5,
      story: KIT_PROGRESS.id,
      base: BASE,
    });
    const adventure = campPlanner(KIT_PROGRESS.seed, BASE);
    expect(story.guards.active).toBe(true);
    // The story's start is the base's spawn: the same camps, rings and tiers.
    expect(guardsNear(story)).toEqual(guardsNear(adventure));
    expect(guardsNear(story).length).toBeGreaterThan(0);
    const nearest = nearestGuardCamp(story.guards, 0, 0, GUARD_TRIP_RADIUS);
    expect(nearest?.species).toBe(SpeciesId.CRAGKEEPER);
    expect(nearest && story.guards.shaftOf(nearest)).not.toBeNull();
  });

  it('Story 2a AC1.3: none with natural camps off or on another base', () => {
    const off: Story = { ...KIT_PROGRESS, naturalCamps: false };
    const terrain = new TerrainV5(base4(), off.id, off);
    expect(hasGuards(terrain)).toBe(false);
    expect(guardsNear(plannerOf(off))).toEqual([]);
    const v2 = getTerrain(KIT_FLAGS.seed, {
      version: 5,
      story: KIT_FLAGS.id,
      base: KIT_FLAGS.base,
    });
    expect(hasGuards(v2)).toBe(false);
    expect(hasGuards(base4())).toBe(true);
  });

  it('Story 2a AC1.3: a guard camp whose shaft lies under a placement is dropped', () => {
    const all = guardsNear(plannerOf(KIT_PROGRESS));
    const target = nearestGuardCamp(plannerOf(KIT_PROGRESS).guards, 0, 0, GUARD_TRIP_RADIUS);
    if (!target?.guard) throw new Error('a guard camp expected');
    const covered: Story = {
      ...KIT_PROGRESS,
      placements: [
        ...(KIT_PROGRESS.placements ?? []),
        {
          id: 'lid',
          template: TEST_PAD,
          at: [target.guard.shaftX, 0, target.guard.shaftZ],
          rotation: 0,
          onSurface: true,
        },
      ],
    };
    const left = guardsNear(plannerOf(covered));
    expect(left.map((c) => c.id)).toEqual(all.filter((c) => c.id !== target.id).map((c) => c.id));
  });

  it('Story 2a AC1.3: checkStory refuses a species-4 story camp, a Cragkeeper hunt and a guardCamp target without guard camps', () => {
    expect(checkStory(KIT_PROGRESS).errors).toEqual([]);
    const camp: Story = {
      ...KIT_PROGRESS,
      camps: [{ id: 'crag', species: SpeciesId.CRAGKEEPER, count: 1, at: 'pad.chest', tier: 1 }],
    };
    expect(checkStory(camp).errors.join('\n')).toContain(
      'camp "crag": species 4 needs a guard camp',
    );
    const off: Story = { ...KIT_PROGRESS, naturalCamps: false };
    const errors = checkStory(off).errors.join('\n');
    expect(errors).toContain('task 1004: no guard camps to hunt species 4');
    expect(errors).toContain('task 1004: mapTarget guardCamp in a story without guard camps');
    const v3: Story = { ...KIT_PROGRESS, base: { ...BASE, version: 3 } };
    expect(checkStory(v3).errors.join('\n')).toContain('no guard camps to hunt species 4');
  });
});
