// Confinement over generated chambers and a guard soak (Phase 9E1 AC2.4 and plan section 8).
import { describe, expect, it } from 'vitest';
import {
  CRAG_HEIGHT,
  CRAG_STRIKE_DY,
  CRAG_WIDTH,
  PLAYER_WIDTH,
  SNARL_STRIKE_REACH,
} from '../game/config';
import { CreatureState, type PlayerPoint } from '../creatures/brain';
import { CREATURE_DT } from '../creatures/CreatureSim';
import { boxHitsSolid } from '../creatures/creaturePhysics';
import { boxGap } from '../enemies/hostile';
import { CAMP_SEEDS } from '../testing/campWorlds';
import { chamberSetup, guardCampsNear, stairCells } from '../testing/guardWorlds';
import { TERRAIN_SHAPES, type WorldGen } from '../world/generation/worldOptions';
import { inChamber } from './chamber';

const TICK_MS = CREATURE_DT * 1000;
const gen4 = (terrain: 'flat' | 'balanced' | 'hilly'): WorldGen => ({
  version: 4,
  options: { terrain, trees: 'few' },
});

/** A player walking a path of cells at 4 blocks per second, there and back. */
class StairRunner {
  private at = 0;
  private dir = 1;
  readonly p: PlayerPoint;
  constructor(private readonly cells: { x: number; y: number; z: number }[]) {
    const c = cells[0];
    this.p = { x: c.x + 0.5, y: c.y, z: c.z + 0.5, id: 0, target: true };
  }
  /** Moves along the path by `blocks`, turning at its ends (a cell at a time). */
  step(blocks: number): void {
    this.at += this.dir * blocks;
    const last = this.cells.length - 1;
    if (this.at >= last) {
      this.at = last;
      this.dir = -1;
    } else if (this.at <= 0) {
      this.at = 0;
      this.dir = 1;
    }
    const i = Math.floor(this.at);
    const j = Math.min(last, i + 1);
    const f = this.at - i;
    const a = this.cells[i];
    const b = this.cells[j];
    this.p.x = a.x + 0.5 + (b.x - a.x) * f;
    this.p.z = a.z + 0.5 + (b.z - a.z) * f;
    // Feet on the higher of the two cells while between them (a step up is a step).
    this.p.y = f < 0.5 ? a.y : b.y;
  }
}

describe('confinement (Phase 9E1 AC2.4)', () => {
  it('Phase 9E1 AC2.4: the box fits no standing cell of the spiral above the floor; 10 minutes up and down the stair never take the guard out', () => {
    let shafts = 0;
    const lines: string[] = [];
    for (const seed of CAMP_SEEDS) {
      for (const t of TERRAIN_SHAPES) {
        const camps = guardCampsNear(seed, gen4(t));
        for (const [n, camp] of camps.entries()) {
          const s = chamberSetup(seed, gen4(t), camp);
          const cells = stairCells(s.shaft);
          shafts++;
          for (const cell of cells) {
            if (cell.y <= s.shaft.floor) continue;
            for (let ox = -0.5; ox <= 0.5; ox += 0.125) {
              for (let oz = -0.5; oz <= 0.5; oz += 0.125) {
                const fits = !boxHitsSolid(
                  s.view,
                  cell.x + 0.5 + ox,
                  cell.y,
                  cell.z + 0.5 + oz,
                  CRAG_WIDTH,
                  CRAG_HEIGHT,
                );
                expect(fits, `${seed} ${t} step ${cell.x},${cell.y},${cell.z}`).toBe(false);
              }
            }
          }
          // The sim only for the nearest chamber of each world.
          if (n > 0) continue;
          const site = camp.guard;
          if (!site) throw new Error('guard camp without a site');
          const runner = new StairRunner(cells.slice(0, 14));
          const players = [runner.p];
          let outside = 0;
          let aggro = 0;
          for (let i = 0; i < (10 * 60_000) / TICK_MS; i++) {
            runner.step(4 * CREATURE_DT);
            s.sim.step(s.sim.nowMs + TICK_MS, players, s.view);
            // Hits now and then from wherever the player is (the hitter becomes the target).
            const c = s.sim.creatures[0];
            if (s.sim.count === 1 && i % 40 === 0 && c.state !== CreatureState.DYING) {
              s.sim.applyHit(c.id, {
                damage: 1,
                killed: false,
                fromX: runner.p.x,
                fromZ: runner.p.z,
                by: 0,
              });
              c.health = c.fight.health;
            }
            for (let k = 0; k < s.sim.count; k++) {
              const g = s.sim.creatures[k];
              if (!inChamber(site, g.x, g.y, g.z)) outside++;
            }
          }
          aggro += s.sim.stats.aggro;
          expect(outside, `${seed} ${t}`).toBe(0);
          lines.push(
            `${seed} ${t}: ${camps.length} chambers, lunges ${s.sim.stats.lunges}, strikes ${s.sim.stats.strikes + s.sim.stats.lungeStrikes}, give-ups ${s.sim.stats.giveUps}, aggro ${aggro}`,
          );
        }
      }
    }
    console.log(`confinement: ${shafts} guarded shafts\n${lines.join('\n')}`);
    expect(shafts).toBeGreaterThan(30);
  });
});

