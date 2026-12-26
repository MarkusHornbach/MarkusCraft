// Story 3 A2: the door that opens in the dark, played alone (kit-dusk): what lights it, who waits before it, saving.
import { describe, expect, it } from 'vitest';
import { SIM_HZ } from '../game/config';
import { playerIntersectsBlock } from '../player/physics';
import { DAY, NIGHT, duskCell, duskRig, duskWorld, lightHall } from '../testing/duskSite';
import { Block } from '../world/blocks';

type Rig = ReturnType<typeof duskRig>;
/** The half second the plan allows the door. */
const HALF = SIM_HZ / 2;
const OPENS = 'Stone moves. The door is open.';
const SHUTS = 'Stone moves. The door is shut again.';

const pullLever = (r: Rig): string => {
  const [x, y, z] = duskCell('lever');
  const was = { ...r.pose };
  r.goTo('cup-3');
  const result = r.submit({ kind: 'pull', x, y, z });
  Object.assign(r.pose, was);
  return result;
};
/** Sets or takes a block past the action layer, as another player far away would. */
const put = (r: Rig, name: string, block: number): void => {
  r.world.setBlock(...duskCell(name), block);
};
/** The slide shut, the stretch dark: nothing but the player is missing. */
const darkRig = (o: Parameters<typeof duskRig>[0] = {}): Rig => {
  const r = duskRig(o);
  pullLever(r);
  r.steps();
  return r;
};

describe('what lights the door (A2 AC2.1)', () => {
  // [case, time of day, slide shut, before the player comes, does it open]
  const cases: [string, number, boolean, (r: Rig) => void, boolean][] = [
    ['a torch in the last cup', NIGHT, true, (r) => put(r, 'cup-3', Block.TORCH), false],
    ['the slide open by day', DAY, false, () => {}, false],
    ['the slide open by night', NIGHT, false, () => {}, true],
    ['the slide shut by day', DAY, true, () => {}, true],
    ['a torch in the second cup', DAY, true, (r) => put(r, 'cup-2', Block.TORCH), true],
    ['a torch in the hand', DAY, true, (r) => expect(r.torches()).toBeGreaterThan(0), true],
    ['another torch in the room behind', DAY, true, (r) => put(r, 'room', Block.TORCH), true],
  ];
  it.each(cases)('%s', (_, time, shut, before, opens) => {
    const r = duskRig({ time });
    if (shut) expect(pullLever(r)).toBe('ok');
    before(r);
    r.goTo('light');
    r.steps(HALF);
    expect(r.open()).toBe(opens);
    // Open, it stays as the dark left it: nothing behind it shuts it again.
    r.steps(5 * SIM_HZ);
    expect(r.open()).toBe(opens);
    expect(r.said.filter((s) => s === OPENS)).toHaveLength(opens ? 1 : 0);
    expect(r.world.verifyLight()).toBe(0);
  });

  it('opens at the last evening light by itself, and shuts at sunrise', () => {
    const r = duskRig({ at: 'light' });
    r.steps(HALF);
    expect(r.open()).toBe(false);
    r.now.time = NIGHT;
    r.steps(1);
    expect(r.open()).toBe(true);
    r.now.time = DAY;
    r.steps(1);
    expect(r.open()).toBe(false);
  });
});

