// Story 3 H5: a story's own map: layers by its conditions, outlines once seen, secret places; enemies kept out.
import { describe, expect, it } from 'vitest';
import { CampPlanner, type Camp } from '../creatures/camps';
import { isHostileCampId } from '../enemies/hostileCamps';
import { SEEN_RANGE } from '../game/config';
import { isGuardCampId } from '../guards/guardCamps';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import { lockedText } from '../progress/view';
import { recipeUnlocked, unlockText } from '../progress/progress';
import { type MapLayer, MAP_LAYERS } from '../radar/layers/catalogue';
import { flagsMapLine, layerStates } from '../radar/layers/states';
import { mapContext } from '../testing/mapContext';
import { toolsRig } from '../testing/toolsSite';
import { getTerrain } from '../world/generation/terrain';
import { AreaIndex } from './areas';
import { layoutOf } from './baseLayout';
import { checkStory } from './check';
import { protectedBoxes, storyMap } from './mapItems';
import { layersOf } from './mapLayers';
import { type Story, STORIES, storyTables } from './story';
import { KIT_TOOLS, KIT_ZONES } from './testStories';

const GEN5 = { gen: 5 } as const;
const stateOf = (story: Story, flags: readonly string[], key: string) =>
  layerStates(mapContext({ ...GEN5, flags: new Set(flags) }), {}, undefined, layersOf(story)).find(
    (l) => l.key === key,
  )?.state;

describe('map layers of a story (H5 AC5.4)', () => {
  it('a story without `mapLayers` has the very catalogue', () => {
    for (const story of STORIES) {
      if (!story.mapLayers) expect(layersOf(story), story.id).toBe(MAP_LAYERS);
    }
    expect(layersOf(null)).toBe(MAP_LAYERS);
  });

  it('a named layer appears with its condition; the others follow their rule', () => {
    expect(layersOf(KIT_TOOLS).map((l) => l.key)).toEqual(MAP_LAYERS.map((l) => l.key));
    for (const layer of MAP_LAYERS) {
      const own = layer.key === 'iron';
      for (const flags of [[], ['door.open']]) {
        const plain = stateOf(KIT_ZONES, flags, layer.key);
        const expected = own ? (flags.length > 0 ? 'revealed' : 'hidden') : plain;
        expect(stateOf(KIT_TOOLS, flags, layer.key), layer.key).toBe(expected);
      }
    }
  });

  it('says what a flag brought, once', () => {
    const at = (flags: string[]) => mapContext({ ...GEN5, flags: new Set(flags) });
    const line = flagsMapLine(at([]), at(['door.open']), layersOf(KIT_TOOLS));
    expect(line).toBe('New on the map: Iron');
    expect(flagsMapLine(at(['door.open']), at(['door.open', 'x']), layersOf(KIT_TOOLS))).toBeNull();
    expect(flagsMapLine(at([]), at(['door.open']), MAP_LAYERS)).toBeNull();
  });
});

describe('outlines once seen (H5)', () => {
  const { areas } = layoutOf(KIT_TOOLS);
  const boxesOf = (id: string) => areas.find((a) => a.id === id)?.boxes ?? [];

  it('a closed place is outlined after somebody came near, a secret one never', () => {
    const r = toolsRig();
    const shown = () => protectedBoxes(areas, mapContext({ flags: r.session.flags }), true);
    expect(shown()).toEqual(boxesOf('yard-zone'));
    const [x0] = boxesOf('far-zone')[0].from;
    r.pose.z = 0.5;
    r.pose.x = x0 - SEEN_RANGE - 0.5;
    r.step();
    expect(r.session.flags.has('seen.far-zone')).toBe(false);
    r.pose.x += 1;
    r.step();
    expect(r.session.flags.has('seen.far-zone')).toBe(true);
    // Inside the secret place.
    r.pose.x = -12.5;
    r.step();
    expect([...r.session.flags].filter((f) => f.startsWith('seen.')).sort()).toEqual([
      'seen.far-zone',
      'seen.yard-zone',
    ]);
    // It stays when everybody is gone.
    r.pose.x = 300;
    r.step();
    expect(shown()).toEqual([...boxesOf('yard-zone'), ...boxesOf('far-zone')]);
    expect(protectedBoxes(areas, mapContext({}))).not.toContain(boxesOf('secret-zone')[0]);
  });

  it('without the field no such flag is ever set', () => {
    const { outlinesSeen: _, ...plain } = KIT_TOOLS;
    const r = toolsRig({ world: toolsRig().world, story: plain as Story });
    expect([...r.session.flags]).toEqual([]);
  });
});

