// FallTracker: the screen's fall measurement, from the highest point of a fall to the landing.

/**
 * Fed once per simulation step with the player's state after physics. No allocation per
 * step. A teleport must call `reset`, so it is never a fall.
 */
export class FallTracker {
  /** Highest feet y since the player last stood, swam or flew; NaN after a reset. */
  private peak = NaN;
  private grounded = true;

  /**
   * Returns the drop (blocks, 3 decimals) on the step in which the player lands, else 0.
   * Water at the feet and flying reset the peak: landing in water never hurts.
   */
  step(y: number, onGround: boolean, feetInWater: boolean, flying: boolean): number {
    if (Number.isNaN(this.peak) || flying || feetInWater) {
      this.peak = y;
      this.grounded = onGround;
      return 0;
    }
    if (!onGround) {
      if (y > this.peak) this.peak = y;
      this.grounded = false;
      return 0;
    }
    const drop = this.grounded ? 0 : this.peak - y;
    this.peak = y;
    this.grounded = true;
    return drop > 0 ? Math.round(drop * 1000) / 1000 : 0;
  }

  /**
   * A teleport, a respawn or a load: a new measurement starts at the feet `y` the player
   * was put to (a fall from there counts), or at the next step's without one.
   */
  reset(y: number = NaN): void {
    this.peak = y;
    this.grounded = Number.isNaN(y);
  }
}

/** The cells the screen's measurements read; `PhysicsWorld` fits. */
export interface WaterReader {
  isWaterAt(x: number, y: number, z: number): boolean;
}

/** Whether the feet cell is water (the same cell physics uses to climb out). */
export function feetInWater(x: number, y: number, z: number, world: WaterReader): boolean {
  return world.isWaterAt(Math.floor(x), Math.floor(y + 1e-6), Math.floor(z));
}

/** Whether the eye's cell is water: breath runs down. */
export function headInWater(x: number, eyeY: number, z: number, world: WaterReader): boolean {
  return world.isWaterAt(Math.floor(x), Math.floor(eyeY), Math.floor(z));
}