describe('who opens it, and when it shuts (A2 AC2.2)', () => {
  it('opens for somebody near, in the dark, and shuts behind nobody', () => {
    const r = darkRig();
    r.steps(SIM_HZ);
    expect(r.open()).toBe(false);
    r.goTo('stretch');
    r.steps(HALF);
    expect(r.open()).toBe(true);
    r.goTo('cup-3');
    r.steps(HALF);
    // It says nothing to people who are gone.
    expect([r.open(), r.said.includes(SHUTS)]).toEqual([false, false]);
  });

  it('shuts when the torch comes back', () => {
    const r = darkRig({ at: 'stretch' });
    r.steps(HALF);
    expect(r.open()).toBe(true);
    put(r, 'cup-3', Block.TORCH);
    r.steps(HALF);
    expect([r.open(), r.said.at(-1)]).toEqual([false, SHUTS]);
    put(r, 'cup-3', Block.AIR);
    r.steps(HALF);
    expect(r.open()).toBe(true);
    expect(r.world.verifyLight()).toBe(0);
  });

  it('waits while somebody stands in the doorway, at its edges too', () => {
    for (const dx of [0, -0.75, 0.75]) {
      const r = darkRig({ at: 'stretch' });
      r.steps(HALF);
      r.goTo('door', dx);
      put(r, 'cup-3', Block.TORCH);
      r.steps(3 * SIM_HZ);
      const [x, y, z] = duskCell('door');
      const free = [0, 1].every(
        (up) =>
          r.world.getBlock(x, y + up, z) === Block.AIR ||
          !playerIntersectsBlock(r.pose, x, y + up, z),
      );
      expect(free, String(dx)).toBe(true);
      r.goTo('light', -1);
      r.steps(HALF);
      expect(r.open(), String(dx)).toBe(dx > 0);
    }
  });

  it('once passed it is open for good, in the light and after a load', () => {
    const r = darkRig({ at: 'stretch' });
    r.steps(HALF);
    r.goTo('way');
    r.steps();
    put(r, 'cup-3', Block.TORCH);
    r.goTo('start');
    r.steps(SIM_HZ);
    expect([r.open(), r.said.includes(SHUTS)]).toEqual([true, false]);
    pullLever(r);
    r.steps(SIM_HZ);
    expect(r.open()).toBe(true);
    const again = duskRig({ world: duskWorld(r.world), flags: [...r.session.flags] });
    again.steps(SIM_HZ);
    expect(again.open()).toBe(true);
  });

  it('a player who lies dead before it holds nothing open', () => {
    const r = darkRig({ at: 'light' });
    r.steps(HALF);
    expect(r.open()).toBe(true);
    r.now.dead = true;
    r.steps(HALF);
    expect(r.open()).toBe(false);
    r.now.dead = false;
    r.steps(HALF);
    expect(r.open()).toBe(true);
  });
});

describe('what it does not know (A2 AC2.3)', () => {
  it('unlit chunks open nothing and shut nothing', () => {
    const lit = darkRig({ at: 'stretch' });
    lit.steps(HALF);
    const flags = [...lit.session.flags];
    expect(flags).toContain('door.open');
    const shut = flags.filter((f) => f !== 'door.open');

    const fresh = duskRig({ world: duskWorld(lit.world, false), flags: shut, at: 'light' });
    fresh.steps(SIM_HZ);
    expect(fresh.open()).toBe(false);
    lightHall(fresh.world);
    fresh.steps(HALF);
    expect(fresh.open()).toBe(true);

    const open = duskRig({ world: duskWorld(lit.world, false), flags, at: 'light' });
    open.steps(SIM_HZ);
    expect(open.open()).toBe(true);
  });

  it('an empty hall opens nothing, however long it is dark', () => {
    const r = darkRig({ time: NIGHT });
    r.steps(10 * SIM_HZ);
    expect(r.open()).toBe(false);
  });

  it('a world saved with the door open and loaded in the light shuts it', () => {
    const r = darkRig({ at: 'stretch' });
    r.steps(HALF);
    expect(r.open()).toBe(true);
    // The torch came back in the very step the world was saved in: the door had no step to shut.
    put(r, 'cup-3', Block.TORCH);
    const again = duskRig({
      world: duskWorld(r.world),
      flags: [...r.session.flags],
      record: r.session.record,
      at: 'light',
    });
    again.steps(HALF);
    expect(again.open()).toBe(false);
    expect(again.world.verifyLight()).toBe(0);
  });
});

describe('played by hand (A2)', () => {
  it('the last torch comes out with the hand, back into the bag, and goes back in', () => {
    const r = duskRig({ at: 'cup-3' });
    r.place('cup-3');
    pullLever(r);
    const [x, y, z] = duskCell('cup-3');
    r.submit({ kind: 'startBreak', x, y, z });
    r.now.ms += 2000;
    expect(r.submit({ kind: 'break', x, y, z })).toBe('ok');
    expect(r.torches()).toBe(9);
    // Twelve steps on, before the light can come back.
    r.goTo('light');
    r.steps(HALF);
    expect(r.open()).toBe(true);
    r.goTo('cup-3');
    expect(r.place('cup-3')).toBe('ok');
    r.steps();
    expect(r.open()).toBe(false);
  });
});
