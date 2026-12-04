// Strikes into the session's damage, as `CreatureShell` hands them over (Phase 9D1 AC3.1,
// AC3.2): the tier's amount, a death that ends the fight, invulnerable, Creative.
import { describe, expect, it } from 'vitest';
import { HEALTH_MAX } from '../game/config';
import { type GameMode, createPlayerRecord } from '../actions/playerRecord';
import { LocalSession, SOLO_PLAYER } from '../actions/Session';
import { CreatureState, type PlayerPoint } from '../creatures/brain';
import { CREATURE_DT } from '../creatures/CreatureSim';
import { SpeciesId } from '../creatures/species';
import { flatSim } from '../testing/creatureWorlds';
import { Block } from '../world/blocks';
import { TIER_STATS } from './tiers';

const G = 40;
const TICK_MS = CREATURE_DT * 1000;

/** A player standing next to a Snarlstump camp of the tier, with a session that takes hits. */
function fight(tier: 1 | 2, mode: GameMode = 'gathering') {
  const { sim, view } = flatSim(G, 3);
  sim.spawnCamp(SpeciesId.SNARLSTUMP, 0, 0, 1, tier);
  let now = 0;
  const heard = { deaths: [] as string[] };
  const session = new LocalSession(
    {
      world: { getBlock: () => Block.AIR, setBlock: () => true },
      mode,
      pose: () => ({ x: 2.5, y: G, z: 0.5 }),
      nowMs: () => now,
    },
    createPlayerRecord(mode),
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: () => {},
      onDeath: (cause) => heard.deaths.push(cause),
    },
  );
  const players: PlayerPoint[] = [
    { x: 2.5, y: G, z: 0.5, id: SOLO_PLAYER, target: mode === 'gathering' },
  ];
  const strikes: number[] = [];
  /** One sim tick, then the strikes into `damage` as the shell does. */
  const tick = (): void => {
    now += TICK_MS;
    sim.step(sim.nowMs + TICK_MS, players, view);
    for (let i = 0; i < sim.strikes.count; i++) {
      const s = sim.strikes.items[i];
      strikes.push(s.damage);
      if (session.damage({ cause: 'creature', amount: s.damage })) {
        sim.forget(SOLO_PLAYER);
        break;
      }
    }
  };
  return { sim, session, players, strikes, heard, tick };
}

describe('strikes into the session (Phase 9D1 AC3.1)', () => {
  it("Phase 9D1 AC3.1: each strike takes the tier's damage through LocalSession.damage", () => {
    for (const tier of [1, 2] as const) {
      const f = fight(tier);
      for (let i = 0; i < 200 && f.strikes.length < 2; i++) f.tick();
      expect(f.strikes.length).toBe(2);
      expect(f.strikes).toEqual([TIER_STATS[tier].damage, TIER_STATS[tier].damage]);
      expect(f.session.record.health).toBe(HEALTH_MAX - 2 * TIER_STATS[tier].damage);
    }
  });

  it('Phase 9D1 AC3.1: a death says "creature" and ends the fight at once', () => {
    const f = fight(2);
    for (let i = 0; i < 2000 && f.heard.deaths.length === 0; i++) f.tick();
    expect(f.heard.deaths).toEqual(['creature']);
    expect(f.session.record.health).toBe(HEALTH_MAX);
    expect(f.sim.creatures[0].state).toBe(CreatureState.RETURN);
    // The screen marks the dead player as no target; nothing strikes in the overlay.
    f.players[0].target = false;
    const struck = f.strikes.length;
    for (let i = 0; i < 100; i++) f.tick();
    expect(f.strikes.length).toBe(struck);
  });

  it('Phase 9D1 AC3.1: invulnerable takes nothing from creature hits', () => {
    const f = fight(2);
    f.session.setInvulnerable(true);
    for (let i = 0; i < 600; i++) f.tick();
    expect(f.strikes.length).toBeGreaterThan(3);
    expect(f.session.record.health).toBe(HEALTH_MAX);
    expect(f.heard.deaths).toEqual([]);
  });
});

describe('Creative (Phase 9D1 AC3.2)', () => {
  it('Phase 9D1 AC3.2: walking through a camp, nobody aggroes and nothing strikes', () => {
    const f = fight(2, 'creative');
    f.sim.spawnCamp(SpeciesId.SNARLSTUMP, 4, 4, 3, 1);
    for (let i = 0; i < 600; i++) {
      // Back and forth through both camps.
      f.players[0].x = -6 + ((i * 0.1) % 14);
      f.tick();
    }
    expect(f.sim.stats.aggro).toBe(0);
    expect(f.strikes).toEqual([]);
    expect(f.session.record.health).toBe(HEALTH_MAX);
  });
});
