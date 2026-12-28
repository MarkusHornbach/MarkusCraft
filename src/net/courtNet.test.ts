// Story 3, second half, B4: the Gate Court in a room: a guest alone before all three, its key opens the gate in both worlds, and a key carried out of the room goes home.
import { describe, expect, it } from 'vitest';
import { CREATURE_TICK_MS } from '../creatures/CreatureSim';
import { SpeciesId } from '../creatures/species';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { AFTER_THE_FIRST_HALF } from '../scenarios/registry';
import { campBeatenFlag } from '../story/flags';
import { GATE_COURT } from '../story/story3/half2/court';
import type { Story } from '../story/story';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { HALF2 } from '../story/story3/half2/values';
import { GATE_OPEN } from '../story/story3/half2/voicesTor';
import { WITH_HALL, digHall } from '../testing/hallCopy';
import { landMarker } from '../testing/landSite';
import { homeOf } from '../testing/openOld';
import { hostingBot } from '../testing/roomBot';
import { SWORD_PROGRESS, swordRecord } from '../testing/roadRun';
import { Block } from '../world/blocks';
import { playerKeyFromBytes } from './roomCode';

const at = (name: string) => landMarker(name, STORY_3_FULL).from;
const LOCK = at('court.lock');
const LEAF = at('court.leaf');
const [LX, LY, LZ] = LEAF;
/** In the way in, and before the gate. */
const WAY_IN = { x: 264.5, y: LY, z: -30.5, yaw: 0, pitch: 0 };
const BEFORE_GATE = { x: LX - 0.5, y: LY, z: LZ + 1.5, yaw: 0, pitch: 0 };

const keys = (slots: Parameters<typeof countItems>[0]): number => countItems(slots, Item.TOR_KEY);

/** The host at Lowfire, and a guest who took the key out of its chest. */
async function room(flags: readonly string[] = [], story: Story = STORY_3_FULL) {
  const key = playerKeyFromBytes([98]);
  const base = swordRecord();
  const [hx, hy, hz] = at('shore.start');
  const pose = { x: hx + 0.5, y: hy, z: hz + 0.5, yaw: 0, pitch: 0 };
  const { runner, rig } = await hostingBot(story, {
    hostCenter: [Math.floor(hx / 16), Math.floor(hz / 16)],
    hostRecord: base,
    progress: SWORD_PROGRESS,
    storyState: { flags: new Set([...AFTER_THE_FIRST_HALF, ...flags]), last: [] },
    guests: [{ key, name: 'Guest', record: base, pose, lastSeenMs: 0, moveMode: 'walk' }],
  });
  const { bot } = runner;
  bot.startCreatures();
  const guest = rig.guest({ key });
  expect(await rig.join(guest, 4000)).toBeNull();
  bot.clockMs = Math.max(bot.clockMs, rig.net.nowMs);
  const [x, y, z] = homeOf(STORY_3_FULL, Item.TOR_KEY);
  rig.world.generate(Math.floor(x / 16), Math.floor(z / 16));
  const inChest = (): number => keys(rig.world.stateFor(Block.CHEST, x, y, z)?.slots ?? []);
  expect(inChest()).toBe(1);
  guest.client.setPose({ x: x + 1.5, y, z: z + 0.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
  bot.pass(300);
  guest.client.submit({ kind: 'takeAll', x, y, z });
  bot.pass(300);
  expect([keys(guest.client.record.slots), inChest()]).toEqual([1, 0]);
  return { bot, rig, guest, inChest };
}

describe('the Gate Court in a room', () => {
  it.each([
    ['today', STORY_3_FULL],
    ['with the Hall under it', WITH_HALL],
  ])(
    'AC4.3: a guest alone there, the host at Lowfire: all three stand within five seconds, %s',
    async (_, story) => {
      const { bot, rig, guest } = await room([], story);
      if (story === WITH_HALL) {
        for (let cz = -4; cz <= -2; cz++)
          for (let cx = 18; cx <= 21; cx++) rig.world.generate(cx, cz);
        digHall(rig.world);
      }
      guest.client.setPose(WAY_IN, rig.net.nowMs, true);
      let most = 0;
      for (let ms = 0; ms < 5000; ms += CREATURE_TICK_MS) {
        bot.pass(CREATURE_TICK_MS);
        const { creatures: sim } = bot;
        const near = (sim?.creatures.slice(0, sim.count) ?? []).filter(
          (c) => c.species.id === SpeciesId.SNARLSTUMP && c.x > 262 && c.x < 284 && c.z < -20,
        );
        most = Math.max(most, near.length);
      }
      expect(most).toBe(HALF2.court.count);
    },
  );

  it('AC4.4: the guest unlocks: open in both worlds, the key gone for good', async () => {
    const { bot, rig, guest, inChest } = await room([campBeatenFlag(GATE_COURT)]);
    guest.client.setPose(BEFORE_GATE, rig.net.nowMs, true);
    bot.pass(300);
    guest.client.submit({ kind: 'use', x: LOCK[0], y: LOCK[1], z: LOCK[2] });
    bot.pass(300);
    expect(guest.answers.at(-1)?.result.ok).toBe(true);
    expect([rig.host.flags.has(GATE_OPEN), guest.client.flags.has(GATE_OPEN)]).toEqual([
      true,
      true,
    ]);
    for (const world of [rig.world, guest.world]) {
      world?.generate(Math.floor(LX / 16), Math.floor(LZ / 16));
      expect(world?.getBlock(...LEAF)).toBe(Block.AIR);
      expect(world?.getBlock(...LOCK)).toBe(Block.KEYHOLE);
    }
    expect(keys(guest.client.record.slots)).toBe(0);
    guest.client.leave();
    bot.pass(300);
    expect(inChest()).toBe(0);
    expect(rig.world.verifyLight()).toBe(0);
  });

  it('AC4.4: who leaves the room before that leaves the key in its chest', async () => {
    const { bot, rig, guest, inChest } = await room([campBeatenFlag(GATE_COURT)]);
    guest.client.setPose(BEFORE_GATE, rig.net.nowMs, true);
    bot.pass(300);
    guest.client.leave();
    bot.pass(300);
    expect(inChest()).toBe(1);
    for (const e of rig.host.guestEntries()) expect(keys(e.record.slots)).toBe(0);
    expect(rig.host.flags.has(GATE_OPEN)).toBe(false);
  });
});
