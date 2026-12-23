// Item attributes as short texts for the hotbar label and the info line (Phase 9 part E1).
import { MELEE_TOOL } from '../game/config';
import { getBlockDef } from '../world/blocks';
import { gatedBlocks } from './hardness';
import { type ToolDef, getItemDef, itemLabel } from './items';
import { type Shown, type Text, type TextFn, comma, raw, t } from '../text/text';

/** Joins names as "a", "a and b", "a, b and c"; `and` in the sentence's language. */
function joinNames(names: readonly string[], and: string): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`;
}

const FASTER: TextFn<[times: number]> = {
  en: (times) => `${times}× faster`,
  de: (times) => `${times}× schneller`,
};
const MINES: TextFn<[names: readonly Text[]]> = {
  en: (names) =>
    `Mines ${joinNames(
      names.map((n) => n.en.toLowerCase()),
      'and',
    )}`,
  // German nouns keep their capital letter.
  de: (names) =>
    `Baut ${joinNames(
      names.map((n) => n.de),
      'und',
    )} ab`,
};
const DAMAGE: TextFn<[points: number]> = {
  en: (points) => `Damage ${points}`,
  de: (points) => `Schaden ${points}`,
};
const REACH: TextFn<[blocks: number]> = {
  en: (blocks) => `Reach ${blocks}`,
  de: (blocks) => `Reichweite ${comma(blocks)}`,
};
const HEALS: TextFn<[points: number]> = {
  en: (points) => `Heals ${points}`,
  de: (points) => `Heilt ${points}`,
};

/**
 * What a tool's gating opens: the gated blocks of its class whose needed tier is the
 * highest one the tool reaches (a wooden pickaxe: stone and coal ore; stone and iron: iron
 * ore), so each tier names what it adds rather than repeating the tier below.
 */
function minesText(tool: ToolDef): Shown | null {
  const gated = gatedBlocks().filter(([, t]) => t.class === tool.class && t.tier <= tool.tier);
  if (gated.length === 0) return null;
  const top = Math.max(...gated.map(([, t]) => t.tier));
  const names = gated
    .filter(([, gate]) => gate.tier === top)
    .map(([block]) => getBlockDef(block).label);
  return t(MINES, names);
}

/**
 * The short facts of an item, from the item table only: a tool's speed, what it mines and
 * its damage; a weapon's damage and reach (Balance 1); a food's healing. None for any other item.
 */
export function itemFacts(item: number): Shown[] {
  const def = getItemDef(item);
  if (!def) return [];
  const facts: Shown[] = [];
  if (def.tool) {
    facts.push(t(FASTER, 2 ** def.tool.tier));
    const mines = minesText(def.tool);
    if (mines) facts.push(mines);
    facts.push(t(DAMAGE, MELEE_TOOL.damage));
  }
  if (def.weapon) facts.push(t(DAMAGE, def.weapon.damage), t(REACH, def.weapon.reach));
  if (def.food) facts.push(t(HEALS, def.food.heal));
  return facts;
}

/** The label and the facts joined with " · ": "Cooked meat · Heals 6", "Stone". */
export function itemLine(item: number): Shown {
  return raw([itemLabel(item), ...itemFacts(item)].join(' · '));
}
