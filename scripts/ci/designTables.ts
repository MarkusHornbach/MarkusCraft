// The number tables of `docs/design/catalogue.md`, built from the game's own tables (Design 1).
import { runRow, type DuelReadout, type DuelSpec } from '../../src/combat/duel';
import { BAND_DUELS, BAND_SEED } from '../../src/combat/bands';
import { SPECIES, SpeciesId } from '../../src/creatures/species';
import { TIER_STATS, type Tier, type TierStats } from '../../src/enemies/tiers';
import * as config from '../../src/game/config';
import { CRAG_STATS } from '../../src/guards/stats';
import { huntDropsOf, meleeOf } from '../../src/hunting/attack';
import { breakTimeMs, dropOf, gatedBlocks, toolClassOf } from '../../src/items/hardness';
import { heldLightLevel } from '../../src/items/heldLight';
import { getItemDef, Item, ITEMS } from '../../src/items/items';
import { RECIPES } from '../../src/items/recipes';
import { FIRST_CRAFT_XP, FIRST_FIND_XP, LEVELS } from '../../src/progress/tables';
import { BLOCK_EMISSION, BLOCKS, Block, isPlaceable } from '../../src/world/blocks';
import { ORE_KINDS } from '../../src/world/generation/ores';
import { LOOT_TABLES } from '../../src/world/loot';

const label = (id: number): string => getItemDef(id)?.label.en ?? `item ${id}`;
const stacks = (list: readonly { item: number; count: number }[]): string =>
  list.map((s) => `${s.count} ${label(s.item)}`).join(' + ');
const seconds = (ms: number): string => String(Math.round(ms / 10) / 100);

