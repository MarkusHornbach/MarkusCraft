// The action layer's view of a creature simulation (Phase 9 part C): read only.
import { CreatureState } from '../creatures/brain';
import type { CreatureSim } from '../creatures/CreatureSim';
import type { CreatureReader } from './attack';

/** A `CreatureReader` over a sim's active creatures; a dying creature reads as dying. */
export function simReader(sim: CreatureSim): CreatureReader {
  return {
    get(id) {
      const c = sim.get(id);
      if (!c) return null;
      return {
        species: c.species.id,
        x: c.x,
        y: c.y,
        z: c.z,
        health: c.health,
        dying: c.state === CreatureState.DYING,
        tier: c.tier,
      };
    },
  };
}
