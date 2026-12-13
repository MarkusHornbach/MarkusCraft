// Item attributes as short texts for the hotbar label and the info line (Phase 9 part E1).
import { MELEE_TOOL } from '../game/config';
import { getBlockDef } from '../world/blocks';
import { gatedBlocks } from './hardness';
import { type ToolDef, getItemDef, itemLabel } from './items';

/** Joins names as "a", "a and b", "a, b and c". */
function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * What a tool's gating opens: the gated blocks of its class whose needed tier is the
 * highest one the tool reaches (a wooden pickaxe: stone and coal ore; stone and iron: iron
 * ore), so each tier names what it adds rather than repeating the tier below.
 */
function minesText(tool: ToolDef): string | null {
  const gated = gatedBlocks().filter(([, t]) => t.class === tool.class && t.tier <= tool.tier);
  if (gated.length === 0) return null;
  const top = Math.max(...gated.map(([, t]) => t.tier));
  const names = gated
    .filter(([, t]) => t.tier === top)
    .map(([block]) => getBlockDef(block).label.toLowerCase());
  return `Mines ${joinNames(names)}`;
}

/**
 * The short facts of an item, from the item table only: a tool's speed, what it mines and
 * its damage; a weapon's damage and reach (Balance 1); a food's healing. None for any other item.
 */
export function itemFacts(item: number): string[] {
  const def = getItemDef(item);
  if (!def) return [];
  const facts: string[] = [];
  if (def.tool) {
    facts.push(`${2 ** def.tool.tier}× faster`);
    const mines = minesText(def.tool);
    if (mines) facts.push(mines);
    facts.push(`Damage ${MELEE_TOOL.damage}`);
  }
  if (def.weapon) facts.push(`Damage ${def.weapon.damage}`, `Reach ${def.weapon.reach}`);
  if (def.food) facts.push(`Heals ${def.food.heal}`);
  return facts;
}

/** The label and the facts joined with " · ": "Cooked meat · Heals 6", "Stone". */
export function itemLine(item: number): string {
  return [itemLabel(item), ...itemFacts(item)].join(' · ');
}
