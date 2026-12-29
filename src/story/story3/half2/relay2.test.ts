// Story 3, second half, B8: what the fresh players stumbled over stays mended (docs/story-3-b8-report.md, "The findings").
import { describe, expect, it } from 'vitest';
import { SIM_HZ } from '../../../game/config';
import { duskDoorRig } from '../../../testing/duskDoorSite';
import { builtHall } from '../../../testing/hallSite';
import { COURT_FLAGS } from '../../../testing/courtRun';
import type { Cell } from '../../../testing/landSite';
import { pageOf } from '../../../testing/valleySite';
import { mapContext } from '../../../testing/mapContext';
import { Block, isSolid } from '../../../world/blocks';
import { evalCondition } from '../../conditions';
import { signText } from '../../signs';
import { SIDE_STAIR } from './hall';
import { FEET } from './hallPlan';
import { STORY_3_FULL } from './full';
import { TASK_2 } from './book';
import { CHOSEN, CROWN_NOTICES, END_EVENTS, END_OPEN, END_SEALED } from './voicesEnd';
import { BOWL_BELOW, HALL_CROSSED, HALL_EVENTS, SHORT_WAY } from './voicesHall';
import { GATE_EVENTS, GATE_OPEN } from './voicesTor';

const built = builtHall();
const { world } = built;
const cell = (name: string): Cell => built.marker(name).from;

/** What somebody with these flags is told who stands first at one place, then at the next. */
function told(flags: readonly string[], ...places: readonly string[]): readonly string[] {
  const r = duskDoorRig({ built: builtHall(), flags, at: 'court.slate' });
  for (const place of places) {
    const [x, y, z] = r.cell(place);
    Object.assign(r.rig.pose, { x: x + 0.5, y, z: z + 0.5 });
    r.steps(SIM_HZ);
  }
  return r.rig.said;
}

describe('the bowl under the gate: both of a pair ran past it', () => {
  it('is told at the head of the stair, once, and not to somebody who comes back', () => {
    const walk = ['court.slate', 'fire-room.top', 'fire-room.fire', 'fire-room.top'] as const;
    const said = told([GATE_OPEN], ...walk);
    expect(said.filter((s) => s === BOWL_BELOW.en)).toHaveLength(1);
    expect(told([GATE_OPEN, HALL_CROSSED], ...walk)).not.toContain(BOWL_BELOW.en);
  });
});

describe('the four doorways of the middle room: a player went back by one of them', () => {
  it('beside each a plate says where it leads', () => {
    for (const part of [1, 2] as const)
      for (const row of ['middle', 'aisle'] as const) {
        const way = built.marker(`hall-rest.way-${part}-${row}`);
        const plate = cell(`hall-rest.plate-${part}-${row}`);
        expect([plate[0], plate[1]]).toEqual([way.from[0], FEET + 1]);
        expect([way.from[2] - 1, way.to[2] + 1]).toContain(plate[2]);
        expect(world.getBlock(...plate)).toBe(Block.INSCRIBED_STONE);
        // It is read from the room.
        expect(isSolid(world.getBlock(plate[0] + 1, plate[1], plate[2]))).toBe(false);
        expect(pageOf(`hall-rest.plate-${part}-${row}`, []).lines.en.join(' ')).toBe(
          part === 1 ? 'Back to the Tor Gate.' : 'On to the Dusk Door.',
        );
      }
  });
});

describe('the side stair: a pair never saw its lever and walked the first half after every death', () => {
  it('the first step into the middle room tells of the lever, once, and not where the stair is open', () => {
    const walk = ['hall-rest.way-1-middle', 'hall-1.start', 'hall-rest.way-1-aisle'] as const;
    const says = (flags: readonly string[]) =>
      told([GATE_OPEN, ...flags], ...walk).filter((s) => s === SHORT_WAY.lever.en);
    expect(says([])).toHaveLength(1);
    expect(says([SIDE_STAIR])).toEqual([]);
    // It stands where the words say: beyond every doorway, in the south.
    const lever = cell('hall-rest.lever');
    expect(lever[2]).toBeGreaterThan(built.marker('hall-rest.way-1-aisle').to[2]);
  });

  it('pulled it says what opens, and a plate at the other end names the way from the start', () => {
    const r = duskDoorRig({ built: builtHall(), flags: [GATE_OPEN], at: 'hall-rest.words' });
    r.goTo('hall-rest.lever', 0, -1);
    const [x, y, z] = r.cell('hall-rest.lever');
    r.rig.pose.y = y - 1;
    r.steps(SIM_HZ);
    expect(r.rig.submit({ kind: 'pull', x, y, z })).toBe('ok');
    r.steps(SIM_HZ);
    expect(r.rig.said).toContain(SHORT_WAY.opens.en);
    const plate = cell('fire-room.stair-plate');
    const door = built.marker('fire-room.stair-door');
    expect([plate[0] - door.to[0], plate[2] - door.to[2]]).toEqual([1, 0]);
    expect(pageOf('fire-room.stair-plate', []).lines.en.join(' ')).toContain('To the middle room');
  });
});

