// The Lever House in the far yard (Story 3 H10): five levers on the five materials, the asking, the vault and its hole.
import { Item } from '../../items/items';
import { Block } from '../../world/blocks';
import type { StoryAppearing } from '../appearing';
import type { StoryChest } from '../chests';
import type { StoryArea } from '../layout';
import type { Condition } from '../conditions';
import type { StoryLever } from '../levers';
import type { Trigger } from '../triggers';
import type { MaterialId } from './farYard';
import { FEET_Y, type WorkCell, type WorksPlan } from './plan';

const FLOOR_Y = FEET_Y - 1;
const EYE = FEET_Y + 1;
/** The house: open to the yard in front, the vault behind its back wall. */
const HOUSE = { front: 63, back: 69, left: -4, right: 5, roof: FEET_Y + 4 };
/** The vault's room; behind it three blocks of wall, the last one the yard's. */
const VAULT = { from: 70, to: 72, side: 2, wall: 75 };
/** The back door to the path beside the vault, two by two. */
const BACK_DOOR = { ahead: 75, left: -8, right: -7 };

/** Where the levers stand, from left to right in the slate's order, on their materials. */
const LEVERS: readonly { id: MaterialId; ahead: number; foot: string; up: boolean }[] = [
  { id: 'wood', ahead: 68, foot: 'p', up: false },
  { id: 'clay', ahead: 67, foot: 'r', up: true },
  { id: 'stone', ahead: 66, foot: 's', up: false },
  { id: 'glass', ahead: 65, foot: 'G', up: true },
  { id: 'iron', ahead: 64, foot: 'i', up: true },
];
const LEVER_RIGHT = HOUSE.right - 1;

export const LEVER_SLATE: WorkCell = [HOUSE.back, EYE, 3];
/** Merrin's stone in the vault, and the small one over the chest. */
export const VAULT_STONE: WorkCell = [VAULT.to + 1, EYE, -VAULT.side];
export const VAULT_LABEL: WorkCell = [VAULT.to + 1, EYE, VAULT.side];
const VAULT_CHEST: WorkCell = [VAULT.to, FEET_Y, VAULT.side];

/** The levers told the truth and the asking lever was pulled: for good. */
export const VAULT_OPEN = 'vault.open';
/** Merrin's stone in the vault was read, or its hole looked through: the eighth stone of the ring may be broken. */
export const VAULT_READ = 'vault.read';

const EYE_AREA = 'vault-eye';

export function drawLeverHouse(k: WorksPlan): void {
  const { front, back, left, right, roof } = HOUSE;
  k.box([front, FLOOR_Y, left], [back, FLOOR_Y, right], 's');
  k.box([front, FEET_Y, left], [back, roof, right], 's');
  k.box([front, FEET_Y, left + 1], [back - 1, roof - 1, right - 1], '.');
  k.box([front, roof, left], [back - 1, roof, right], 'p');
  // Two posts carry the open front.
  for (const r of [left, right]) k.box([front, FEET_Y, r], [front, roof - 1, r], 'l');
  for (const { ahead, foot } of LEVERS)
    k.set([ahead, FEET_Y, LEVER_RIGHT], foot).set([ahead, EYE, LEVER_RIGHT], 'k');
  k.set([66, roof, 0], 'g').set([66, roof, 3], 'g');
  k.set(LEVER_SLATE, 'L');
  // The vault: old wardstone all round, as thick as the yard's wall is far.
  k.box([back, FLOOR_Y, left], [VAULT.wall - 1, roof, -left], 'W');
  k.box([back, FEET_Y, left + 1], [back, roof - 1, -left - 1], 'w');
  k.box([VAULT.wall, FLOOR_Y, left], [VAULT.wall, roof, -left], 'W');
  k.box([VAULT.from, FEET_Y, -VAULT.side], [VAULT.to, FEET_Y + 2, VAULT.side], '.');
  for (const r of [-1, 1]) k.set([VAULT.from + 1, FEET_Y + 3, r], 'g');
  k.box([back, FEET_Y, -1], [back, FEET_Y + 2, 1], 'i');
  k.set(LEVER_SLATE, 'L');
  k.set(VAULT_CHEST, 'C').set(VAULT_STONE, 'I').set(VAULT_LABEL, 'I');
  // The eye: one block wide, through all three blocks of the wall, at eye height.
  k.box([VAULT.to + 1, EYE, 0], [VAULT.wall, EYE, 0], '.');
  const { ahead, left: l, right: r } = BACK_DOOR;
  k.box([ahead, FEET_Y, l], [ahead, FEET_Y + 1, r], 'p');
}

