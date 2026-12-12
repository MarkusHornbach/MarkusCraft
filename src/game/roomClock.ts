// The room's clock: the wall clock, or in test mode a clock that moves only with steps.
import { SIM_DT } from './config';

export type RoomClockMode = 'step' | 'wall';

/** Milliseconds of one simulation step on a step clock. */
const STEP_MS = SIM_DT * 1000;

export class RoomClock {
  /** Whole steps moved so far: every page that moved as many shows the same time. */
  private steps = 0;

  constructor(
    readonly mode: RoomClockMode,
    private readonly wall: () => number,
  ) {}

  /** True if the room's time stands still until `advance` (no timer, no timeouts). */
  get isStep(): boolean {
    return this.mode === 'step';
  }

  /** Milliseconds on the room's clock. */
  now(): number {
    return this.isStep ? this.steps * STEP_MS : this.wall();
  }

  /** Whole simulation steps moved on a step clock (the alignment of a room's pages). */
  get stepCount(): number {
    return this.steps;
  }

  /** Moves a step clock on by `steps` simulation steps; the wall clock ignores it. */
  advance(steps: number): void {
    if (this.isStep && steps > 0) this.steps += Math.floor(steps);
  }
}

/**
 * `?roomclock=step|wall`: only in test mode. Test 1c1 keeps `wall` as the default, so only
 * the specs that ask for `step` change (1c2 makes `step` the default).
 */
export function roomClockParam(text: string | null, test: boolean): RoomClockMode {
  return test && text === 'step' ? 'step' : 'wall';
}
