// Story 3 H10: the five works as one sees them, the five levers, the asking lever, the vault that opens for good.
import { describe, expect, it } from 'vitest';
import { PLAYER_EYE_HEIGHT } from '../../game/config';
import { farRig, farWorld } from '../../testing/farSite';
import { type Cell, blockedAt, landMarker, landReader } from '../../testing/landSite';
import { Block } from '../../world/blocks';
import { FIVE_WORKS, type KeepersWork, OVEN_WORDS, fireOf } from './farYard';
import { VAULT_OPEN } from './leverHouse';
import { FEET_Y, type WorkCell, workCellAt } from './plan';
import { STORY_3 } from './story3';
import { HALF1_NEWEST } from './voicesHalf1';
import { evalCondition } from '../conditions';

const read = landReader(farWorld());
const WARM = new Set(['clay', 'glass', 'iron']);
const middle = (c: readonly number[]) => [c[0] + 0.5, c[1] + 0.5, c[2] + 0.5] as const;
const eyeAt = ([a, , r]: WorkCell) => {
  const [x, , z] = workCellAt([a, FEET_Y, r]);
  return [x + 0.5, FEET_Y + PLAYER_EYE_HEIGHT, z + 0.5] as const;
};

/** Standing places before (or behind) a work: 4 to 7 steps from its middle, a step to each side. */
function places(w: KeepersWork, side: 1 | -1): WorkCell[] {
  const [oa, or] = [w.front[0] * side, w.front[1] * side];
  const out: WorkCell[] = [];
  for (let along = 4; along <= 7; along++)
    for (let across = -1; across <= 1; across++) {
      const at: WorkCell = [
        w.centre[0] + oa * along - or * across,
        FEET_Y,
        w.centre[1] + or * along + oa * across,
      ];
      const [x, y, z] = workCellAt(at);
      if (read(x, y, z) === Block.AIR && read(x, y + 1, z) === Block.AIR) out.push(at);
    }
  return out;
}

/** Whether the fire behind the mouth is seen from a place. */
const sees = (w: KeepersWork, at: WorkCell): boolean => {
  const fire = workCellAt(fireOf(w).fire);
  return read(...fire) === Block.EMBERGLASS && !blockedAt(read, eyeAt(at), middle(fire), 0.75);
};

describe('the five works (AC10.1)', () => {
  it('from the front the glow of kiln and forge is seen, sawpit and mason are cold, the oven shows rubble', () => {
    for (const w of FIVE_WORKS) {
      const front = places(w, 1);
      if (w.id !== 'glass') expect(front.length, w.id).toBeGreaterThan(5);
      const glow = front.filter((at) => sees(w, at)).length;
      if (w.id === 'clay' || w.id === 'iron') expect(glow, w.id).toBeGreaterThan(5);
      else expect(glow, w.id).toBe(0);
      expect(w.warm, w.id).toBe(WARM.has(w.id));
      // A mouth at eye height, open, whether there is a fire behind it or not.
      const { mouth, fire } = fireOf(w);
      expect(mouth[1]).toBe(Math.floor(FEET_Y + PLAYER_EYE_HEIGHT));
      expect(read(...workCellAt(mouth))).toBe(Block.AIR);
      expect(read(...workCellAt(fire))).toBe(w.warm ? Block.EMBERGLASS : Block.STONE);
    }
  });

  it("the oven's fire is seen from behind only", () => {
    const oven = FIVE_WORKS.find((w) => w.id === 'glass') ?? expect.fail('no oven');
    expect(places(oven, -1).filter((at) => sees(oven, at)).length).toBeGreaterThan(5);
    // From nowhere on its front side, however far off: at the walls and from the house's levers too.
    for (let a = 52; a <= 74; a++)
      for (let r = oven.centre[1] + 3; r <= 6; r++) expect(sees(oven, [a, FEET_Y, r])).toBe(false);
    // Merrin's stone beside the rubble says why.
    expect(read(...workCellAt(OVEN_WORDS))).toBe(Block.INSCRIBED_STONE);
  });

  it('kiln and forge glow in the bunkhouse window', () => {
    for (const id of ['clay', 'iron']) {
      const w = FIVE_WORKS.find((e) => e.id === id) ?? expect.fail(id);
      const [fx, fy, fz] = workCellAt(fireOf(w).fire);
      // Seen from the side: a part of the fire's face, not its middle.
      const face = [0.3, 0.5, 0.7, 0.9].map((d) => [fx + d, fy + 0.5, fz + 1.05] as const);
      let seen = false;
      for (const a of [55.5, 56, 56.5, 57, 57.5, 58, 58.5])
        for (const r of [9.5, 10.5, 11.5, 12.5]) {
          const [x, , z] = workCellAt([0, 0, 0]);
          const eye = [x + a + 0.5, FEET_Y + PLAYER_EYE_HEIGHT, z + r] as const;
          const clear = (px: number, py: number, pz: number): number => {
            const b = read(px, py, pz);
            return b === Block.GLASS ? Block.AIR : b;
          };
          seen ||= face.some((to) => !blockedAt(clear, eye, to, 0));
        }
      expect(seen, id).toBe(true);
    }
  });

  it('each lever stands on the block its work is built of', () => {
    for (const { id, block, centre } of FIVE_WORKS) {
      const [x, y, z] = landMarker(`far.lever-${id}`).from;
      expect(read(x, y, z)).toBe(Block.LEVER_DOWN);
      expect(read(x, y - 1, z), id).toBe(block);
      let own = 0;
      for (let a = -2; a <= 2; a++)
        for (let r = -2; r <= 2; r++)
          for (let up = 0; up <= 3; up++)
            if (read(...workCellAt([centre[0] + a, FEET_Y + up, centre[1] + r])) === block) own++;
      expect(own, id).toBeGreaterThan(15);
    }
  });
});

