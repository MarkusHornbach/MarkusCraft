// Test helper: the first dusk at home with the key (Story 3 H11): players who are caught by it, and what it costs them.
import { sessionStoryOf } from '../actions/storyRunner';
import { createPlayerRecord } from '../actions/playerRecord';
import { quantile } from '../combat/duel';
import { DAY_SECONDS, NIGHT_SECONDS } from '../game/config';
import { Item } from '../items/items';
import { deriveSeed, mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { LOWFIRE_GROUND } from './homeGround';
import type { HomeSite } from './homeGround';
import { torchCell } from './homeRun';
import { type Harm, homeStage, near } from './homeStage';
import type { Cell } from './homeSite';

export const EVENINGS = ['lights', 'looks', 'behind', 'comes', 'runs'] as const;
/**
 * `lights`: sets the ring of eight as soon as it has understood the notice; `looks`: walks round
 * its home without a light, as hint 1 says, and goes to the bowl at the first bite; `behind`: works
 * behind its house, reads no notice, runs to the bowl at the first bite; `comes`: comes home over the land,
 * striking back; `runs`: the same without a blow.
 */
export type Evening = (typeof EVENINGS)[number];

export interface DuskValues {
  /** Seconds from the notice to the first of them. */
  readonly noticeS: number;
  readonly awake: number;
}

export interface DuskResult extends Harm {
  /** The most health lost within two seconds. */
  burst: number;
}

const G = LOWFIRE_GROUND;
const [BX, BY, BZ] = G.bowl;
const LIMIT_MS = 180_000;
const FULL = 28;

/** One evening from the notice on; ends dead or safe at the bowl. The world is left as it was. */
export function runDusk(
  site: HomeSite,
  who: Evening,
  seed: number,
  index: number,
  values: DuskValues,
): DuskResult {
  const { world } = site;
  const rng = mulberry32(deriveSeed(seed, index + 1));
  const at = (dx: number, dz: number): Cell => torchCell(G, world, [dx, dz]);
  const notice = 0.5 - values.noticeS / (2 * DAY_SECONDS);
  /** Seconds after sunset the walk begins, for who does not wait for the notice. */
  const afterS = rng() * 60;
  const turn = rng() * 2 * Math.PI;
  const from: Cell =
    who === 'behind'
      ? at(Math.floor(rng() * 7) - 4, -13)
      : who === 'comes' || who === 'runs'
        ? at(26, Math.floor(rng() * 20) - 4)
        : at(2, 1);
  const slots = createPlayerRecord('gathering').slots.slice();
  slots[0] = { item: Item.STONE_SWORD, count: 1 };
  const set: Cell[] = [];
  let endMs = LIMIT_MS;
  const hits: { ms: number; lost: number }[] = [];
  const stage = homeStage({
    ...{ ground: G, site, slots, dark: { ...G.dark, count: values.awake } },
    time: who === 'lights' ? notice : 0.5 + afterS / (2 * NIGHT_SECONDS),
    fights: who !== 'runs',
    stand: [from[0] + 0.5, from[1], from[2] + 0.5],
    story: sessionStoryOf(G.story, G.flags),
    goesOn: (now) => {
      const { lost } = stage.harm;
      if (lost > (hits.at(-1)?.lost ?? 0)) hits.push({ ms: now, lost });
      return stage.harm.died === 0 && now < endMs;
    },
  });
  const { wait, go, harm } = stage;
  const bowl = near([BX, BY, BZ], 2);
  /** Runs to the bowl after the time it takes to understand a bite. */
  const flee = (): void => {
    wait(300 + rng() * 700);
    for (let i = 0; i < 5 && harm.died === 0 && !go(bowl); i++);
  };
  if (who === 'lights') {
    wait(4000 + rng() * 8000);
    const first = Math.floor(rng() * 8);
    for (let i = 0; i < 8 && harm.died === 0; i++) {
      const cell = torchCell(G, world, G.ring[(first + i) % 8]);
      const bites = harm.bites;
      if (go(near(cell, 3), { flees: true })) {
        wait(400);
        world.setBlock(...cell, Block.TORCH);
        set.push(cell);
      } else if (harm.bites > bites) {
        flee();
        wait(1000 + rng() * 2000);
      }
    }
    if (harm.died === 0) flee();
  } else {
    // By then they are about.
    wait(who === 'comes' || who === 'runs' ? 0 : 3000);
    let bitten = harm.bites > 0;
    if (who === 'looks')
      for (let i = 0; i < 10 && !bitten; i++) {
        const a = turn + (i / 8) * 2 * Math.PI;
        const goal = at(Math.round(Math.cos(a) * 11), Math.round(Math.sin(a) * 11));
        // Where water or a tree is in the way it goes on to the next place.
        go(near(goal, 2.5), { flees: true, walks: true });
        bitten = harm.bites > 0;
      }
    else if (who === 'behind')
      while (!bitten && harm.died === 0 && stage.nowMs() < 20_000) {
        wait(100);
        bitten = harm.bites > 0;
      }
    flee();
  }
  // Safe there: nothing comes any more.
  endMs = Math.min(LIMIT_MS, stage.nowMs() + 5000);
  wait(5000);
  for (const [x, y, z] of set) world.setBlock(x, y, z, Block.AIR);
  let burst = 0;
  hits.forEach((h, i) => {
    const before =
      hits
        .slice(0, i)
        .filter((g) => g.ms <= h.ms - 2000)
        .at(-1)?.lost ?? 0;
    burst = Math.max(burst, h.lost - before);
  });
  return { ...harm, burst };
}

export interface DuskReadout {
  bitten: number;
  medianLost: number;
  p90Lost: number;
  maxLost: number;
  medianBurst: number;
  deaths: number;
}

export function duskReadout(
  site: HomeSite,
  who: Evening,
  seed: number,
  runs: number,
  values: DuskValues,
): DuskReadout {
  const all = Array.from({ length: runs }, (_, i) => runDusk(site, who, seed, i, values));
  const lost = all.map((r) => Math.min(FULL, r.lost)).sort((a, b) => a - b);
  const burst = all.map((r) => r.burst).sort((a, b) => a - b);
  return {
    bitten: all.filter((r) => r.bites > 0).length,
    medianLost: quantile(lost, 0.5),
    p90Lost: quantile(lost, 0.9),
    maxLost: lost[runs - 1],
    medianBurst: quantile(burst, 0.5),
    deaths: all.filter((r) => r.died > 0).length / runs,
  };
}
