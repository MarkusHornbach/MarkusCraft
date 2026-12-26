import { describe, expect, it } from 'vitest';
import {
  BLOCKS,
  BLOCK_RENDER,
  BLOCK_SOLID,
  Block,
  HOTBAR_BLOCKS,
  RENDER_CUTOUT,
  RENDER_OPAQUE,
  RENDER_TRANSLUCENT,
  TILE_COUNT,
  TILE_NAMES,
  BLOCK_NEEDS_SUPPORT,
  BLOCK_SHAPE,
  BLOCK_TARGETABLE,
  SHAPE_CUBE,
  SHAPE_CAMPFIRE,
  SHAPE_TORCH,
  Tile,
  getBlockDef,
  isLever,
  isPlaceable,
  isSign,
  isSolid,
  isSupport,
} from './blocks';

describe('block registry (AC3.3)', () => {
  it('has complete properties for every id, in id order', () => {
    expect(BLOCKS.length).toBe(37);
    BLOCKS.forEach((def, index) => {
      expect(def.id).toBe(index);
      expect(def.name).toMatch(/^[a-z_]+$/);
      expect(def.label.en.length).toBeGreaterThan(0);
      expect(typeof def.solid).toBe('boolean');
      expect(['none', 'opaque', 'cutout', 'translucent']).toContain(def.render);
      expect(typeof def.breakable).toBe('boolean');
      expect(typeof def.replaceable).toBe('boolean');
      expect(typeof def.castsAo).toBe('boolean');
      expect(typeof def.mergesFaces).toBe('boolean');
    });
    expect(new Set(BLOCKS.map((b) => b.name)).size).toBe(BLOCKS.length);
  });

  it('references only existing tiles, and every drawn block has tiles', () => {
    expect(TILE_NAMES.length).toBe(TILE_COUNT);
    const used = new Set<number>();
    for (const def of BLOCKS) {
      if (def.render === 'none') {
        expect(def.tiles).toBeNull();
        continue;
      }
      expect(def.tiles).not.toBeNull();
      for (const tile of Object.values(def.tiles ?? {})) {
        expect(tile).toBeGreaterThanOrEqual(0);
        expect(tile).toBeLessThan(TILE_COUNT);
        used.add(tile);
      }
    }
    // No orphan tiles either.
    expect(used.size).toBe(TILE_COUNT);
  });

  it('matches the specification table', () => {
    expect(BLOCKS.map((b) => b.name)).toEqual([
      'air',
      'grass',
      'dirt',
      'stone',
      'sand',
      'log',
      'leaves',
      'planks',
      'bricks',
      'glass',
      'water',
      'bedrock',
      'coal_ore',
      'iron_ore',
      'clay',
      'workbench',
      'furnace',
      'stone_bricks',
      'iron_block',
      'torch',
      'chest',
      'tuft_block',
      'heartwood_block',
      'wardstone',
      'wardstone_bricks',
      'glowing_wardstone',
      'inscribed_stone',
      'sign_board',
      'emberglass',
      'campfire',
      'plate',
      'slate',
      'keepers_lamp',
      'keepers_lamp_lit',
      'lever_down',
      'lever_up',
      'keyhole',
    ]);
    expect(HOTBAR_BLOCKS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(isSolid(Block.AIR)).toBe(false);
    expect(isSolid(Block.WATER)).toBe(false);
    expect(isSolid(Block.LEAVES)).toBe(true);
    expect(BLOCK_SOLID[Block.BEDROCK]).toBe(1);
    expect(BLOCK_RENDER[Block.STONE]).toBe(RENDER_OPAQUE);
    expect(BLOCK_RENDER[Block.LEAVES]).toBe(RENDER_CUTOUT);
    expect(BLOCK_RENDER[Block.GLASS]).toBe(RENDER_CUTOUT);
    expect(BLOCK_RENDER[Block.WATER]).toBe(RENDER_TRANSLUCENT);
    expect(getBlockDef(Block.BEDROCK).breakable).toBe(false);
    expect(getBlockDef(Block.WATER).breakable).toBe(false);
    expect(getBlockDef(Block.WATER).replaceable).toBe(true);
    expect(getBlockDef(Block.GRASS).tiles).toEqual({ top: 0, side: 1, bottom: 2 });
  });

  it('pins every block id: the table is append-only (Phase 3 AC1.9)', () => {
    // Ids are written into save files. Never change a line here; only append.
    expect(Block).toEqual({
      AIR: 0,
      GRASS: 1,
      DIRT: 2,
      STONE: 3,
      SAND: 4,
      LOG: 5,
      LEAVES: 6,
      PLANKS: 7,
      BRICKS: 8,
      GLASS: 9,
      WATER: 10,
      BEDROCK: 11,
      COAL_ORE: 12,
      IRON_ORE: 13,
      CLAY: 14,
      WORKBENCH: 15,
      FURNACE: 16,
      STONE_BRICKS: 17,
      IRON_BLOCK: 18,
      TORCH: 19,
      CHEST: 20,
      TUFT_BLOCK: 21,
      HEARTWOOD_BLOCK: 22,
      WARDSTONE: 23,
      WARDSTONE_BRICKS: 24,
      GLOWING_WARDSTONE: 25,
      INSCRIBED_STONE: 26,
      SIGN_BOARD: 27,
      EMBERGLASS: 28,
      CAMPFIRE: 29,
      PLATE: 30,
      SLATE: 31,
      KEEPERS_LAMP: 32,
      KEEPERS_LAMP_LIT: 33,
      LEVER_DOWN: 34,
      LEVER_UP: 35,
      KEYHOLE: 36,
    });
    expect(BLOCKS.map((b) => [b.id, b.name])).toEqual(
      Object.entries(Block).map(([key, id]) => [id, key.toLowerCase()]),
    );
  });

  it('adds the terrain blocks of Phase 3 as breakable but not placeable', () => {
    for (const id of [Block.COAL_ORE, Block.IRON_ORE, Block.CLAY]) {
      const def = getBlockDef(id);
      expect(def.solid).toBe(true);
      expect(def.breakable).toBe(true);
      expect(def.slot).toBeNull();
      expect(BLOCK_RENDER[id]).toBe(RENDER_OPAQUE);
    }
  });

  it('adds the crafted blocks of Phase 3 part C', () => {
    for (const id of [Block.WORKBENCH, Block.FURNACE, Block.STONE_BRICKS, Block.IRON_BLOCK]) {
      const def = getBlockDef(id);
      expect(def.solid).toBe(true);
      expect(def.breakable).toBe(true);
      expect(def.slot).toBeNull();
      expect(BLOCK_RENDER[id]).toBe(RENDER_OPAQUE);
    }
    // Workbench and furnace have a top of their own.
    expect(getBlockDef(Block.WORKBENCH).tiles).toEqual({ top: 16, side: 17, bottom: 8 });
    expect(getBlockDef(Block.FURNACE).tiles).toEqual({ top: 19, side: 18, bottom: 19 });
  });

  it('Phase 8B3a AC1.1: adds the chest as block 20, an opaque breakable cube', () => {
    const chest = getBlockDef(Block.CHEST);
    expect(chest.id).toBe(20);
    expect(chest.name).toBe('chest');
    expect(chest.label.en).toBe('Chest');
    expect(chest.solid).toBe(true);
    expect(chest.breakable).toBe(true);
    expect(chest.shape).toBe('cube');
    expect(chest.slot).toBeNull();
    expect(BLOCK_RENDER[Block.CHEST]).toBe(RENDER_OPAQUE);
    expect(chest.tiles).toEqual({ top: 23, side: 24, bottom: 23 });
    expect(Tile.CHEST_TOP).toBe(23);
    expect(Tile.CHEST_SIDE).toBe(24);
  });

  it('Phase 9C1 AC3.1: adds the tuft block as block 21, an opaque breakable cube', () => {
    const tuft = getBlockDef(Block.TUFT_BLOCK);
    expect(tuft.id).toBe(21);
    expect(tuft.label.en).toBe('Tuft block');
    expect([tuft.solid, tuft.breakable, tuft.shape, tuft.emission]).toEqual([
      true,
      true,
      'cube',
      0,
    ]);
    expect(BLOCK_RENDER[Block.TUFT_BLOCK]).toBe(RENDER_OPAQUE);
    expect(Tile.TUFT_BLOCK).toBe(25);
    expect(tuft.tiles).toEqual({ top: 25, side: 25, bottom: 25 });
  });

  it('Phase 9D1 AC4.1: adds the heartwood block as block 22, an opaque breakable cube on tile 26', () => {
    const heart = getBlockDef(Block.HEARTWOOD_BLOCK);
    expect(heart.id).toBe(22);
    expect(heart.label.en).toBe('Heartwood block');
    expect([heart.solid, heart.breakable, heart.shape, heart.emission, heart.needsSupport]).toEqual(
      [true, true, 'cube', 0, false],
    );
    expect(BLOCK_RENDER[Block.HEARTWOOD_BLOCK]).toBe(RENDER_OPAQUE);
    expect(Tile.HEARTWOOD_BLOCK).toBe(26);
    expect(heart.tiles).toEqual({ top: 26, side: 26, bottom: 26 });
  });

  it('Kit 1b AC2.4: adds the wardstones as blocks 23–25: unbreakable cubes that are items, the glowing one lights 10', () => {
    const ids = [Block.WARDSTONE, Block.WARDSTONE_BRICKS, Block.GLOWING_WARDSTONE];
    expect(ids).toEqual([23, 24, 25]);
    expect([Tile.WARDSTONE, Tile.WARDSTONE_BRICKS, Tile.GLOWING_WARDSTONE]).toEqual([27, 28, 29]);
    expect(ids.map((id) => getBlockDef(id).label.en)).toEqual([
      'Wardstone',
      'Wardstone bricks',
      'Glowing wardstone',
    ]);
    for (const id of ids) {
      const def = getBlockDef(id);
      expect([def.solid, def.breakable, def.shape, def.needsSupport]).toEqual([
        true,
        false,
        'cube',
        false,
      ]);
      expect(isPlaceable(id)).toBe(true);
      expect(BLOCK_RENDER[id]).toBe(RENDER_OPAQUE);
    }
    expect(getBlockDef(Block.WARDSTONE).emission).toBe(0);
    expect(getBlockDef(Block.GLOWING_WARDSTONE).emission).toBe(10);
    // Bedrock stays no item.
    expect(isPlaceable(Block.BEDROCK)).toBe(false);
  });

  it('Kit 1c AC3.1: adds the signs as blocks 26–27: unbreakable cubes that are items', () => {
    const ids = [Block.INSCRIBED_STONE, Block.SIGN_BOARD];
    expect(ids).toEqual([26, 27]);
    expect([Tile.INSCRIBED_STONE, Tile.SIGN_BOARD]).toEqual([30, 31]);
    expect(ids.map((id) => getBlockDef(id).label.en)).toEqual(['Inscribed stone', 'Sign board']);
    for (const id of ids) {
      const def = getBlockDef(id);
      expect([def.solid, def.breakable, def.shape, def.emission]).toEqual([true, false, 'cube', 0]);
      expect(isPlaceable(id)).toBe(true);
      expect(isSign(id)).toBe(true);
    }
    expect(isSign(Block.CHEST)).toBe(false);
    expect(isSign(Block.WARDSTONE)).toBe(false);
  });

  it('Story 2a AC1.7: adds Emberglass as block 28, a breakable cutout cube that lights 14', () => {
    const ember = getBlockDef(Block.EMBERGLASS);
    expect(ember.id).toBe(28);
    expect(ember.label.en).toBe('Emberglass');
    expect(Tile.EMBERGLASS).toBe(32);
    expect(ember.tiles).toEqual({ top: 32, side: 32, bottom: 32 });
    expect([ember.solid, ember.breakable, ember.shape, ember.opacity, ember.emission]).toEqual([
      true,
      true,
      'cube',
      0,
      14,
    ]);
    expect(BLOCK_RENDER[Block.EMBERGLASS]).toBe(RENDER_CUTOUT);
    expect(isPlaceable(Block.EMBERGLASS)).toBe(true);
    expect(isSign(Block.EMBERGLASS)).toBe(false);
  });

  it('Trial 1a: adds the plate as block 30: an unbreakable cube on tile 35 that is an item', () => {
    const plate = getBlockDef(Block.PLATE);
    expect([plate.id, plate.label.en, plate.tiles?.top, plate.emission]).toEqual([
      30,
      'Stone plate',
      35,
      0,
    ]);
    expect([plate.solid, plate.breakable, plate.shape]).toEqual([true, false, 'cube']);
    expect(isPlaceable(Block.PLATE)).toBe(true);
    expect(isSupport(Block.PLATE)).toBe(true);
  });

  it("Trial 1h: adds the keepers' lamps as blocks 32 and 33: unbreakable cubes, one burning", () => {
    const [dark, lit] = [Block.KEEPERS_LAMP, Block.KEEPERS_LAMP_LIT].map(getBlockDef);
    expect([dark.id, dark.tiles?.top, dark.emission]).toEqual([32, 37, 0]);
    expect([lit.id, lit.tiles?.top, lit.emission]).toEqual([33, 38, 12]);
    for (const lamp of [dark, lit]) {
      expect([lamp.solid, lamp.breakable, lamp.shape]).toEqual([true, false, 'cube']);
      expect([isPlaceable(lamp.id), isSign(lamp.id)]).toEqual([true, false]);
    }
  });

  it('Story 3 H5: adds the lever as blocks 34 and 35: unbreakable cubes and no items', () => {
    const [down, up] = [Block.LEVER_DOWN, Block.LEVER_UP].map(getBlockDef);
    expect([down.id, down.tiles?.side, up.id, up.tiles?.side]).toEqual([34, 39, 35, 40]);
    for (const lever of [down, up]) {
      expect([lever.solid, lever.breakable, lever.shape]).toEqual([true, false, 'cube']);
      expect([isPlaceable(lever.id), isLever(lever.id)]).toEqual([false, true]);
    }
    expect(BLOCKS.filter((b) => isLever(b.id))).toHaveLength(2);
  });

  it('Story 3 A1: adds the keyhole as block 36: an unbreakable cube and no item', () => {
    const hole = getBlockDef(Block.KEYHOLE);
    expect([hole.id, hole.tiles?.side, hole.tiles?.top]).toEqual([36, 41, 27]);
    expect([hole.solid, hole.breakable, hole.shape]).toEqual([true, false, 'cube']);
    expect([isPlaceable(hole.id), isLever(hole.id), isSign(hole.id)]).toEqual([
      false,
      false,
      false,
    ]);
  });

  it('Trial 1f: adds the slate as block 31: an unbreakable cube on tile 36, a sign and an item', () => {
    const slate = getBlockDef(Block.SLATE);
    expect([slate.id, slate.label.en, slate.tiles?.top, slate.emission]).toEqual([
      31,
      'Slate',
      36,
      0,
    ]);
    expect([slate.solid, slate.breakable, slate.shape]).toEqual([true, false, 'cube']);
    expect(isPlaceable(Block.SLATE)).toBe(true);
    expect(isSign(Block.SLATE)).toBe(true);
  });

  it('Camp 1a AC1.7: adds the campfire as block 29, a breakable cutout that lights 13', () => {
    const fire = getBlockDef(Block.CAMPFIRE);
    expect(fire.id).toBe(29);
    expect(fire.label.en).toBe('Campfire');
    expect(Tile.CAMPFIRE_STONE).toBe(33);
    expect(Tile.CAMPFIRE_FLAME).toBe(34);
    expect(fire.tiles).toEqual({ top: 34, side: 33, bottom: 33 });
    // Walked through, aimed at, stands on a solid cube, takes no light on top of the step.
    expect([fire.solid, fire.targetable, fire.needsSupport, fire.shape]).toEqual([
      false,
      true,
      true,
      'campfire',
    ]);
    expect([fire.opacity, fire.emission, fire.breakable, fire.replaceable]).toEqual([
      0,
      13,
      true,
      false,
    ]);
    expect(BLOCK_RENDER[Block.CAMPFIRE]).toBe(RENDER_CUTOUT);
    expect(BLOCK_SHAPE[Block.CAMPFIRE]).toBe(SHAPE_CAMPFIRE);
    expect(isPlaceable(Block.CAMPFIRE)).toBe(true);
    expect(isSupport(Block.CAMPFIRE)).toBe(false);
  });

  it('treats unknown ids like air', () => {
    expect(getBlockDef(200).name).toBe('air');
    expect(isSolid(200)).toBe(false);
  });
});

describe('block flags (Phase 4 AC6.1, AC6.2)', () => {
  it('pins solid, targetable, shape and needsSupport of every block', () => {
    const table = Object.fromEntries(
      BLOCKS.map((b) => [b.name, [b.solid, b.targetable, b.shape, b.needsSupport]]),
    );
    const cube = (solid: boolean, targetable: boolean) => [solid, targetable, 'cube', false];
    expect(table).toEqual({
      air: cube(false, false),
      grass: cube(true, true),
      dirt: cube(true, true),
      stone: cube(true, true),
      sand: cube(true, true),
      log: cube(true, true),
      leaves: cube(true, true),
      planks: cube(true, true),
      bricks: cube(true, true),
      glass: cube(true, true),
      water: cube(false, false),
      bedrock: cube(true, true),
      coal_ore: cube(true, true),
      iron_ore: cube(true, true),
      clay: cube(true, true),
      workbench: cube(true, true),
      furnace: cube(true, true),
      stone_bricks: cube(true, true),
      iron_block: cube(true, true),
      torch: [false, true, 'torch', true],
      chest: cube(true, true),
      tuft_block: cube(true, true),
      heartwood_block: cube(true, true),
      wardstone: cube(true, true),
      wardstone_bricks: cube(true, true),
      glowing_wardstone: cube(true, true),
      inscribed_stone: cube(true, true),
      sign_board: cube(true, true),
      emberglass: cube(true, true),
      campfire: [false, true, 'campfire', true],
      plate: [true, true, 'cube', false],
      slate: [true, true, 'cube', false],
      keepers_lamp: [true, true, 'cube', false],
      keepers_lamp_lit: [true, true, 'cube', false],
      lever_down: [true, true, 'cube', false],
      lever_up: [true, true, 'cube', false],
      keyhole: [true, true, 'cube', false],
    });
    for (const def of BLOCKS) {
      expect(BLOCK_TARGETABLE[def.id]).toBe(def.targetable ? 1 : 0);
      expect(BLOCK_NEEDS_SUPPORT[def.id]).toBe(def.needsSupport ? 1 : 0);
      expect(BLOCK_SHAPE[def.id]).toBe(
        { cube: SHAPE_CUBE, torch: SHAPE_TORCH, campfire: SHAPE_CAMPFIRE }[def.shape],
      );
    }
  });

  it('describes the torch as block 19 with tile 22, opacity 0 and emission 14', () => {
    const torch = getBlockDef(Block.TORCH);
    expect(torch.id).toBe(19);
    expect(torch.label.en).toBe('Torch');
    expect(torch.tiles).toEqual({ top: Tile.TORCH, side: Tile.TORCH, bottom: Tile.TORCH });
    expect(Tile.TORCH).toBe(22);
    expect([torch.opacity, torch.emission]).toEqual([0, 14]);
    expect(torch.render).toBe('cutout');
    expect(torch.castsAo).toBe(false);
    expect(torch.breakable).toBe(true);
    expect(torch.replaceable).toBe(false);
  });

  it('makes the torch placeable and leaves every other block as it was', () => {
    const placeable = BLOCKS.filter((b) => isPlaceable(b.id)).map((b) => b.id);
    expect(placeable).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28,
      29, 30, 31, 32, 33,
    ]);
  });

  it('lets only solid full cubes carry a torch', () => {
    const supports = BLOCKS.filter((b) => isSupport(b.id)).map((b) => b.name);
    expect(supports).not.toContain('torch');
    expect(supports).not.toContain('water');
    expect(supports).not.toContain('air');
    expect(supports).toContain('glass');
    expect(supports).toContain('leaves');
    expect(supports.length).toBe(33);
  });
});