describe('the levers and the vault (AC10.1)', () => {
  it('of all 32 settings exactly one opens the vault; every other is told so at each pull', () => {
    const opened: string[][] = [];
    const rig = farRig();
    // The right one last: it opens for good.
    const all = Array.from({ length: 32 }, (_, n) => FIVE_WORKS.filter((_w, i) => (n >> i) & 1));
    const ids = all.map((set) => set.map((w) => w.id));
    const right = (set: readonly string[]): boolean =>
      set.length === WARM.size && set.every((id) => WARM.has(id));
    ids.sort((a, b) => Number(right(a)) - Number(right(b)));
    for (const set of ids) {
      rig.said.length = 0;
      rig.ask((id) => set.some((s) => s === id));
      if (rig.has(VAULT_OPEN)) opened.push([...set]);
      expect(rig.said, set.join(' ')).toEqual([
        right(set)
          ? 'The vault opens. A door opens in the back wall of the Works, too.'
          : 'The vault does not answer. The levers do not tell the truth yet.',
      ]);
      const door = landMarker('far.vault-door').from;
      const back = landMarker('far.back-door').from;
      expect(rig.world.getBlock(...door) === Block.AIR).toBe(rig.has(VAULT_OPEN));
      expect(rig.world.getBlock(...back) === Block.AIR).toBe(rig.has(VAULT_OPEN));
    }
    expect(opened.map((set) => [...set].sort())).toEqual([['clay', 'glass', 'iron']]);
    // For good: the levers may lie now, and nobody says anything.
    rig.said.length = 0;
    rig.ask(() => false);
    expect(rig.said).toEqual([]);
    for (const m of ['far.vault-door', 'far.back-door']) {
      const { from, to } = landMarker(m);
      for (let x = from[0]; x <= to[0]; x++)
        for (let y = from[1]; y <= to[1]; y++)
          for (let z = from[2]; z <= to[2]; z++)
            expect(rig.world.getBlock(x, y, z)).toBe(Block.AIR);
    }
  });

  it('the asking lever is at least 40 steps there and back from the levers', () => {
    const [ax, , az] = landMarker('works.asking').from;
    for (const { id } of FIVE_WORKS) {
      const [x, , z] = landMarker(`far.lever-${id}`).from;
      expect(2 * Math.hypot(ax - x, az - z), id).toBeGreaterThan(45);
    }
  });

  it('the chest holds two salve moss; the slates know of the open vault, then of the key', () => {
    const chest = STORY_3.chests?.find((c) => c.id === 'vault');
    expect(chest?.items).toHaveLength(1);
    expect(chest?.items[0].count).toBe(2);
    const newest = (flags: string[]): string => {
      const rig = farRig({ flags: ['bowl.fed', 'brow.seen', 'home.stage-1', ...flags] });
      const ctx = rig.session.conditionContext?.() ?? expect.fail('no context');
      const v = HALF1_NEWEST.find((e) => e.if === undefined || evalCondition(e.if, ctx));
      return v?.lines.en.join(' ') ?? '';
    };
    const before = ['yard.open', 'cleft.crossed', 'home.stage-2', 'home.slept-keeper'];
    expect(newest(before)).toContain('Deep in the wood');
    expect(newest([...before, VAULT_OPEN])).toContain('She moved it. Merrin, the last keeper.');
    expect(newest([...before, VAULT_OPEN, 'key.found'])).toContain('You carry a key of mine.');
    const slate = STORY_3.signs?.find((s) => s.id === 'lever-slate');
    expect(slate?.texts[0].lines.en.join(' ')).toBe('I cannot help you look. I am sorry.');
  });

  it('nothing of the yard can be broken, and nothing set into it', () => {
    const { session } = farRig();
    const cells: Cell[] = [];
    const all = landMarker('far.all');
    for (let x = all.from[0]; x <= all.to[0]; x += 2)
      for (let z = all.from[2]; z <= all.to[2]; z += 3)
        for (let y = all.from[1]; y <= all.to[1] + 9; y += 3) cells.push([x, y, z]);
    expect(cells.filter((c) => !session.protectedAt(...c))).toEqual([]);
  });
});