function table(head: readonly string[], rows: readonly (readonly (string | number)[])[]): string {
  const line = (cells: readonly (string | number)[]): string => `| ${cells.join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
}

function blocksTable(): string {
  const tools = {
    pickaxe: [Item.WOODEN_PICKAXE, Item.STONE_PICKAXE, Item.IRON_PICKAXE],
    axe: [Item.WOODEN_AXE, Item.STONE_AXE, Item.IRON_AXE],
    shovel: [Item.WOODEN_SHOVEL, Item.STONE_SHOVEL, Item.IRON_SHOVEL],
  } as const;
  const tier = ['', 'wooden', 'stone', 'iron'];
  const rows = BLOCKS.filter((b) => b.breakable).map((b) => {
    const cls = toolClassOf(b.id);
    const time = (held: number | null): string => seconds(breakTimeMs(b.id, held) ?? 0);
    const faster = cls ? tools[cls].map((t) => time(t)).join(' / ') : '–';
    const gate = gatedBlocks().find(([id]) => id === b.id)?.[1];
    const best = dropOf(b.id, Item.IRON_PICKAXE);
    return [
      b.label.en,
      time(null),
      cls ?? '–',
      faster,
      gate ? `${tier[gate.tier]} ${gate.class} or better` : 'nothing',
      best ? stacks([best]) : '–',
      BLOCK_EMISSION[b.id] || '–',
    ];
  });
  return table(
    ['Block', 'Hand s', 'Tool', 'Wood / stone / iron s', 'Yields only with', 'Yields', 'Light'],
    rows,
  );
}

function fixedBlocksTable(): string {
  const rows = BLOCKS.filter((b) => !b.breakable && isPlaceable(b.id)).map((b) => [
    b.label.en,
    BLOCK_EMISSION[b.id] || '–',
  ]);
  return table(['Unbreakable building block', 'Light'], rows);
}

function oresTable(): string {
  return table(
    ['Ore', 'Lowest y', 'Highest y'],
    ORE_KINDS.map((o) => [label(o.block), o.minY, o.maxY]),
  );
}

function recipesTable(): string {
  const rows = RECIPES.map((r) => [
    r.id,
    stacks([r.result]),
    stacks(r.ingredients),
    r.station ?? 'none',
  ]);
  return table(['Id', 'Makes', 'From', 'Station'], rows);
}

const WEAPONS: readonly (readonly [string, number | null])[] = [
  ['Hand', null],
  ['Any tool', Item.STONE_PICKAXE],
  ['Antler spear', Item.ANTLER_SPEAR],
  ['Stone sword', Item.STONE_SWORD],
  ['Iron sword', Item.IRON_SWORD],
];

function weaponsTable(): string {
  const rows = WEAPONS.map(([name, item]) => {
    const m = meleeOf(item);
    const perS = (m.damage * 1000) / m.cooldownMs;
    return [name, m.damage, seconds(m.cooldownMs), perS.toFixed(1), m.reach];
  });
  return table(['Held', 'Damage', 'Cooldown s', 'Damage per s', 'Reach (blocks)'], rows);
}

function foodTable(): string {
  const rows = ITEMS.flatMap((i) => (i.food ? [[i.label.en, i.food.heal, i.stackSize]] : []));
  return table(['Food', 'Heals (points)', 'Stack'], rows);
}

function animalsTable(): string {
  const rows = SPECIES.filter((s) => !s.hostile).map((s) => [
    s.name,
    s.health,
    `${s.group.min}–${s.group.max}`,
    s.fleeRadius,
    s.fleeSpeed,
    stacks(huntDropsOf(s.id)),
    s.respawnMs / 60_000,
  ]);
  return table(
    ['Animal', 'Health', 'Group', 'Flees within', 'Flee speed', 'Drops each', 'Back after min'],
    rows,
  );
}

function enemiesTable(): string {
  const rows: (string | number)[][] = [];
  const add = (id: number, stats: Readonly<Record<Tier, TierStats>>): void => {
    const s = SPECIES.find((x) => x.id === id);
    if (!s) throw new Error(`no species ${id}`);
    for (const tier of [1, 2] as const) {
      const t = stats[tier];
      rows.push([
        `${s.name}, tier ${tier}`,
        t.health,
        `${s.group.min}–${s.group.max}`,
        t.damage,
        seconds(t.windupMs),
        t.lunge?.damage ?? '–',
        t.aggroRadius,
        t.chaseSpeed,
        stacks(huntDropsOf(id, tier)),
        s.respawnMs / 60_000,
      ]);
    }
  };
  add(SpeciesId.SNARLSTUMP, TIER_STATS);
  add(SpeciesId.CRAGKEEPER, CRAG_STATS);
  return table(
    [
      'Enemy',
      'Health',
      'Group',
      'Slam damage',
      'Wind-up s',
      'Lunge damage',
      'Notices within',
      'Chase speed',
      'Drops each',
      'Back after min',
    ],
    rows,
  );
}

/** Left out of the Cragkeeper's rows: nobody wins that fight with them (the text says so). */
const BARE: readonly string[] = ['Hand', 'Any tool'];

function fightsTable(): string {
  const foes: readonly (readonly [string, Pick<DuelSpec, 'foe' | 'tier' | 'count'>])[] = [
    ['One Snarlstump, tier 1', { foe: 'snarl', tier: 1, count: 1 }],
    ['Snarlstump camp (2–3), tier 1', { foe: 'snarl', tier: 1, count: 'camp' }],
    ['Snarlstump camp (2–3), tier 2', { foe: 'snarl', tier: 2, count: 'camp' }],
    ['Cragkeeper, tier 1', { foe: 'crag', tier: 1, count: 1 }],
    ['Cragkeeper, tier 2', { foe: 'crag', tier: 2, count: 1 }],
  ];
  // Median health lost / share of duels that end in death.
  const cell = (r: DuelReadout): string =>
    `${r.lostMedianPct.toFixed(0)} % / ${r.deathPct.toFixed(0)} %`;
  const rows = foes.flatMap(([foe, spec]) =>
    WEAPONS.filter(([name]) => spec.foe === 'snarl' || !BARE.includes(name)).map(
      ([name, weapon]) => {
        const run = (style: DuelSpec['style'], food: number): DuelReadout =>
          runRow({ ...spec, weapon, style, food }, BAND_SEED, BAND_DUELS);
        const plain = run('attentive', 0);
        const won = Number.isNaN(plain.totalMedianS) ? '–' : plain.totalMedianS.toFixed(0);
        return [
          foe,
          name.toLowerCase(),
          cell(plain),
          cell(run('attentive', 2)),
          cell(run('careless', 0)),
          won,
        ];
      },
    ),
  );
  return table(
    ['Fight', 'Weapon', 'Attentive', 'Attentive, 2 cooked meat', 'Careless', 'Seconds if won'],
    rows,
  );
}

function lootTable(): string {
  const rows = Object.entries(LOOT_TABLES).flatMap(([name, t]) =>
    t.entries.map((e) => [
      `${name} (${t.minStacks}–${t.maxStacks} stacks)`,
      label(e.item),
      e.min === e.max ? e.min : `${e.min}–${e.max}`,
      e.weight,
    ]),
  );
  return table(['Chest', 'Item', 'Count', 'Weight'], rows);
}

function bodyTable(): string {
  const c = config;
  return table(
    ['Rule', 'Value'],
    [
      ['Full health', `${c.HEALTH_MAX} points (5 hearts)`],
      [
        'Health returns by itself',
        `1 point per ${c.REGEN_INTERVAL_MS / 1000} s, from ${c.REGEN_DELAY_MS / 1000} s after the last damage`,
      ],
      [
        'Fall',
        `${c.FALL_FREE_BLOCKS} blocks free, then ${c.FALL_DAMAGE_PER_BLOCK} point per block`,
      ],
      [
        'Under water',
        `${c.BREATH_MS / 1000} s of breath, then ${c.DROWN_DAMAGE} points per ${c.DROWN_INTERVAL_MS / 1000} s`,
      ],
      ['Eating one piece', `${c.EAT_MS / 1000} s of holding the button`],
      [
        'Walk / sprint / swim',
        `${c.WALK_SPEED} / ${c.SPRINT_SPEED} / ${c.SWIM_SPEED} blocks per s`,
      ],
      ['Reach for blocks and chests', `${c.REACH} blocks`],
      ['Station works within', `${c.STATION_REACH} blocks`],
      ['Inventory', `${c.INVENTORY_SLOTS} slots, ${c.HOTBAR_SLOTS} of them the bar`],
      ['Chest', `${c.CHEST_SLOTS} slots`],
      ['Smelting', `${c.SMELT_MS / 1000} s per craft`],
      ['Held torch', `light ${heldLightLevel(Block.TORCH)}`],
      ['No natural enemy camp within', `${c.SAFE_RADIUS} blocks of the start`],
      ['Tier 2 camps from', `${c.SAFE_RADIUS + c.RING_WIDTH} blocks of the start`],
      ['Creatures of a camp appear within', `${c.CAMP_WAKE_RADIUS} blocks`],
    ],
  );
}

function levelsTable(): string {
  const finds = [...FIRST_FIND_XP].map(([id, xp]) => `first ${label(id)} ${xp}`).join(', ');
  return (
    table(['Level', ...LEVELS.map((_, i) => String(i + 1))], [['XP needed in total', ...LEVELS]]) +
    `\n\nXP besides tasks: ${finds}, first craft of each recipe ${FIRST_CRAFT_XP}.`
  );
}

function limitsTable(): string {
  const c = config;
  return table(
    ['Story element', 'At most'],
    [
      [
        'Template (building)',
        `${c.TEMPLATE_MAX_X} × ${c.TEMPLATE_MAX_Y} high × ${c.TEMPLATE_MAX_Z}`,
      ],
      [
        'Block kinds / markers in one template',
        `${c.TEMPLATE_PALETTE_MAX} / ${c.TEMPLATE_MARKERS_MAX}`,
      ],
      ['Placed templates', c.STORY_PLACEMENTS_MAX],
      ['Areas', c.STORY_AREAS_MAX],
      ['Triggers', c.STORY_TRIGGERS_MAX],
      ['Notice of a trigger', `${c.STORY_SAY_MAX} characters`],
      ['Signs', c.STORY_SIGNS_MAX],
      [
        'Text of one sign page',
        `${c.SIGN_LINES_MAX} lines of ${c.SIGN_LINE_CHARS}, ${c.SIGN_TEXT_MAX} characters`,
      ],
      ['Pages of one sign (one shows)', c.SIGN_TEXTS_MAX],
      ['Story chests', c.STORY_CHESTS_MAX],
      ['Story camps', c.STORY_CAMPS_MAX],
      ['Map marks', c.STORY_MARKS_MAX],
      ['Chapter introduction, ending', `${c.GUIDE_LONG_MAX} characters`],
      ['Task description', `${c.GUIDE_ABOUT_MAX} characters`],
      ['Task hints', `3, each ${c.GUIDE_HINT_MAX} characters`],
      ['Ghost cubes of a building site', `${c.GHOST_MAX}, seen within ${c.GHOST_RANGE} blocks`],
      ['Protection around a closed wall', `${c.STORY_MARGIN} blocks, up to the sky`],
    ],
  );
}

/** Every generated block by name. `fights` plays thousands of duels (about a minute). */
export const DESIGN_TABLES: Readonly<Record<string, () => string>> = {
  body: bodyTable,
  blocks: blocksTable,
  'fixed-blocks': fixedBlocksTable,
  ores: oresTable,
  recipes: recipesTable,
  weapons: weaponsTable,
  food: foodTable,
  animals: animalsTable,
  enemies: enemiesTable,
  fights: fightsTable,
  loot: lootTable,
  levels: levelsTable,
  limits: limitsTable,
};

const MARKED = /<!-- table:([a-z-]+) -->\n[\s\S]*?<!-- \/table -->/g;

/** The names of the marked blocks in a document, in order. */
export function markedTables(doc: string): string[] {
  return [...doc.matchAll(MARKED)].map((m) => m[1]);
}

/** `doc` with every marked block written anew, except the names in `skip`. */
export function fillTables(doc: string, skip: readonly string[] = []): string {
  return doc.replace(MARKED, (whole, name: string) => {
    if (skip.includes(name)) return whole;
    const make = DESIGN_TABLES[name];
    if (!make) throw new Error(`unknown table "${name}"`);
    return `<!-- table:${name} -->\n\n${make()}\n\n<!-- /table -->`;
  });
}
