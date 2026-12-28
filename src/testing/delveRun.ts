// Test helper (Story 3, second half, B1): somebody walks from the wheel tower down to the gallery's mouth and back, alone or as two.
import { StoryBot } from '../bot/story';
import { type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { playerKeyFromBytes } from '../net/roomCode';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { type Cell, landMarker } from './landSite';
import { hostingBot } from './roomBot';

/** Longer than a message needs in the test's network. */
const ARRIVES_MS = 100;

const at = (name: string): Cell => landMarker(name, STORY_3_FULL).from;
const same = (a: Cell, b: readonly number[]): boolean => String(a) === String(b);

/** Two dozen stones in the first slot: more than the gap needs. */
export function withStones(): PlayerRecord {
  const record = createPlayerRecord('gathering');
  return {
    ...record,
    selectedSlot: 0,
    slots: record.slots.map((_, i) => (i === 0 ? { item: Block.STONE, count: 24 } : null)),
  };
}

/** The cells of a bridge over the gap, from the near side on. */
export function bridgeCells(): Cell[] {
  const { from, to } = landMarker('shaft.gap', STORY_3_FULL);
  const [x] = at('shaft.near');
  return Array.from({ length: to[2] - from[2] + 1 }, (_, i) => [x, to[1], to[2] - i]);
}

/** A walker with its feet somewhere round the tower: the seed says where. */
export class DelveWalker extends StoryBot {
  lowest = Infinity;

  startNear(seed: number): Cell {
    const { bot } = this;
    const rng = mulberry32(seed * 7919);
    const [x, , z] = at('delve.slate');
    for (;;) {
      const turn = rng() * Math.PI;
      const far = 8 + rng() * 16;
      const [cx, cz] = [
        Math.floor(x + Math.cos(turn) * far),
        Math.floor(z + 4 + Math.sin(turn) * far),
      ];
      bot.loadAround(cx, cz);
      const [, y] = bot.topOf(cx, cz);
      bot.pose = { x: cx + 0.5, y, z: cz + 0.5 };
      bot.pass(0);
      this.note();
      // On the grass, not in a crown.
      if (bot.block([cx, y - 1, cz]) === Block.GRASS) return [cx, y, cz];
    }
  }

  private note(): void {
    this.lowest = Math.min(this.lowest, this.bot.session.record.health);
  }

  go(to: Cell): void {
    const { bot } = this;
    if (!bot.walkOn((x, y, z) => same(to, [x, y, z])))
      bot.fail(`no way from ${bot.cell.join()} to ${to.join()}`);
    this.note();
  }

  read(id: string): void {
    const sign = this.story.signs?.find((s) => s.id === id);
    if (!sign) throw new Error(`no sign ${id}`);
    this.walkAndRead(sign);
    this.note();
  }

  /** Slate, stair, foot, gap (the other lays every second stone), mouth, and back to the start. */
  goDown(start?: Cell, lay: (cell: Cell) => void = (cell) => this.lay(cell)): void {
    const { bot } = this;
    this.read('delve-slate');
    this.read('delve-stone');
    this.go(at('shaft.foot'));
    this.go(at('shaft.near'));
    for (const cell of bridgeCells()) {
      lay(cell);
      this.go([cell[0], cell[1] + 1, cell[2]]);
    }
    this.go(at('shaft.far'));
    this.read('gallery-stone');
    if (start) this.go(start);
    bot.pass(0);
  }

  lay([x, y, z]: Cell): void {
    this.bot.placeAt([x, y, z], Block.STONE);
  }
}

/** One player from the seed's beginning. */
export function walkDelve(seed: number) {
  const walker = new DelveWalker(STORY_3_FULL);
  const { bot } = walker;
  bot.session.replaceRecord(withStones());
  const full = bot.session.record.health;
  const start = walker.startNear(seed);
  walker.goDown(start);
  return { bot, full, lowest: walker.lowest };
}

/** Two in a room: the host goes ahead, the guest comes up, lays every second stone and reads at the mouth too. */
export async function walkDelvePair(seed: number) {
  const key = playerKeyFromBytes([99]);
  const [sx, sy, sz] = landMarker('delve.firm', STORY_3_FULL).from;
  const pose = { x: sx + 0.5, y: sy, z: sz + 0.5, yaw: 0, pitch: 0 };
  const known = { key, name: 'Guest', record: withStones(), pose, lastSeenMs: 0 };
  const { runner, rig } = await hostingBot(
    STORY_3_FULL,
    {
      hostCenter: [Math.floor(sx / 16), Math.floor(sz / 16)],
      hostRecord: withStones(),
      guests: [{ ...known, moveMode: 'walk' }],
      netSeed: seed,
    },
    (story, room) => new DelveWalker(story, room),
  );
  const { bot } = runner;
  const start = runner.startNear(seed);
  const guest = rig.guest({ key });
  const refused = await rig.join(guest, 4000);
  if (refused) throw new Error(`the guest did not come in: ${refused}`);
  bot.clockMs = Math.max(bot.clockMs, rig.net.nowMs);
  const { client } = guest;
  /** The guest stands where the host is now, and what it does there arrives. */
  const beside = (act: () => void): void => {
    client.setPose({ ...bot.pose, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
    bot.pass(ARRIVES_MS);
    act();
    bot.pass(ARRIVES_MS);
  };
  let turn = 0;
  runner.goDown(undefined, (cell) => {
    if (turn++ % 2 === 0) return runner.lay(cell);
    const [x, y, z] = cell;
    beside(() => client.submit({ kind: 'place', x, y, z, slot: 0 }));
  });
  const [x, y, z] = at('shaft.words');
  beside(() => client.submit({ kind: 'read', x, y, z }));
  runner.go(start);
  beside(() => {});
  return { bot, rig, guest };
}