/** The markers, all in the yard's second template. */
export function markLeverHouse(k: WorksPlan): void {
  for (const { id, ahead } of LEVERS) k.mark(`lever-${id}`, [ahead, EYE, LEVER_RIGHT]);
  const { ahead, left, right } = BACK_DOOR;
  k.mark('levers', [HOUSE.front, FEET_Y, HOUSE.left + 1], [HOUSE.back - 1, FEET_Y + 2, 3])
    .mark('slate', LEVER_SLATE)
    .mark('vault-door', [HOUSE.back, FEET_Y, -1], [HOUSE.back, FEET_Y + 2, 1])
    .mark('vault', [VAULT.from, FEET_Y, -VAULT.side], [VAULT.to, FEET_Y + 2, VAULT.side])
    .mark('vault-stone', VAULT_STONE)
    .mark('vault-label', VAULT_LABEL)
    .mark('vault-chest', VAULT_CHEST)
    .mark('eye', [VAULT.to, FEET_Y, 0])
    .mark('hole', [VAULT.to + 1, EYE, 0], [VAULT.wall, EYE, 0])
    .mark('back-door', [ahead, FEET_Y, left], [ahead, FEET_Y + 1, right]);
}

const ASKED: Condition = { pulled: 'works.asking' };
/** Every lever as its work is: up for a warm one. */
export const LEVERS_RIGHT: Condition = {
  all: LEVERS.map(({ id, up }) => ({
    blockAt: `far.lever-${id}`,
    block: up ? Block.LEVER_UP : Block.LEVER_DOWN,
  })),
};

export const VAULT_LEVERS: readonly StoryLever[] = [
  ...LEVERS.map(({ id }) => ({ at: `far.lever-${id}` })),
  { at: 'works.asking', springs: true as const },
];

export const VAULT_TRIGGERS: readonly Trigger[] = [
  {
    id: 'vault-open',
    when: { all: [LEVERS_RIGHT, ASKED] },
    set: [VAULT_OPEN],
    once: true,
    say: {
      en: 'The vault opens. A door opens in the back wall of the Works, too.',
      de: 'Das Gewölbe geht auf. Und hinten in der Mauer des Alten Werks öffnet sich noch eine Tür.',
    },
  },
  // It only speaks: once for each pull.
  {
    id: 'vault-silent',
    when: { all: [{ not: LEVERS_RIGHT }, { not: { flag: VAULT_OPEN } }, ASKED] },
    say: {
      en: 'The vault does not answer. The levers do not tell the truth yet.',
      de: 'Das Gewölbe antwortet nicht. Noch sagen die Hebel nicht die Wahrheit.',
    },
  },
  // H12: who reads no stone stands at the hole all the same, and must not be stuck at the ring.
  {
    id: 'vault-eye',
    when: { all: [{ flag: VAULT_OPEN }, { inArea: EYE_AREA }] },
    set: [VAULT_READ],
    once: true,
    say: {
      en: 'Somebody cut this hole to look through it. Count what you see.',
      de: 'Dieses Loch hat jemand zum Durchschauen gemacht. Zähl, was du siehst.',
    },
  },
];

/** The cell before the hole in the vault's back wall. */
export const VAULT_AREAS: readonly StoryArea[] = [{ id: EYE_AREA, boxes: [{ marker: 'far.eye' }] }];

export const VAULT_APPEARING: readonly StoryAppearing[] = ['vault-door', 'back-door'].map((id) => ({
  id,
  at: `far.${id}`,
  block: Block.AIR,
  when: { flag: VAULT_OPEN },
}));

export const VAULT_CHESTS: readonly StoryChest[] = [
  { id: 'vault', at: 'far.vault-chest', items: [{ item: Item.SALVE_MOSS, count: 2 }] },
];