describe('an unlit cup: nobody knew one', () => {
  it('the task says what it looks like, and it does look so', () => {
    const task = STORY_3_FULL.book.tasks.find((t) => t.id === TASK_2.hall);
    expect(task?.about?.en).toContain('a dark ring in the floor, between two pale pillars');
    const [x, y, z] = cell('hall-1.cup-middle-1');
    expect(world.getBlock(x, y - 1, z)).toBe(Block.KEEPERS_LAMP);
    const pillars = [-3, -2, -1, 1, 2, 3].filter(
      (d) => world.getBlock(x, y, z + d) === Block.WARDSTONE_BRICKS,
    );
    expect(pillars).toHaveLength(2);
  });
});

describe('words that came too late', () => {
  const newest = (flags: readonly string[]) => pageOf('hall-2.door-slate', flags).newest?.en;
  it('at the end of the Hall the newest word is no longer "go home"', () => {
    expect(newest([...COURT_FLAGS, GATE_OPEN])).toEqual(GATE_EVENTS[0].lines.en);
    expect(newest([...COURT_FLAGS, GATE_OPEN, HALL_CROSSED])).toEqual(HALL_EVENTS[0].lines.en);
    expect(newest([GATE_OPEN, HALL_CROSSED, CHOSEN, END_SEALED])?.join(' ')).toContain('You chose');
  });

  it('the slate of the court knows that they are beaten', () => {
    const sign = STORY_3_FULL.signs?.find((x) => x.id === 'court-slate') ?? expect.fail('no slate');
    const page = (flags: readonly string[]) => {
      const ctx = mapContext({ flags: new Set(flags), gen: 5 });
      return signText(sign, (rule) => evalCondition(rule, ctx)).lines.en.join(' ');
    };
    expect(page([])).toContain('You have the key');
    for (const flag of [GATE_OPEN, 'camp.gate-court.beaten'])
      expect(page([flag])).toMatch(/^The stones before my gate are quiet/);
  });
});

describe('the slate at the right lever', () => {
  it('after the choice it says its last word and no longer what is not so', () => {
    const sign = STORY_3_FULL.signs?.find((x) => x.id === 'bar-slate-right');
    const page = (...flags: readonly string[]) =>
      signText(sign ?? expect.fail('no slate'), (rule) =>
        evalCondition(rule, mapContext({ flags: new Set(flags), gen: 5 })),
      ).lines;
    expect(page().en.join(' ')).toContain('The right lever lifts the bars');
    for (const [i, end] of [END_OPEN, END_SEALED].entries())
      expect(page(CHOSEN, end)).toBe(END_EVENTS[i].lines);
  });
});

describe('the way out to the crown: both players of the endings groped up the stair and searched the way down', () => {
  it('at every turn a lamp burns straight ahead, at the height of the eyes', () => {
    const shaft = built.marker('crown-foot.shaft').from;
    const [x0, y0, z0] = shaft;
    const [, , , x1, , z1] = [...shaft, ...built.marker('crown-foot.shaft').to];
    const top = cell('crown-stair.landing')[1];
    const walls: readonly ((y: number) => Cell)[] = [
      (y) => [x1 + 1, y, z0],
      (y) => [x1, y, z1 + 1],
      (y) => [x0 - 1, y, z1],
      (y) => [x0, y, z0 - 1],
    ];
    let turns = 0;
    for (let feet = y0 + 3; feet <= top; feet += 3) {
      const lamp = walls[turns++ % 4](feet + 1);
      expect(world.getBlock(...lamp), lamp.join()).toBe(Block.KEEPERS_LAMP_LIT);
    }
    expect(turns).toBe(15);
  });

  it.each([
    ['open', END_OPEN],
    ['sealed', END_SEALED],
  ] as const)('outside one is told once where it goes down: %s', (end, flag) => {
    const other = end === 'open' ? 'sealed' : 'open';
    const said = told(
      [GATE_OPEN, HALL_CROSSED, CHOSEN, flag],
      'crown-stair.landing',
      'tor-crown.before-door',
      'crown-stair.landing',
      'tor-crown.before-door',
    );
    expect(said.filter((s) => s === CROWN_NOTICES[end].en)).toHaveLength(1);
    expect(said).not.toContain(CROWN_NOTICES[other].en);
  });

  it('before the choice the crown says nothing', () => {
    const all: string[] = Object.values(CROWN_NOTICES).map((n) => n.en);
    expect(told([GATE_OPEN], 'tor-crown.before-door').filter((s) => all.includes(s))).toEqual([]);
  });
});