describe('guard soak (Phase 9E1, plan section 8)', () => {
  it('30 simulated minutes on seeds 1337 and 42 through two chambers: no guard outside its chamber, no strike beyond reach, light 0', () => {
    const lines: string[] = [];
    for (const seed of [1337, 42]) {
      const gen = gen4('balanced');
      for (const camp of guardCampsNear(seed, gen).slice(0, 2)) {
        const s = chamberSetup(seed, gen, camp);
        const site = camp.guard;
        if (!site) throw new Error('guard camp without a site');
        const cells = stairCells(s.shaft);
        // The player: in the chamber's band (fighting) and up the stair (fleeing), by turns.
        const p: PlayerPoint = { x: 0, y: site.floorY, z: 0, id: 0, target: true };
        const players = [p];
        const cx = site.shaftX + 0.5;
        const cz = site.shaftZ + 0.5;
        let violations = 0;
        let strikes = 0;
        for (let i = 0; i < (15 * 60_000) / TICK_MS; i++) {
          const phase = Math.floor(i / 600) % 3;
          if (phase < 2) {
            // Circling in the band at radius 2.5–3, fighting.
            const a = i * 0.02 * (phase === 0 ? 1 : -1);
            const r = 2.6 + Math.sin(i * 0.05) * 0.4;
            p.x = cx + Math.cos(a) * r * 1.1;
            p.z = cz + Math.sin(a) * r * 1.1;
            p.y = site.floorY;
          } else {
            // Fleeing up the stair and back down.
            const k = Math.min(cells.length - 1, Math.floor(((i % 600) / 600) * 24));
            const at = i % 600 < 300 ? k : Math.max(0, 24 - k);
            const cell = cells[Math.min(cells.length - 1, at)];
            p.x = cell.x + 0.5;
            p.y = cell.y;
            p.z = cell.z + 0.5;
          }
          s.sim.step(s.sim.nowMs + TICK_MS, players, s.view);
          for (let k = 0; k < s.sim.strikes.count; k++) {
            strikes++;
            const g = s.sim.get(s.sim.strikes.items[k].creature);
            if (!g) continue;
            const gap = boxGap(g, p.x, p.z);
            if (gap > SNARL_STRIKE_REACH + PLAYER_WIDTH || Math.abs(p.y - g.y) > CRAG_STRIKE_DY)
              violations++;
          }
          const c = s.sim.creatures[0];
          if (s.sim.count === 1 && i % 30 === 0 && boxGap(c, p.x, p.z) < 4) {
            s.sim.applyHit(c.id, { damage: 2, killed: false, fromX: p.x, fromZ: p.z, by: 0 });
          }
          for (let k = 0; k < s.sim.count; k++) {
            const g = s.sim.creatures[k];
            if (!inChamber(site, g.x, g.y, g.z)) violations++;
          }
        }
        expect(violations, `${seed}`).toBe(0);
        expect(s.world.verifyLight()).toBe(0);
        expect(strikes).toBeGreaterThan(0);
        lines.push(
          `${seed} (${site.shaftX}, ${site.shaftZ}): strikes ${strikes}, lunges ${s.sim.stats.lunges}, give-ups ${s.sim.stats.giveUps}, stuck ${s.sim.stats.stuck}, despawned ${s.sim.stats.despawned}`,
        );
      }
    }
    console.log(`guard soak (2 × 2 × 15 min):\n${lines.join('\n')}`);
  });
});