describe('what a story puts on the map (H5)', () => {
  const layout = layoutOf(KIT_TOOLS);
  const index = new AreaIndex(layout.areas);
  const ctxAt = (x: number, flags: string[] = []) => ({
    ...mapContext({ ...GEN5, flags: new Set(flags) }),
    areas: index,
    feet: { x, y: 54, z: 0 },
  });
  const drawn = (map: { layers: readonly MapLayer[] }, ctx: ReturnType<typeof ctxAt>) =>
    layerStates(ctx, {}, undefined, map.layers)
      .filter((l) => l.state !== 'hidden')
      .map((l) => l.key)
      .sort();

  it('a place of `mapNarrow` shows its own outline and nothing else', () => {
    const flags = ['door.open', 'seen.yard-zone'];
    const out = ctxAt(20, flags);
    const outside = storyMap(KIT_TOOLS, layout, out);
    expect(outside.bare).toBe(false);
    expect(outside.zones).toEqual(layout.areas.find((a) => a.id === 'yard-zone')?.boxes);
    expect(drawn(outside, out)).toContain('iron');
    const ctx = { ...ctxAt(30, flags), inRoom: true };
    const inside = storyMap(KIT_TOOLS, layout, ctx);
    expect(inside).toMatchObject({ bare: true, marks: [] });
    expect(inside.zones).toEqual(layout.areas.find((a) => a.id === 'narrow-zone')?.boxes);
    expect(drawn(inside, ctx)).toEqual(['players', 'self', 'zones']);
    expect(drawn(inside, { ...ctx, inRoom: false })).toEqual(['self', 'zones']);
  });

  it('gives a mark its symbol; the pennant stays as it was', () => {
    const { marks } = storyMap(KIT_TOOLS, layout, ctxAt(0));
    expect(marks.map((m) => m.symbol)).toEqual(['house', 'riddle', 'mine', undefined]);
    expect(marks[3]).toEqual({ x: -20, y: 54, z: 20 });
  });

  it('a world without a story has the catalogue and nothing more', () => {
    const map = storyMap(null, null, ctxAt(30));
    expect(map).toEqual({ layers: MAP_LAYERS, marks: [], zones: [], bare: false });
  });
});

describe('no natural enemies in a story land (H5)', () => {
  const gen = { version: 5, story: KIT_TOOLS.id, base: KIT_TOOLS.base } as const;
  const camps = (planner: CampPlanner): Camp[] => {
    const out: Camp[] = [];
    planner.campsIn(-700, -700, 700, 700, out);
    return out;
  };
  const spawn = { x: 0, y: 54, z: 0 };
  const inLand = (c: Camp): boolean => Math.abs(c.x) <= 400 && Math.abs(c.z) <= 400;
  const isEnemy = (c: Camp): boolean => isHostileCampId(c.id) || isGuardCampId(c.id);

  it('neither camp nor guard has its centre in the area; everything else is as it was', () => {
    const terrain = getTerrain(KIT_TOOLS.seed, gen);
    const now = camps(new CampPlanner(terrain, spawn));
    // The same land by its base, where nothing is kept out.
    const base = getTerrain(KIT_TOOLS.seed, { version: 4, options: KIT_TOOLS.base.options });
    const before = camps(new CampPlanner(base, spawn));
    expect(before.filter((c) => inLand(c) && isHostileCampId(c.id)).length).toBeGreaterThan(3);
    expect(before.filter((c) => inLand(c) && isGuardCampId(c.id)).length).toBeGreaterThan(0);
    expect(now.filter((c) => inLand(c) && isEnemy(c))).toEqual([]);
    expect(now.filter((c) => !inLand(c) && isEnemy(c))).toEqual(
      before.filter((c) => !inLand(c) && isEnemy(c)),
    );
    expect(now.filter((c) => inLand(c)).length).toBeGreaterThan(0);
  });
});

describe('recipes for later in the story (H5)', () => {
  it('never opens and says so', () => {
    const tables = storyTables(KIT_TOOLS);
    const pickaxe = RECIPES.find((r) => r.result.item === Item.IRON_PICKAXE)?.id ?? -1;
    const wooden = RECIPES.find((r) => r.result.item === Item.WOODEN_PICKAXE)?.id ?? -1;
    const r = toolsRig();
    const rich = { ...r.session.record, xp: 1e6, crafted: [pickaxe] };
    const book = { ...r.session.progress, done: tables.tasks.map((t) => t.id) };
    expect(recipeUnlocked(pickaxe, rich, book, tables)).toBe(false);
    expect(recipeUnlocked(wooden, r.session.record, book, tables)).toBe(true);
    expect(unlockText(pickaxe, tables)).toBe('In the second half of the story');
    expect(lockedText(pickaxe, tables)).toBe('Locked: In the second half of the story');
    expect(r.submit({ kind: 'craft', recipe: pickaxe })).toBe('locked');
  });
});

describe('checkStory: the map and the areas (H5)', () => {
  const errors = (patch: Partial<Story>): string =>
    checkStory({ ...KIT_TOOLS, ...patch }).errors.join('\n');
  it('knows its layers, areas and flags', () => {
    expect(checkStory(KIT_TOOLS)).toMatchObject({ errors: [], warnings: [] });
    expect(errors({ mapLayers: { gold: { always: true } } })).toContain('"gold": no such layer');
    expect(errors({ mapLayers: { iron: { flag: 'nobody.sets' } } })).toContain('nobody.sets');
    expect(errors({ mapLayers: { iron: { pressed: 'yard.lever' } } })).toContain('pressed only');
    expect(errors({ mapLayers: { target: { always: true } } })).toContain('reveal rule');
    const keep = (item: number) => errors({ keepsakes: [{ item, chest: 'store' }] });
    expect(keep(Item.COOKED_MEAT)).toContain('is food');
    expect(keep(Item.TOR_KEY)).toBe('');
    const feeds = [{ at: 'yard.cup', block: 5, when: { always: true }, sets: ['fed'] }] as const;
    expect(errors({ feeds, keepsakes: [{ item: 5, chest: 'store' }] })).toContain('a feed takes');
    expect(errors({ enemiesKeepOut: ['x'] })).toContain('enemiesKeepOut: unknown area "x"');
  });
});
